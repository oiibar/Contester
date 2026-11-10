package com.contester.submission;

import static com.contester.common.db.Sql.instant;
import static com.contester.common.db.Sql.nullableInt;
import static com.contester.common.db.Sql.ts;

import com.contester.problem.Problem;
import com.contester.submission.SubmissionDtos.Submission;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Submissions and the judge queue. The queue is the {@code submissions} table itself: workers claim
 * rows with {@code FOR UPDATE SKIP LOCKED}, so several workers (or API replicas) never judge the
 * same submission twice and no message broker is needed (ADR 0004).
 */
@Repository
public class SubmissionRepository {

    private static final String VIEW_COLUMNS = """
            s.id, s.problem_id, p.position, p.title AS problem_title, s.contest_id, u.username,
            s.language, s.status, s.passed_count, s.total_count, s.failed_test, s.time_ms,
            s.compile_output, s.in_contest, s.created_at, s.judged_at
            FROM submissions s
            JOIN problems p ON p.id = s.problem_id
            JOIN users u ON u.id = s.user_id
            """;

    private final JdbcClient jdbc;

    public SubmissionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** What the submit endpoint stores. */
    public record NewSubmission(
            long userId,
            long problemId,
            long contestId,
            UUID clientRequestId,
            String language,
            String sourceCode,
            boolean inContest,
            Instant createdAt) {}

    /** Stored identity of an earlier request, used to answer idempotent replays. */
    public record Existing(long id, long problemId, String language, String sourceCode) {}

    /** The data a worker needs to judge one submission. */
    public record Job(long id, long problemId, String language, String sourceCode, int attempts) {}

    /** Inserts the submission unless the same {@code clientRequestId} was used; returns the new ID. */
    public Optional<Long> insert(NewSubmission s) {
        return jdbc.sql("""
                        INSERT INTO submissions (user_id, problem_id, contest_id, client_request_id, language,
                                                 source_code, in_contest, created_at, available_at)
                        VALUES (:userId, :problemId, :contestId, :clientRequestId, :language,
                                :sourceCode, :inContest, :createdAt, :createdAt)
                        ON CONFLICT (user_id, client_request_id) DO NOTHING
                        RETURNING id
                        """)
                .param("userId", s.userId())
                .param("problemId", s.problemId())
                .param("contestId", s.contestId())
                .param("clientRequestId", s.clientRequestId())
                .param("language", s.language())
                .param("sourceCode", s.sourceCode())
                .param("inContest", s.inContest())
                .param("createdAt", ts(s.createdAt()))
                .query(Long.class)
                .optional();
    }

    public Optional<Existing> findByRequest(long userId, UUID clientRequestId) {
        return jdbc.sql("""
                        SELECT id, problem_id, language, source_code FROM submissions
                        WHERE user_id = ? AND client_request_id = ?
                        """)
                .params(userId, clientRequestId)
                .query((rs, i) -> new Existing(
                        rs.getLong("id"),
                        rs.getLong("problem_id"),
                        rs.getString("language"),
                        rs.getString("source_code")))
                .optional();
    }

    public Optional<Submission> findView(long id) {
        return jdbc.sql("SELECT " + VIEW_COLUMNS + " WHERE s.id = ?")
                .param(id)
                .query((rs, i) -> view(rs))
                .optional();
    }

    public Optional<Long> ownerOf(long id) {
        return jdbc.sql("SELECT user_id FROM submissions WHERE id = ?")
                .param(id)
                .query(Long.class)
                .optional();
    }

    public String sourceCode(long id) {
        return jdbc.sql("SELECT source_code FROM submissions WHERE id = ?")
                .param(id)
                .query(String.class)
                .single();
    }

    /** One user's submissions, newest first, optionally narrowed to a problem or contest. */
    public List<Submission> listForUser(long userId, Long problemId, Long contestId, int limit, long offset) {
        return jdbc.sql("SELECT " + VIEW_COLUMNS + " WHERE s.user_id = :userId" + filters(problemId, contestId)
                        + " ORDER BY s.created_at DESC, s.id DESC LIMIT :limit OFFSET :offset")
                .param("userId", userId)
                .param("problemId", problemId == null ? -1L : problemId)
                .param("contestId", contestId == null ? -1L : contestId)
                .param("limit", limit)
                .param("offset", offset)
                .query((rs, i) -> view(rs))
                .list();
    }

    public long countForUser(long userId, Long problemId, Long contestId) {
        return jdbc.sql("SELECT count(*) FROM submissions s WHERE s.user_id = :userId" + filters(problemId, contestId))
                .param("userId", userId)
                .param("problemId", problemId == null ? -1L : problemId)
                .param("contestId", contestId == null ? -1L : contestId)
                .query(Long.class)
                .single();
    }

    private static String filters(Long problemId, Long contestId) {
        return (problemId == null ? "" : " AND s.problem_id = :problemId")
                + (contestId == null ? "" : " AND s.contest_id = :contestId");
    }

    // ------------------------------------------------------------------ queue --

    /** Atomically moves the oldest queued submission to RUNNING and returns it. */
    @Transactional
    public Optional<Job> claimNext(Instant now) {
        return jdbc.sql("""
                        UPDATE submissions SET status = 'RUNNING', started_at = :now, attempts = attempts + 1
                        WHERE id = (SELECT id FROM submissions WHERE status = 'QUEUED' AND available_at <= :now
                                    ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
                        RETURNING id, problem_id, language, source_code, attempts
                        """)
                .param("now", ts(now))
                .query((rs, i) -> new Job(
                        rs.getLong("id"),
                        rs.getLong("problem_id"),
                        rs.getString("language"),
                        rs.getString("source_code"),
                        rs.getInt("attempts")))
                .optional();
    }

    /** One stored per-test outcome. */
    public record ResultRow(int position, SubmissionStatus verdict, Integer timeMs, String actualOutput) {}

    /** The final verdict of a judged submission. */
    public record Verdict(
            SubmissionStatus status,
            int passedCount,
            int totalCount,
            Integer failedTest,
            Integer timeMs,
            String compileOutput,
            List<ResultRow> results) {}

    /** Stores the verdict, unless the row was requeued (rejudge) or deleted meanwhile. */
    @Transactional
    public boolean complete(long id, Verdict v, Instant now) {
        int updated = jdbc.sql("""
                        UPDATE submissions
                        SET status = :status, passed_count = :passed, total_count = :total, failed_test = :failed,
                            time_ms = :timeMs, compile_output = :compileOutput, judged_at = :now
                        WHERE id = :id AND status = 'RUNNING'
                        """)
                .param("id", id)
                .param("status", v.status().name())
                .param("passed", v.passedCount())
                .param("total", v.totalCount())
                .param("failed", v.failedTest())
                .param("timeMs", v.timeMs())
                .param("compileOutput", v.compileOutput())
                .param("now", ts(now))
                .update();
        if (updated == 0) {
            return false;
        }
        jdbc.sql("DELETE FROM submission_results WHERE submission_id = ?")
                .param(id)
                .update();
        for (ResultRow r : v.results()) {
            jdbc.sql("""
                            INSERT INTO submission_results (submission_id, position, verdict, time_ms, actual_output)
                            VALUES (?, ?, ?, ?, ?)
                            """)
                    .params(id, r.position(), r.verdict().name(), r.timeMs(), r.actualOutput())
                    .update();
        }
        return true;
    }

    /**
     * After a judge infrastructure failure: back to the queue, not claimable until {@code retryAt},
     * or INTERNAL_ERROR once out of attempts.
     */
    public void releaseAfterFailure(long id, int maxAttempts, Instant now, Instant retryAt) {
        jdbc.sql("""
                        UPDATE submissions
                        SET status = CASE WHEN attempts >= :max THEN 'INTERNAL_ERROR' ELSE 'QUEUED' END,
                            judged_at = CASE WHEN attempts >= :max THEN CAST(:now AS timestamptz) ELSE NULL END,
                            available_at = :retryAt
                        WHERE id = :id AND status = 'RUNNING'
                        """)
                .param("id", id)
                .param("max", maxAttempts)
                .param("now", ts(now))
                .param("retryAt", ts(retryAt))
                .update();
    }

    /** Requeues submissions stuck in RUNNING (a worker died mid-judge). Returns the number touched. */
    public int recoverStale(Instant cutoff, int maxAttempts, Instant now) {
        return jdbc.sql("""
                        UPDATE submissions
                        SET status = CASE WHEN attempts >= :max THEN 'INTERNAL_ERROR' ELSE 'QUEUED' END,
                            judged_at = CASE WHEN attempts >= :max THEN CAST(:now AS timestamptz) ELSE NULL END
                        WHERE status = 'RUNNING' AND started_at < :cutoff
                        """)
                .param("cutoff", ts(cutoff))
                .param("max", maxAttempts)
                .param("now", ts(now))
                .update();
    }

    /** Puts every finished submission of a problem back in the queue. */
    @Transactional
    public int requeueProblem(long problemId, Instant now) {
        jdbc.sql("""
                        DELETE FROM submission_results WHERE submission_id IN
                            (SELECT id FROM submissions WHERE problem_id = ? AND status NOT IN ('QUEUED', 'RUNNING'))
                        """).param(problemId).update();
        return jdbc.sql("""
                        UPDATE submissions
                        SET status = 'QUEUED', attempts = 0, passed_count = 0, total_count = 0, failed_test = NULL,
                            time_ms = NULL, compile_output = NULL, started_at = NULL, judged_at = NULL,
                            available_at = ?
                        WHERE problem_id = ? AND status NOT IN ('QUEUED', 'RUNNING')
                        """).params(ts(now), problemId).update();
    }

    public long countQueued() {
        return jdbc.sql("SELECT count(*) FROM submissions WHERE status = 'QUEUED'")
                .query(Long.class)
                .single();
    }

    /** Stored results joined with the current tests (sample flag and, for samples only, the data). */
    public List<SubmissionDtos.TestResult> results(long submissionId, long problemId) {
        return jdbc.sql("""
                        SELECT r.position, r.verdict, r.time_ms, r.actual_output,
                               coalesce(t.sample, FALSE) AS sample, t.input, t.expected_output
                        FROM submission_results r
                        LEFT JOIN test_cases t ON t.problem_id = ? AND t.position = r.position
                        WHERE r.submission_id = ?
                        ORDER BY r.position
                        """)
                .params(problemId, submissionId)
                .query((rs, i) -> {
                    boolean sample = rs.getBoolean("sample");
                    return new SubmissionDtos.TestResult(
                            rs.getInt("position"),
                            sample,
                            SubmissionStatus.valueOf(rs.getString("verdict")),
                            nullableInt(rs, "time_ms"),
                            sample ? rs.getString("input") : null,
                            sample ? rs.getString("expected_output") : null,
                            sample ? rs.getString("actual_output") : null);
                })
                .list();
    }

    private static Submission view(ResultSet rs) throws SQLException {
        return new Submission(
                rs.getLong("id"),
                rs.getLong("problem_id"),
                Problem.label(rs.getInt("position")),
                rs.getString("problem_title"),
                rs.getLong("contest_id"),
                rs.getString("username"),
                rs.getString("language"),
                SubmissionStatus.valueOf(rs.getString("status")),
                rs.getInt("passed_count"),
                rs.getInt("total_count"),
                nullableInt(rs, "failed_test"),
                nullableInt(rs, "time_ms"),
                rs.getString("compile_output"),
                rs.getBoolean("in_contest"),
                instant(rs, "created_at"),
                instant(rs, "judged_at"),
                null,
                null);
    }
}
