# Judge

How a submission becomes a verdict. Architecture-level view: [architecture.md](architecture.md#submitting-and-judging).

## Languages

| id | Runtime | Piston package | File | CPU limit |
|---|---|---|---|---|
| `python` | Python 3.12.0 | `python 3.12.0` | `main.py` | problem limit |
| `javascript` | Node.js 20.11.1 | `node 20.11.1` | `main.js` | problem limit |
| `java` | Java 15.0.2 | `java 15.0.2` | `Main.java` (class `Main`) | 2 × limit + 3 s |
| `cpp` | GCC 10.2.0, C++17 | `gcc 10.2.0` | `main.cpp` | problem limit |

Versions are pinned in `backend/.../judge/Language.java` and installed by
`scripts/piston-install.sh`. Changing a version can change verdicts; treat it
as a release note item.

Why Java gets more time: Piston's Java package compiles inside the run stage
(source launcher), and the reported CPU time includes javac and JIT threads.
A+B alone measured 2.3-3.0 s of CPU on the development machine.

## Verdicts

Each test is one Piston execution with the problem's limits. The first test
that does not pass decides the verdict:

| Verdict | When |
|---|---|
| `COMPILATION_ERROR` | The compile stage exits non-zero or times out (15 s). The compiler output is shown to the author. |
| `TIME_LIMIT_EXCEEDED` | Piston reports a timeout, or CPU time exceeds the limit. |
| `MEMORY_LIMIT_EXCEEDED` | The process is killed (SIGKILL / exit 137) with memory use at ≥ 90 % of the limit. |
| `RUNTIME_ERROR` | Non-zero exit, a signal, or output beyond Piston's output limit. |
| `WRONG_ANSWER` | The program finished but its output differs from the expected output. |
| `ACCEPTED` | Every test passed. |
| `INTERNAL_ERROR` | Piston was unavailable for 3 attempts. Not the author's fault; an admin can rejudge. |

Output comparison: line by line, ignoring trailing whitespace on each line,
trailing blank lines and `\r\n` vs `\n`. Anything else (extra spaces between
tokens, different number formatting) is a wrong answer.

`timeMs` of a submission is the maximum CPU time over the tests that ran.

## What participants see

- Sample tests: input, expected output and the program's output (first 4 KB).
- Hidden tests: only position, verdict and time. Hidden inputs and expected
  outputs never leave the server.
- The first failing test's position (`failedTest`).

## Sandbox

Piston runs every execution in its own isolate box: a separate unprivileged
user (observed UID 60051), its own filesystem with only the runtime, cgroup
limits for CPU time, memory and processes, and no network. Verified on
2026-11-10 with the pinned image:

- `urllib.request.urlopen("http://example.com")` from a job fails.
- `os.getuid()` returns a non-root UID; the visible filesystem is
  `/box`, `/piston` (runtimes), `/tmp` and system libraries.

The Piston container itself is privileged (it creates the sandboxes). It is on
a private network shared only with `api` and `piston-install`, and its port is
never published. Container limits in `compose.prod.yml` cap the judge as a
whole (2 CPUs, 4 GB).

## Piston limits

Set on the `piston` service in `compose.yml`:

| Variable | Value | Why |
|---|---|---|
| `PISTON_RUN_TIMEOUT` | 50000 ms | Wall clock for the longest run: Java with a 10 s limit gets `2 × 23 s + 1 s` |
| `PISTON_RUN_CPU_TIME` | 25000 ms | Java's 10 s limit becomes 23 s |
| `PISTON_COMPILE_TIMEOUT` / `_CPU_TIME` | 15000 ms | C++ compile of heavy headers |
| `PISTON_OUTPUT_MAX_SIZE` | 2 MiB | Expected outputs may be up to 1 MiB |
| `PISTON_MAX_CONCURRENT_JOBS` | 8 | = `JUDGE_WORKERS × JUDGE_PARALLEL_TESTS` (2 × 4) |

Requests above Piston's configured limits are rejected with HTTP 400; the API
logs Piston's message and treats it as a judge outage.

## Retries and recovery

- Piston unreachable, HTTP error, or Piston-internal error: the submission goes
  back to the queue and becomes claimable after 30 s × attempt; after 3
  attempts it ends as `INTERNAL_ERROR`.
- A worker that dies mid-judge leaves the row `RUNNING`; a job requeues rows
  older than 5 minutes.
- Admins can rejudge all finished submissions of a problem (for example after
  fixing a test).

## Metrics

| Metric | Type | Meaning |
|---|---|---|
| `contester_judge_queue` | gauge | Submissions waiting (`QUEUED`) |
| `contester_judge_duration_seconds` | histogram | Time to judge one submission (all its tests) |
| `contester_judge_verdicts_total{verdict,language}` | counter | Judged submissions |

Alerts in `alerts/alert_rules.yml`: queue backlog, internal errors, slow
judging. Dashboard: "Contester — Judge" in Grafana.

## Testing the judge

- `PistonResponseMappingTest`: verdict mapping for the response shapes Piston
  returned during development.
- `JudgingIT`: queue, verdicts, idempotency, retries and data hiding with a
  fake runner.
- `PistonIT` (tag `piston`, opt-in): real programs in all four languages
  against a running Piston, including compile errors, time and memory limits:

  ```sh
  PISTON_URL=http://localhost:2000 ./mvnw verify \
    -Dit.groups=piston -Dit.excludedGroups=none -Dit.test=PistonIT
  ```
