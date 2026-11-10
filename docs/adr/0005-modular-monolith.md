# 5. One deployable API, modules by feature

Date: 2026-11-10 · Status: Accepted

## Context

The domain is small (users, contests, problems, submissions, comments) and the
team is one person. The judge workers need the same database as the API.

## Decision

One Spring Boot application, packages by feature (`auth`, `contest`,
`problem`, `submission`, `judge`, `user`, `discussion`) plus `common`.
Read models are SQL through `JdbcClient`; aggregates are written with JPA
entities that refer to each other by ID. The judge workers run inside the API
process (`app.judge.workers`); setting it to 0 leaves judging to other
instances.

## Consequences

- One image to build, deploy and observe.
- Judge workers can be scaled separately later by running the same image with
  the web server off and workers on.
