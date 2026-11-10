package com.contester.contest;

import static com.contester.common.db.Sql.instant;
import static com.contester.common.db.Sql.ts;

import com.contester.common.db.Sql;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.ContestSummary;
import com.contester.problem.Difficulty;
import com.contester.problem.Problem;
import com.contester.problem.ProblemDtos.ProblemSummary;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Read-only SQL for contest lists and details, with the caller's registration and progress. */
@Repository
public class ContestQueries {

    private static final String SUMMARY_COLUMNS = """
            c.id, c.title, c.starts_at, c.ends_at,
            (SELECT count(*) FROM problems p WHERE p.contest_id = c.id) AS problem_count,
            (SELECT count(*) FROM contest_registrations r WHERE r.contest_id = c.id) AS participant_count,
            EXISTS (SELECT 1 FROM contest_registrations r
                    WHERE r.contest_id = c.id AND r.user_id = :userId) AS registered
            """;

    private final JdbcClient jdbc;
    private final Clock clock;

    public ContestQueries(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Published contests, optionally filtered by status and a title search. */
    public PageResponse<ContestSummary> list(ContestStatus status, String search, Long userId, PageQuery page) {
        Instant now = clock.instant();
        StringBuilder where = new StringBuilder("c.published");
        Map<String, Object> params = new HashMap<>();
        params.put("userId", userId == null ? -1L : userId);
        params.put("now", ts(now));
        String order = "c.starts_at DESC, c.id DESC";
        if (status != null) {
            switch (status) {
                case UPCOMING -> {
                    where.append(" AND c.starts_at > :now");
                    order = "c.starts_at ASC, c.id ASC";
                }
                case ONGOING -> where.append(" AND c.starts_at <= :now AND c.ends_at > :now");
                case ENDED -> {
                    where.append(" AND c.ends_at <= :now");
                    order = "c.ends_at DESC, c.id DESC";
                }
            }
        }
        if (search != null && !search.isBlank()) {
            where.append(" AND c.title ILIKE :q");
            params.put("q", Sql.likeContains(search.trim()));
        }
        long total = jdbc.sql("SELECT count(*) FROM contests c WHERE " + where)
                .params(params)
                .query(Long.class)
                .single();
        params.put("limit", page.size());
        params.put("offset", page.offset());
        List<ContestSummary> items = jdbc.sql("SELECT " + SUMMARY_COLUMNS + " FROM contests c WHERE " + where
                        + " ORDER BY " + order + " LIMIT :limit OFFSET :offset")
                .params(params)
                .query((rs, i) -> summary(rs, now))
                .list();
        return PageResponse.of(items, page, total);
    }

    public Optional<ContestSummary> summary(long contestId, Long userId) {
        Instant now = clock.instant();
        return jdbc.sql("SELECT " + SUMMARY_COLUMNS + " FROM contests c WHERE c.id = :id")
                .param("id", contestId)
                .param("userId", userId == null ? -1L : userId)
                .query((rs, i) -> summary(rs, now))
                .optional();
    }

    /** Problems of a contest in order, with whether the user solved or attempted each one. */
    public List<ProblemSummary> problems(long contestId, Long userId) {
        return jdbc.sql("""
                        SELECT p.id, p.position, p.title, p.points, p.difficulty,
                               EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id
                                       AND s.user_id = :userId AND s.status = 'ACCEPTED') AS solved,
                               EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id
                                       AND s.user_id = :userId) AS attempted
                        FROM problems p WHERE p.contest_id = :contestId ORDER BY p.position
                        """)
                .param("contestId", contestId)
                .param("userId", userId == null ? -1L : userId)
                .query((rs, i) -> new ProblemSummary(
                        rs.getLong("id"),
                        Problem.label(rs.getInt("position")),
                        rs.getString("title"),
                        rs.getInt("points"),
                        Difficulty.valueOf(rs.getString("difficulty")),
                        rs.getBoolean("solved"),
                        rs.getBoolean("attempted")))
                .list();
    }

    private static ContestSummary summary(ResultSet rs, Instant now) throws SQLException {
        Instant startsAt = instant(rs, "starts_at");
        Instant endsAt = instant(rs, "ends_at");
        return new ContestSummary(
                rs.getLong("id"),
                rs.getString("title"),
                startsAt,
                endsAt,
                ContestStatus.of(startsAt, endsAt, now),
                rs.getInt("problem_count"),
                rs.getInt("participant_count"),
                rs.getBoolean("registered"));
    }
}
