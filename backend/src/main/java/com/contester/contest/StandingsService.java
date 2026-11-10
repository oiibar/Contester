package com.contester.contest;

import static com.contester.common.db.Sql.ts;

import com.contester.common.db.Sql;
import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.ProblemCell;
import com.contester.contest.ContestDtos.Standings;
import com.contester.contest.ContestDtos.StandingsProblem;
import com.contester.contest.ContestDtos.StandingsRow;
import com.contester.problem.Problem;
import com.contester.problem.ProblemRepository;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * ICPC-style standings computed in SQL from in-contest submissions.
 *
 * <p>A problem scores its points on the first accepted submission. Penalty is the minutes from the
 * contest start to each first acceptance plus {@value #PENALTY_PER_REJECTION} minutes per rejected
 * attempt before it. Compilation and judge errors are not attempts. Equal (points, penalty) pairs
 * share a rank.
 */
@Service
public class StandingsService {

    static final int PENALTY_PER_REJECTION = 10;

    /** Per (user, problem): first acceptance time and rejected attempts before it (or in total). */
    private static final String CELLS_CTE = """
            counted AS (
                SELECT user_id, problem_id, status, created_at
                FROM submissions
                WHERE contest_id = :contestId AND in_contest
                  AND status IN ('ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED',
                                 'MEMORY_LIMIT_EXCEEDED', 'RUNTIME_ERROR')
            ),
            first_ac AS (
                SELECT user_id, problem_id, min(created_at) AS ac_at
                FROM counted WHERE status = 'ACCEPTED' GROUP BY user_id, problem_id
            ),
            cells AS (
                SELECT c.user_id, c.problem_id, f.ac_at,
                       count(*) FILTER (WHERE f.ac_at IS NULL OR c.created_at < f.ac_at) AS rejected
                FROM counted c
                LEFT JOIN first_ac f ON f.user_id = c.user_id AND f.problem_id = c.problem_id
                GROUP BY c.user_id, c.problem_id, f.ac_at
            )
            """;

    private static final String RANKED_SQL = "WITH " + CELLS_CTE + """
            , participants AS (
                SELECT user_id FROM contest_registrations WHERE contest_id = :contestId
                UNION
                SELECT user_id FROM cells
            ),
            totals AS (
                SELECT pa.user_id,
                       coalesce(sum(p.points) FILTER (WHERE ce.ac_at IS NOT NULL), 0) AS points,
                       coalesce(sum(floor(extract(EPOCH FROM ce.ac_at - :startsAt) / 60)
                                    + %d * ce.rejected) FILTER (WHERE ce.ac_at IS NOT NULL), 0) AS penalty
                FROM participants pa
                LEFT JOIN cells ce ON ce.user_id = pa.user_id
                LEFT JOIN problems p ON p.id = ce.problem_id
                GROUP BY pa.user_id
            )
            SELECT t.user_id, t.points, t.penalty, u.username, u.country,
                   rank() OVER (ORDER BY t.points DESC, t.penalty ASC) AS rnk
            FROM totals t JOIN users u ON u.id = t.user_id
            ORDER BY rnk, lower(u.username)
            LIMIT :limit OFFSET :offset
            """.formatted(PENALTY_PER_REJECTION);

    private static final String COUNT_SQL = "WITH " + CELLS_CTE + """
            SELECT count(*) FROM (
                SELECT user_id FROM contest_registrations WHERE contest_id = :contestId
                UNION
                SELECT user_id FROM cells
            ) participants
            """;

    private static final String PAGE_CELLS_SQL = "WITH " + CELLS_CTE + """
            SELECT user_id, problem_id, rejected, ac_at,
                   floor(extract(EPOCH FROM ac_at - :startsAt) / 60) AS solved_minute
            FROM cells WHERE user_id IN (:userIds)
            """;

    private final ContestService contests;
    private final ProblemRepository problems;
    private final JdbcClient jdbc;
    private final Clock clock;

    public StandingsService(ContestService contests, ProblemRepository problems, JdbcClient jdbc, Clock clock) {
        this.contests = contests;
        this.problems = problems;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    private record Ranked(long userId, int rank, String username, String country, int points, long penalty) {}

    private record CellKey(long userId, long problemId) {}

    @Transactional(readOnly = true)
    public Standings standings(long contestId, PageQuery page) {
        Contest contest = contests.requireVisible(contestId);
        if (contest.status(clock.instant()) == ContestStatus.UPCOMING) {
            throw ApiException.rule("Standings are available once the contest starts");
        }
        List<Problem> contestProblems = problems.findByContestIdOrderByPosition(contestId);
        List<StandingsProblem> header = contestProblems.stream()
                .map(p -> new StandingsProblem(p.getId(), p.label(), p.getPoints()))
                .toList();

        Map<String, Object> params = new HashMap<>();
        params.put("contestId", contestId);
        params.put("startsAt", ts(contest.getStartsAt()));
        long total = jdbc.sql(COUNT_SQL).params(params).query(Long.class).single();

        params.put("limit", page.size());
        params.put("offset", page.offset());
        List<Ranked> ranked = jdbc.sql(RANKED_SQL)
                .params(params)
                .query((rs, i) -> new Ranked(
                        rs.getLong("user_id"),
                        rs.getInt("rnk"),
                        rs.getString("username"),
                        rs.getString("country"),
                        rs.getInt("points"),
                        rs.getLong("penalty")))
                .list();

        Map<CellKey, ProblemCell> cells = new HashMap<>();
        if (!ranked.isEmpty()) {
            params.put("userIds", ranked.stream().map(Ranked::userId).toList());
            jdbc.sql(PAGE_CELLS_SQL).params(params).query(rs -> {
                long userId = rs.getLong("user_id");
                long problemId = rs.getLong("problem_id");
                boolean solved = Sql.instant(rs, "ac_at") != null;
                int rejected = rs.getInt("rejected");
                cells.put(
                        new CellKey(userId, problemId),
                        new ProblemCell(
                                problemId,
                                solved,
                                rejected + (solved ? 1 : 0),
                                solved ? Sql.nullableInt(rs, "solved_minute") : null));
            });
        }

        List<StandingsRow> rows = new ArrayList<>(ranked.size());
        for (Ranked r : ranked) {
            List<ProblemCell> row = contestProblems.stream()
                    .map(p -> cells.getOrDefault(
                            new CellKey(r.userId(), p.getId()), new ProblemCell(p.getId(), false, 0, null)))
                    .toList();
            rows.add(new StandingsRow(r.rank(), r.username(), r.country(), r.points(), r.penalty(), row));
        }
        return new Standings(header, PageResponse.of(rows, page, total));
    }
}
