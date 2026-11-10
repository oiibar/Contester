# Contester

[![CI](https://github.com/oiibar/Contester/actions/workflows/ci.yml/badge.svg)](https://github.com/oiibar/Contester/actions/workflows/ci.yml)

Contester is a platform for programming contests. Admins publish contests
with stdin/stdout problems and hidden tests. Participants solve them in
Python, JavaScript, Java or C++ in the browser. A sandboxed judge checks every
submission on the server, and the standings update from the verdicts.

![Contest problem with the code editor and a judged submission](docs/images/problem.png)

| Contests | Standings | Leaderboard |
|---|---|---|
| ![Contest list](docs/images/contests.png) | ![ICPC-style standings](docs/images/standings.png) | ![Global leaderboard](docs/images/leaderboard.png) |

## Features

- **Online judge.** Submissions run in [Piston](https://github.com/engineer-man/piston)
  sandboxes against hidden tests, with time and memory limits. Verdicts:
  accepted, wrong answer, time and memory limit exceeded, runtime and
  compilation errors. "Run" tries a solution on custom input first.
- **Contests.** Upcoming, live and past rounds, registration, ICPC-style
  standings (points, then penalty minutes), and practice after the end.
- **Accounts.** E-mail verification, password reset, profile, password
  change, logout on all devices and account deletion.
- **Admin pages.** Contests, problems with Markdown statements, test cases
  and rejudging.
- **Discussions** on every problem, a **global leaderboard** and **public
  profiles** with recent activity.

## Quick start

Requirements: Docker with Compose v2.24 or later. The judge container runs
privileged; see [docs/deployment.md](docs/deployment.md#requirements).

```sh
git clone https://github.com/oiibar/Contester.git && cd Contester
cp .env.example .env                       # set DB_PASSWORD to a random string
docker compose up -d --build
docker compose run --rm piston-install      # judge runtimes, about 1 GB, first time only
docker compose --profile seed run --rm seed # demo contests, problems and users
scripts/smoke.sh
```

| What | Where |
|---|---|
| App | http://localhost:3200 |
| Demo logins | `alice@contester.dev` (participant), `admin@contester.dev` (admin); password `Demo-password-1` |
| Outgoing mail (Mailpit) | http://localhost:8027 |
| API docs (Swagger UI) | http://localhost:3200/api/docs |
| Metrics | `docker compose --profile observability up -d`, then Grafana at http://localhost:3201 |

## Architecture

```mermaid
flowchart LR
  browser((Browser)) --> web[web: nginx + React SPA]
  web -->|/api| api[api: Spring Boot]
  api --> db[(PostgreSQL)]
  api -->|private network| piston[Piston sandbox]
```

- **Frontend:** React 19, TypeScript, Vite, Redux Toolkit Query, Monaco
  editor, SCSS.
- **Backend:** Java 21, Spring Boot 4, Spring Security (server-side sessions,
  CSRF), Spring Session JDBC, Flyway, Hibernate and JDBC.
- **Judge:** submissions are queued in PostgreSQL (`FOR UPDATE SKIP LOCKED`).
  Workers in the API run the tests in Piston, with retries and recovery.
- **Operations:** Docker Compose, Caddy (HTTPS) in production, Prometheus,
  Grafana, GitHub Actions.

Details: [architecture](docs/architecture.md) and the
[decision records](docs/adr).

## Documentation

| Topic | |
|---|---|
| [Architecture](docs/architecture.md) | Containers, modules, request and judging flows |
| [API](docs/api.md) | Endpoints, errors, authentication |
| [Database](docs/database.md) | Schema, indexes, seed data |
| [Judge](docs/judge.md) | Languages, verdicts, sandbox, limits |
| [Security](docs/security.md) | Threat model and controls ([reporting](SECURITY.md)) |
| [Testing](docs/testing.md) | Test suites and how to run them |
| [Performance](docs/performance.md) | Load tests and query measurements |
| [Deployment](docs/deployment.md) | Production setup and releases |
| [Runbook](docs/runbook.md) | Operations and incidents |
| [Disaster recovery](docs/disaster-recovery.md) | Backups and restore |
| [Audit](docs/audit.md) | What was wrong with the first prototype |

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for running the backend and frontend
outside Docker, and for the checks to run before a pull request:

```sh
cd backend && ./mvnw verify
cd frontend && npm run lint && npm run typecheck && npm test
```

## Project status

Version 1.0.0 is ready for release; see [CHANGELOG.md](CHANGELOG.md). No
license has been chosen yet, so all rights are reserved by the author until
one is added.
