# 8. Run tests in parallel batches

Date: 2026-11-10 · Status: Accepted

## Context

Piston compiles the program on every execution. Measured on the development
machine (Docker Desktop on Windows, 2026-11-10): compiling C++ that includes
`<bits/stdc++.h>` took about 4 s, with `<iostream>` about 1.1 s; Java's source
launcher used 2.3-3.0 s of CPU for A+B. Judging ten tests one after another
would take tens of seconds for compiled languages.

## Decision

- Tests of one submission run concurrently in batches of
  `app.judge.parallel-tests` (default 4). The verdict is still the first
  failing test in order; after a failing batch no further batches start.
- The C++ template includes only the headers it needs.
- Java's CPU limit is `2 × limit + 3 s` to absorb the in-run compilation
  (documented in [judge.md](../judge.md)).

## Consequences

- Faster verdicts at the cost of some wasted runs after a failure inside a
  batch.
- `workers × parallel-tests` must not exceed Piston's
  `PISTON_MAX_CONCURRENT_JOBS` (8 in compose), or runs queue inside Piston.
