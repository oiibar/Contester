-- The claim query orders by id (FIFO) and filters on available_at. An index on
-- (available_at, id) cannot serve that order, so with many judged rows the
-- planner walked the primary key instead (78 ms at 200k submissions, 0.14 ms
-- with this index; docs/performance.md). Only queued rows are indexed.
DROP INDEX idx_submissions_queue;
CREATE INDEX idx_submissions_queue ON submissions (id) WHERE status = 'QUEUED';
