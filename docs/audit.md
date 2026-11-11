# Audit of the original code

State before the rework: commit `d849bea` (`com.example.tutorial` backend,
Create React App frontend). These findings drove the rewrite; each row says
where the replacement lives.

## Critical

| # | Finding | Impact | Resolution |
|---|---|---|---|
| C1 | Verdicts were produced in the browser: the frontend ran the samples through `/api/v1/execute` and posted `{userId, problemId, code, results}` to `/execute/submit`. The server stored the entity as sent and added the problem's points. | Anyone could post any `userId` and get full points without solving anything. | Server-side judging against hidden tests ([ADR 2](adr/0002-server-side-judging-with-piston.md), [judge.md](judge.md)); the submitter is the session principal. |
| C2 | `/api/v1/execute` was `permitAll` and forwarded arbitrary code to JDoodle with the owner's client ID and secret hard-coded in the controller. | Free code execution for the internet on the owner's account; the credentials are public in Git history. | Endpoint removed; self-hosted Piston on a private network; runs need a session and are rate-limited. **Rotate the JDoodle secret.** |
| C3 | JWT signing secret and database password committed in `application.properties`. | Anyone with the repository can forge tokens for any user of a deployment that kept the default. | JWT removed ([ADR 3](adr/0003-server-side-sessions.md)); all configuration from the environment; gitleaks in CI. Treat the old secret as compromised. |
| C4 | Every submission added the problem's points again; there was no penalty, time or order. | Scores were meaningless. | ICPC-style standings computed in SQL from verdicts ([StandingsService](../backend/src/main/java/com/contester/contest/StandingsService.java)). |

## High

| # | Finding | Resolution |
|---|---|---|
| H1 | JWT stored in `localStorage`, readable by any injected script. | `HttpOnly` session cookie. |
| H2 | CSRF protection disabled; CORS opened to the dev origin. | Same-origin API behind nginx, double-submit CSRF token. |
| H3 | Actuator ignored by Spring Security and exposed with `show-details=always`. | Actuator internal only, details hidden ([security.md](security.md)). |
| H4 | `server.error.include-message=always`, DEBUG logging of web and SQL. | Problem details without internals, request IDs, JSON logs. |
| H5 | `PATCH` and `DELETE /api/v1/users/{userId}` only required a valid token, so any user could edit or delete any other account (IDOR). `UserDto` copied the password hash into responses, so `GET /users` listed every user's e-mail and password hash. | Account changes only through `/api/v1/me`; public profiles without e-mail (`AuthorizationIT`). |
| H6 | `ddl-auto=update`, no migrations. | Flyway migration with constraints and indexes ([database.md](database.md)). |
| H7 | No authorization rules beyond "authenticated": no admin role, contests and problems editable by anyone or by nobody. | `ADMIN` role, admin API and UI. |

## Medium

- No tests (only the generated `contextLoads`). Now: unit, integration with
  Testcontainers, opt-in Piston tests, and Playwright ([testing.md](testing.md)).
- Problems were JavaScript-only function signatures with input spliced into
  source code. Now: stdin/stdout in Python, JavaScript, Java and C++.
- Hard-coded `http://localhost:8080` in the frontend. Now: relative `/api`
  behind nginx.
- Rate limiting existed only for some endpoints, keyed without a trusted
  client IP. Now: [ADR 7](adr/0007-in-process-rate-limiting.md).
- Swarm compose file, IDE files and debug logs in the repository. Removed;
  `.idea` and logs ignored.

## Kept

- Product idea, pages and visual identity (indigo accent, white cards, gray
  background), SCSS, Prometheus/Grafana monitoring and the SLO dashboard.
