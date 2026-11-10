## What and why

<!-- What does this change, and why is it needed? Link the issue if there is one. -->

## How it was tested

- [ ] `./mvnw verify` (backend)
- [ ] `npm run typecheck && npm run lint && npm test` (frontend)
- [ ] Tried in the running stack (`docker compose up`)

## Checklist

- [ ] API changes are reflected in `docs/api.md`
- [ ] Schema changes are a new Flyway migration (never edit an applied one)
- [ ] User-visible changes are in `CHANGELOG.md` under "Unreleased"
- [ ] No secrets, credentials or personal data in the diff
