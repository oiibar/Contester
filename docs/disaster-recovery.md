# Disaster recovery

## What must survive

| Data | Where | Backed up by |
|---|---|---|
| Users, contests, problems, tests, submissions, sessions | PostgreSQL volume `db-data` | `scripts/backup.sh` |
| Judge runtimes | `piston-packages` | Not needed: `piston-install` reinstalls them |
| Metrics and Grafana state | `prometheus-data`, `grafana-data` | Not backed up; dashboards are provisioned from the repository |
| Configuration | `.env` on the host | Keep a copy in a password manager |
| Code and images | GitHub, GHCR | — |

Targets for a small deployment:

- **RPO 24 h**, from the daily dump. During contests, run the backup more often
  if losing a day of submissions is not acceptable.
- **RTO 1 h**: new host, restore, smoke test.

## Backups

Run the backup daily from cron on the host, for example at 03:15 UTC:

```sh
15 3 * * * cd /srv/contester && COMPOSE="docker compose -f compose.yml -f compose.prod.yml" scripts/backup.sh >> backups/backup.log 2>&1
```

The script dumps the database in custom format, checks that `pg_restore --list`
can read the dump, and keeps the newest 14 dumps. Copy the dumps to storage
outside the host, such as another region or versioned object storage. A backup
on the same disk does not survive the loss of that disk.

## Restore drill

```sh
scripts/backup.sh
docker compose exec db psql -U contester -c "delete from submissions where id > 100"   # simulate data loss
CONFIRM=yes scripts/restore.sh backups/contester-<stamp>.dump
scripts/smoke.sh
```

Last drill, 2026-11-10, local stack with demo data: a 1.0 MB dump; 74 of 174
submissions deleted; the restore took 7.9 s including the API restart; after
it, all 174 submissions were back and the smoke test passed.

## Full host loss

1. Prepare a new host with Docker (see
   [deployment.md](deployment.md#requirements)).
2. Clone the repository at the deployed tag and restore `.env`.
3. Run `$COMPOSE up -d db` and wait until it is healthy.
4. Run `CONFIRM=yes scripts/restore.sh <latest dump>`.
5. Run `APP_VERSION=<version> scripts/deploy.sh`, which installs the runtimes
   and runs the smoke test.
6. Point DNS at the new host. Caddy issues a new certificate.

Sessions are stored in the database, so users stay logged in after a restore
unless the dump is older than their session.
