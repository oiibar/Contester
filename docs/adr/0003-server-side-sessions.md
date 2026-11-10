# 3. Server-side sessions instead of JWT in localStorage

Date: 2026-11-10 · Status: Accepted

## Context

The prototype issued a JWT signed with a secret committed to the repository
and kept it in `localStorage`, readable by any injected script. Logging out or
changing the password did not invalidate it.

## Decision

Use Spring Session JDBC: the session lives in PostgreSQL, the browser holds an
opaque `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). CSRF
protection uses the double-submit cookie pattern (`XSRF-TOKEN` /
`X-XSRF-TOKEN`). The principal stored in the session is only the user ID and
role.

The session cookie is configured by an explicit `CookieSerializer` bean:
Spring Session on Boot 4 ignores `server.servlet.session.cookie.*`, which an
integration test caught (the cookie was sent as `SESSION` without `HttpOnly`).

## Consequences

- Sessions can be revoked: logout, "log out everywhere", password change and
  reset delete them server-side.
- One database read per authenticated request (indexed by session ID); fine at
  this scale and shared across API instances.
- Every state-changing request needs the CSRF header; the frontend's API layer
  adds it.
