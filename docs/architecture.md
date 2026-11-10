# Architecture

Contester is a programming-contest platform: admins publish contests with
stdin/stdout problems, participants submit solutions in Python, JavaScript,
Java or C++, a sandboxed judge runs them against hidden tests, and standings
update from the verdicts.

## System context

```mermaid
flowchart LR
    user([Participant / admin<br/>browser])
    subgraph host["Docker host"]
        caddy["Caddy<br/>(production only)<br/>TLS, HSTS"]
        web["web<br/>nginx + React SPA<br/>CSP, /api proxy"]
        api["api<br/>Spring Boot 4<br/>REST + judge workers"]
        db[("PostgreSQL 17<br/>data, sessions,<br/>judge queue")]
        piston["Piston<br/>sandboxed code runner"]
        mail["SMTP<br/>(Mailpit in development)"]
        prom["Prometheus + Grafana<br/>(optional profile)"]
    end
    user -- HTTPS --> caddy --> web
    user -. "http://localhost:3200<br/>(development)" .-> web
    web -- "/api/*" --> api
    api -- JDBC --> db
    api -- "HTTP /api/v2/execute" --> piston
    api -- SMTP --> mail
    prom -- "scrape /actuator/prometheus" --> api
    prom -- "nginx_status via exporter" --> web
```

Only `web` (or Caddy in production) is reachable from outside. The API,
database and Piston sit on private Docker networks; actuator endpoints are not
routed publicly.

## Containers

| Container | Responsibility | Notes |
|---|---|---|
| `web` | Serves the built SPA, proxies `/api/` to the API, sets security headers (CSP, frame and referrer policy) | nginx-unprivileged, port 8080 |
| `api` | REST API, authentication, authorization, judge queue workers, standings | Java 21, virtual threads, non-root |
| `db` | All state: users, contests, problems, tests, submissions, comments, HTTP sessions, the judge queue | Flyway migrations, `ddl-auto=validate` |
| `piston` | Compiles and runs untrusted code, one isolated sandbox per run | Privileged container; jobs run as an unprivileged user without network (verified, see [judge.md](judge.md)) |
| `piston-install` | One-shot job that installs the pinned language runtimes | Idempotent |
| `mailpit` | Catches outgoing mail in development | Replaced by real SMTP in production |
| `caddy` | TLS termination and certificates in production | [compose.prod.yml](../compose.prod.yml) |

## Backend modules

The API is a modular monolith in one package per feature. Modules call each
other through services; read models are plain SQL (`JdbcClient`), writes of
aggregates use JPA. Entities reference each other by ID only, never by object
relations, so there is no lazy loading.

```mermaid
flowchart TB
    subgraph web_layer["HTTP"]
        sec["SecurityConfig<br/>sessions, CSRF, roles"]
        ctrl["Controllers<br/>auth, me, users, contests,<br/>problems, submissions,<br/>comments, admin"]
        err["GlobalExceptionHandler<br/>RFC 9457 + requestId"]
    end
    subgraph domain["Modules"]
        auth["auth<br/>register, login, tokens,<br/>sessions, account"]
        user["user<br/>profiles, leaderboard"]
        contest["contest<br/>listing, registration,<br/>standings, admin"]
        problem["problem<br/>statements, tests, admin"]
        submission["submission<br/>submit, run, results"]
        judge["judge<br/>queue worker, Piston<br/>adapter, verdicts"]
        discussion["discussion<br/>comments"]
    end
    common["common<br/>errors, paging, rate limits,<br/>request IDs, SQL helpers"]
    ctrl --> auth & user & contest & problem & submission & discussion
    submission --> problem & contest & judge
    judge --> problem & submission
    discussion --> problem
    problem --> contest
    domain --> common
```

## Submitting and judging

Judging happens only on the server. The client sends source code; it never
sends results. (The original prototype ran tests in the browser and trusted
the posted results, see [audit.md](audit.md).)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant A as API
    participant D as PostgreSQL
    participant W as Judge worker
    participant P as Piston
    B->>A: POST /problems/{id}/submissions<br/>{language, sourceCode, clientRequestId}
    A->>D: INSERT submission (QUEUED)<br/>ON CONFLICT (user, clientRequestId) DO NOTHING
    A-->>B: 202 Submission (QUEUED)<br/>(replay: 200 same submission)
    loop every 0.5 s while idle
        W->>D: UPDATE ... SET status='RUNNING'<br/>WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED)
    end
    D-->>W: claimed job
    W->>D: load tests (ordered)
    par batch of up to 4 tests
        W->>P: POST /api/v2/execute (test 1)
        W->>P: POST /api/v2/execute (test 2)
    end
    W->>W: compare output, stop at first failure
    W->>D: store verdict + per-test results<br/>(output kept for samples only)
    B->>A: GET /submissions/{id} (polling with backoff)
    A-->>B: ACCEPTED / WRONG_ANSWER / ...
```

Failure handling:

- **Piston unreachable or erroring** (`JudgeUnavailableException`): the
  submission goes back to the queue with `available_at` pushed back 30 s, 60 s, …;
  after 3 attempts it becomes `INTERNAL_ERROR` (rejudge from the admin UI).
- **Worker killed mid-judge**: a scheduled job requeues `RUNNING` rows older
  than 5 minutes.
- **Duplicate submit** (double click, network retry): the client reuses its
  `clientRequestId`; the unique index returns the original submission.

## Data model

See [database.md](database.md) for tables, constraints and indexes.

```mermaid
erDiagram
    users ||--o{ submissions : makes
    users ||--o{ contest_registrations : registers
    users ||--o{ comments : writes
    users ||--o{ auth_tokens : has
    contests ||--o{ problems : contains
    contests ||--o{ contest_registrations : has
    problems ||--o{ test_cases : "judged by"
    problems ||--o{ submissions : receives
    problems ||--o{ comments : discussed
    submissions ||--o{ submission_results : "per test"
    comments ||--o{ comments : "replies (one level)"
```

## Authentication

- Server-side sessions stored in PostgreSQL (Spring Session JDBC); the browser
  holds only an opaque `CONTESTER_SESSION` cookie (`HttpOnly`, `SameSite=Lax`,
  `Secure` in production). No tokens in `localStorage`.
- CSRF: double-submit cookie (`XSRF-TOKEN` cookie, `X-XSRF-TOKEN` header) on
  every state-changing request.
- Passwords hashed with Argon2id. Login has a constant-time path for unknown
  e-mails and is rate limited.
- Changing or resetting the password revokes other sessions.

Details and threat model: [security.md](security.md).

## Key decisions

| ADR | Decision |
|---|---|
| [0001](adr/0001-record-architecture-decisions.md) | Record decisions as ADRs |
| [0002](adr/0002-server-side-judging-with-piston.md) | Judge on the server with self-hosted Piston |
| [0003](adr/0003-server-side-sessions.md) | Server-side sessions instead of JWT in localStorage |
| [0004](adr/0004-postgres-as-judge-queue.md) | PostgreSQL as the judge queue |
| [0005](adr/0005-modular-monolith.md) | One deployable API, modules by feature |
| [0006](adr/0006-vite-typescript-frontend.md) | Vite + strict TypeScript frontend |
| [0007](adr/0007-in-process-rate-limiting.md) | In-process rate limiting |
| [0008](adr/0008-parallel-test-batches.md) | Run tests in parallel batches |

## Known limitations

- **Single API instance.** Rate limits are in memory (ADR 0007). The judge
  queue and sessions already work with several instances.
- **Piston recompiles for every test.** It has no compile-once API. Parallel
  batches (ADR 0008) and light C++ headers keep this acceptable; measured
  numbers are in [performance.md](performance.md).
- **Polling, not push.** The client polls submission status with backoff;
  there is no WebSocket channel for live standings.
- **Memory limit precision.** A run is reported as memory limit exceeded when
  the kernel kills it at the cgroup limit (exit 137 or SIGKILL near the limit).
  Programs that catch allocation failures report a runtime error instead.
