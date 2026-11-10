# Changelog

All notable changes are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - unreleased

First production-ready version: a rewrite of the earlier prototype. See
[docs/audit.md](docs/audit.md) for what was wrong with the prototype and why
it was rewritten.

### Added

- Server-side judging with a self-hosted Piston sandbox: Python, JavaScript,
  Java and C++ programs on stdin/stdout, hidden tests, verdicts for
  compilation errors, wrong answers, time and memory limits and runtime errors.
- Database-backed judge queue with retries, recovery of stuck submissions and
  rejudging.
- ICPC-style standings with penalty time, a global leaderboard and public
  profiles with activity.
- Accounts with e-mail verification, password reset, profile and password
  changes, logout everywhere and account deletion.
- Admin pages for contests, problems and test cases.
- Problem discussions with replies.
- "Run" against custom input before submitting.
- Rate limiting, CSRF protection, security headers and a CSP.
- Docker Compose stack for development and production (Caddy with HTTPS),
  backup, restore, deploy and smoke-test scripts.
- Prometheus metrics for the judge, Grafana dashboards and alert rules.
- CI (tests, lint, full-stack end-to-end tests, secret scanning) and a release
  workflow that publishes images to GHCR.
- Documentation: architecture, ADRs, API, database, judge, security,
  deployment, runbook, disaster recovery, testing and performance.

### Changed

- Backend rewritten on Spring Boot 4 with Flyway migrations and
  server-side sessions instead of JWTs in `localStorage`.
- Frontend rewritten with Vite, TypeScript and Redux Toolkit, keeping the
  original pages and visual identity.

### Removed

- The public code-execution proxy to JDoodle and the credentials it used.
- Client-side verdicts and score calculation.

### Security

- Secrets committed in the prototype (JWT signing secret, JDoodle credentials,
  database password) are no longer used. They remain in Git history and must be
  treated as compromised.

[Unreleased]: https://github.com/oiibar/Contester/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/oiibar/Contester/releases/tag/v1.0.0
