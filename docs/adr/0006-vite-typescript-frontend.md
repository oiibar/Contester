# 6. Vite and strict TypeScript for the frontend

Date: 2026-11-10 · Status: Accepted

## Context

The prototype used Create React App (no longer maintained) with plain
JavaScript, while the README claimed TypeScript.

## Decision

Vite, React 19 and TypeScript in strict mode; Redux Toolkit Query for API
state; Monaco editor bundled locally (no CDN, so the CSP stays
`script-src 'self'`); Markdown rendered without raw HTML; SCSS with design
tokens keeping the original visual identity (indigo accent, light cards).

## Consequences

Fast builds and type-checked API shapes (mirroring `docs/api.md`). Monaco is
the largest chunk and is loaded only on the problem page.
