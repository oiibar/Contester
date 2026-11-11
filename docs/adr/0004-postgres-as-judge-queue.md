# 4. PostgreSQL as the judge queue

Date: 2026-11-10 · Status: Accepted

## Context

Submissions must be judged asynchronously: a judgement can take seconds, and
the HTTP request should return immediately. A queue is needed that survives
restarts, never judges a submission twice concurrently, and retries after
judge outages.

## Decision

The `submissions` table is the queue. Workers claim the oldest claimable row
with

```sql
UPDATE submissions SET status = 'RUNNING', started_at = :now, attempts = attempts + 1
WHERE id = (SELECT id FROM submissions
            WHERE status = 'QUEUED' AND available_at <= :now
            ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING ...
```

backed by a partial index on queued rows. Failed attempts push `available_at`
back; a scheduled job recovers rows stuck in `RUNNING`.

## Consequences

- No broker to run or monitor; the state of each submission and its place in
  the queue are the same row, so they cannot disagree.
- Works with several API instances (`SKIP LOCKED`).
- Workers poll (every 500 ms when idle). At much higher volume a
  `LISTEN/NOTIFY` wake-up or a broker would reduce latency and load.
