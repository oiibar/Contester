# 2. Judge on the server with self-hosted Piston

Date: 2026-11-10 · Status: Accepted

## Context

The prototype ran JavaScript solutions against tests in the browser and posted
the results to the server, which stored whatever it received. Anyone could
POST "all tests passed" and earn points. It also called the JDoodle API with
credentials hard-coded in the source, and supported JavaScript only.

Options considered:

| Option | For | Against |
|---|---|---|
| Hosted API (JDoodle, Judge0 cloud) | Nothing to operate | Paid per run, credentials, rate limits, test data leaves our system |
| Judge0 self-hosted | Mature, many languages, compile-once batches | Several extra services (its own Postgres and Redis), heavier to run |
| **Piston self-hosted** | One container, simple HTTP API, isolate-based sandboxes, pinned runtime versions | Needs a privileged container; recompiles on every execution |
| Own Docker-per-run sandbox | Full control | Hard to get right securely; large effort |

## Decision

Use self-hosted Piston behind a small `CodeRunner` interface. The API sends
code and one test input per call and decides the verdict itself
(`PistonCodeRunner` maps Piston's status codes; `JudgeService` compares
output). Runtime versions are pinned in `Language` and installed by
`scripts/piston-install.sh`; the image is pinned by digest.

## Consequences

- Results cannot be forged: the client never reports outcomes.
- Piston runs privileged. It is reachable only from the API's private
  network, and jobs run as an unprivileged user with no network access
  (checked on 2026-11-10: an outbound HTTP request from a job fails).
- Compiled languages are recompiled per test; mitigated by ADR 0008.
- The `CodeRunner` interface allows replacing Piston (for example with Judge0)
  without touching the queue or verdict logic, and lets tests use a fake.
