// Read-heavy load: anonymous visitors browsing contests, standings and the
// leaderboard through the public entry point (nginx -> API -> PostgreSQL).
//
//   docker run --rm -i --add-host=host.docker.internal:host-gateway \
//     -e BASE_URL=http://host.docker.internal:3200 \
//     grafana/k6:1.3.0 run - < performance/k6/browse.js
//
// Stress variant: add -e VUS=100 -e THINK=0.
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3200'
const API = `${BASE_URL}/api/v1`
// VUS: peak virtual users. THINK=0 removes the pauses between pages (stress).
const VUS = Number(__ENV.VUS || 50)
const THINK = Number(__ENV.THINK ?? 1)

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: VUS },
        { duration: '2m', target: VUS },
        { duration: '15s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{endpoint:contests}': ['p(95)<300'],
    'http_req_duration{endpoint:contest}': ['p(95)<300'],
    'http_req_duration{endpoint:standings}': ['p(95)<500'],
    'http_req_duration{endpoint:leaderboard}': ['p(95)<500'],
  },
}

export function setup() {
  const res = http.get(`${API}/contests?size=20`)
  const items = res.json('items') || []
  const started = items.filter((c) => c.status !== 'UPCOMING').map((c) => c.id)
  if (started.length === 0) throw new Error('No started contests: load the seed data first')
  return { ids: started }
}

export default function (data) {
  const id = data.ids[Math.floor(Math.random() * data.ids.length)]

  const page = http.get(`${BASE_URL}/`, { tags: { endpoint: 'page' } })
  check(page, { 'page 200': (r) => r.status === 200 })

  const list = http.get(`${API}/contests?size=12`, { tags: { endpoint: 'contests' } })
  check(list, { 'contests 200': (r) => r.status === 200 })
  sleep(THINK)

  const detail = http.get(`${API}/contests/${id}`, { tags: { endpoint: 'contest' } })
  check(detail, { 'contest 200': (r) => r.status === 200 })
  sleep(THINK)

  const standings = http.get(`${API}/contests/${id}/standings`, { tags: { endpoint: 'standings' } })
  check(standings, { 'standings 200': (r) => r.status === 200 })
  sleep(THINK)

  const board = http.get(`${API}/leaderboard`, { tags: { endpoint: 'leaderboard' } })
  check(board, { 'leaderboard 200': (r) => r.status === 200 })
  sleep(2 * THINK)
}
