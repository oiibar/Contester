# Contributing

## Setup

Requirements: Docker with Compose, JDK 21 and Node.js 22 (only for running the
parts outside Docker).

```sh
cp .env.example .env                  # set DB_PASSWORD
docker compose up -d --build
docker compose run --rm piston-install  # judge runtimes, first time only
docker compose --profile seed run --rm seed
```

Open http://localhost:3200 and log in as `alice@contester.dev` /
`Demo-password-1` (or `admin@contester.dev` for the admin pages). Mails go to
Mailpit at http://localhost:8027.

### Running the parts locally

- Backend, against the Compose database on port 5435:

  ```sh
  cd backend
  DB_URL=jdbc:postgresql://localhost:5435/contester DB_USERNAME=contester \
  DB_PASSWORD=<from .env> SERVER_PORT=8280 COOKIE_SECURE=false \
  ./mvnw spring-boot:run
  ```

  Keep personal overrides in `src/main/resources/application-local.properties`
  (ignored by Git) and add `-Dspring-boot.run.profiles=local`. The judge needs
  `PISTON_URL` pointing at a reachable Piston; without it, runs return `503`
  and submissions stay queued.
- Frontend: `cd frontend && npm ci && npm run dev`. Vite serves on
  http://localhost:3200 and proxies `/api` to http://localhost:8280
  (`VITE_API_PROXY_TARGET` changes it).

## Checks

Run before opening a pull request; CI runs the same:

```sh
cd backend && ./mvnw verify          # Spotless, unit and integration tests (Docker needed), coverage
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

Formatting: `./mvnw spotless:apply` (Palantir Java format) and
`npm run format`. More in [docs/testing.md](docs/testing.md).

## Conventions

- Branches: `feat/...`, `fix/...`, `docs/...`.
- Commits: [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat(judge): ...`, `fix(frontend): ...`); `!` for breaking changes.
- Schema changes: a new Flyway migration `V<n>__<what>.sql`; never edit an
  applied migration.
- API changes: update [docs/api.md](docs/api.md) and the frontend types in
  `frontend/src/api`.
- Significant decisions: add an ADR in [docs/adr](docs/adr).
- User-visible changes: add a line to `CHANGELOG.md` under *Unreleased*.

## Pull requests

Keep them focused, describe what and why, and fill in the template. A PR needs
green CI and one review.
