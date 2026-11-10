// Judge throughput: the five demo users each submit a burst of solutions to
// problem A (Count Primes) of the ongoing demo contest, then poll until every verdict is in.
// Reports time from submit to verdict (`time_to_verdict`).
//
//   docker run --rm -i --add-host=host.docker.internal:host-gateway \
//     -e BASE_URL=http://host.docker.internal:3200 -e LANGUAGE=python \
//     grafana/k6:1.3.0 run - < performance/k6/judge.js
//
// Each user may submit 6 times per minute (RATE_LIMIT_SUBMIT), so the default
// burst is 6 per user = 30 submissions.
import http from 'k6/http'
import { check, fail, sleep } from 'k6'
import { Trend, Counter } from 'k6/metrics'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3200'
const API = `${BASE_URL}/api/v1`
const LANGUAGE = __ENV.LANGUAGE || 'python'
const PER_USER = Number(__ENV.PER_USER || 6)
const PASSWORD = __ENV.SEED_PASSWORD || 'Demo-password-1'
const USERS = ['alice', 'bob', 'carol', 'dana', 'erik']

// Problem A of "Weekly Challenge #7" is Count Primes (n <= 10^6, 10 tests):
// a sieve in each language.
const NL = String.fromCharCode(10)
const SOURCES = {
  python: [
    'n = int(input())',
    'if n < 2:',
    '    print(0)',
    'else:',
    '    s = bytearray([1]) * (n + 1)',
    '    s[0] = s[1] = 0',
    '    for i in range(2, int(n ** 0.5) + 1):',
    '        if s[i]:',
    '            s[i * i :: i] = bytearray(len(range(i * i, n + 1, i)))',
    '    print(sum(s))',
  ].join(NL),
  javascript: [
    "const n = Number(require('fs').readFileSync(0, 'utf8').trim())",
    'const c = new Uint8Array(n + 1)',
    'let k = 0',
    'for (let i = 2; i <= n; i++) {',
    '  if (c[i]) continue',
    '  k++',
    '  for (let j = i * i; j <= n; j += i) c[j] = 1',
    '}',
    'console.log(k)',
  ].join(NL),
  cpp: [
    '#include <iostream>',
    '#include <vector>',
    'int main() {',
    '  int n; std::cin >> n;',
    '  std::vector<bool> c(n + 1);',
    '  int k = 0;',
    '  for (long long i = 2; i <= n; i++) {',
    '    if (c[i]) continue;',
    '    k++;',
    '    for (long long j = i * i; j <= n; j += i) c[j] = true;',
    '  }',
    '  std::cout << k << std::endl;',
    '}',
  ].join(NL),
  java: [
    'import java.util.Scanner;',
    'public class Main {',
    '  public static void main(String[] a) {',
    '    int n = new Scanner(System.in).nextInt();',
    '    boolean[] c = new boolean[n + 1];',
    '    int k = 0;',
    '    for (int i = 2; i <= n; i++) {',
    '      if (c[i]) continue;',
    '      k++;',
    '      for (long j = (long) i * i; j <= n; j += i) c[(int) j] = true;',
    '    }',
    '    System.out.println(k);',
    '  }',
    '}',
  ].join(NL),
}

const timeToVerdict = new Trend('time_to_verdict', true)
const accepted = new Counter('verdict_accepted')
const notAccepted = new Counter('verdict_other')

export const options = {
  scenarios: {
    burst: { executor: 'per-vu-iterations', vus: USERS.length, iterations: 1, maxDuration: '10m' },
  },
  thresholds: { verdict_other: ['count==0'] },
}

function csrf(jar) {
  http.get(`${API}/auth/csrf`, { jar })
  const token = jar.cookiesForURL(BASE_URL)['XSRF-TOKEN']
  if (!token) fail('no XSRF-TOKEN cookie')
  return token[0]
}

function uuid() {
  const hex = '0123456789abcdef'
  let s = ''
  for (let i = 0; i < 32; i++) s += hex[Math.floor(Math.random() * 16)]
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20)}`
}

export function setup() {
  const contests = http.get(`${API}/contests?status=ONGOING&size=5`).json('items') || []
  if (contests.length === 0) fail('No ongoing contest: load the seed data first')
  const detail = http.get(`${API}/contests/${contests[0].id}`).json()
  const problem = detail.problems.find((p) => p.label === 'A')
  return { contestId: detail.id, problemId: problem.id }
}

export default function (data) {
  const user = USERS[__VU - 1]
  const jar = http.cookieJar()
  let token = csrf(jar)
  const json = () => ({ 'Content-Type': 'application/json', 'X-XSRF-TOKEN': token })

  const login = http.post(
    `${API}/auth/login`,
    JSON.stringify({ email: `${user}@contester.dev`, password: PASSWORD }),
    { headers: json(), jar },
  )
  if (!check(login, { 'login 200': (r) => r.status === 200 })) fail(`login ${user}: ${login.status}`)
  token = csrf(jar) // the token is rotated at login
  http.put(`${API}/contests/${data.contestId}/registration`, null, { headers: json(), jar })

  const pending = {}
  for (let i = 0; i < PER_USER; i++) {
    const res = http.post(
      `${API}/problems/${data.problemId}/submissions`,
      JSON.stringify({ language: LANGUAGE, sourceCode: SOURCES[LANGUAGE], clientRequestId: uuid() }),
      { headers: json(), jar, tags: { endpoint: 'submit' } },
    )
    if (!check(res, { 'submit 2xx': (r) => r.status === 202 || r.status === 200 })) {
      fail(`submit ${user}: ${res.status} ${res.body}`)
    }
    pending[res.json('id')] = Date.now()
  }

  while (Object.keys(pending).length > 0) {
    sleep(0.5)
    for (const id of Object.keys(pending)) {
      const s = http.get(`${API}/submissions/${id}`, { jar, tags: { endpoint: 'poll' } })
      const status = s.json('status')
      if (status === 'QUEUED' || status === 'RUNNING') continue
      timeToVerdict.add(Date.now() - pending[id])
      if (status === 'ACCEPTED') accepted.add(1)
      else notAccepted.add(1, { status })
      delete pending[id]
    }
  }
}
