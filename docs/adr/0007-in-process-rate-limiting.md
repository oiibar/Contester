# 7. In-process rate limiting

Date: 2026-11-10 · Status: Accepted

## Context

Login, registration, password reset, code runs, submissions and comments need
limits against brute force and abuse of the judge.

## Decision

Token buckets (Bucket4j) in memory, keyed by action and user ID (or client IP
for anonymous actions). The client IP comes from the TCP peer, or from
`X-Forwarded-For` only when the peer is a trusted private-network proxy.
Idle buckets are evicted.

## Consequences

- No extra infrastructure.
- Limits are per API instance. Running several instances would multiply them;
  then move the buckets to a shared store (Bucket4j supports PostgreSQL and
  Redis backends).
