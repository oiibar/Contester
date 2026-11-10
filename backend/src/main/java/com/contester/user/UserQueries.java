package com.contester.user;

import static com.contester.common.db.Sql.instant;

import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Public profile statistics and the global leaderboard. */
@Repository
public class UserQueries {

    /** Global points: the sum over every distinct problem the user has solved, in or after a contest. */
    private static final String POINTS_CTE = """
            solved AS (
                SELECT DISTINCT s.user_id, s.problem_id
                FROM submissions s JOIN contests c ON c.id = s.contest_id
                WHERE s.status = 'ACCEPTED' AND c.published
            ),
            scores AS (
                SELECT u.id AS user_id, u.username, u.country,
                       coalesce(sum(p.points), 0) AS points, count(p.id) AS solved
                FROM users u
                LEFT JOIN solved sv ON sv.user_id = u.id
                LEFT JOIN problems p ON p.id = sv.problem_id
                GROUP BY u.id
            )
            """;

    private final JdbcClient jdbc;

    public UserQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Stats(int points, int solved, int contests, int submissions, Double acceptanceRate, Integer rank) {}

    public record PublicProfile(
            String username,
            String firstName,
            String lastName,
            String bio,
            String country,
            Instant createdAt,
            Stats stats) {}

    public record Activity(
            long problemId, String problemTitle, long contestId, String contestTitle, Instant solvedAt) {}

    public record LeaderboardRow(int rank, String username, String country, int points, int solved) {}

    public Optional<PublicProfile> profile(String username) {
        return jdbc.sql("WITH " + POINTS_CTE + """
                        , ranked AS (
                            SELECT user_id, points, solved,
                                   rank() OVER (ORDER BY points DESC) AS rnk
                            FROM scores WHERE points > 0
                        )
                        SELECT u.username, u.first_name, u.last_name, u.bio, u.country, u.created_at,
                               sc.points, sc.solved, r.rnk,
                               (SELECT count(*) FROM contest_registrations cr WHERE cr.user_id = u.id) AS contests,
                               (SELECT count(*) FROM submissions s WHERE s.user_id = u.id
                                  AND s.status NOT IN ('QUEUED', 'RUNNING', 'INTERNAL_ERROR')) AS judged,
                               (SELECT count(*) FROM submissions s WHERE s.user_id = u.id
                                  AND s.status = 'ACCEPTED') AS accepted
                        FROM users u
                        JOIN scores sc ON sc.user_id = u.id
                        LEFT JOIN ranked r ON r.user_id = u.id
                        WHERE lower(u.username) = lower(:username)
                        """)
                .param("username", username)
                .query((rs, i) -> {
                    int judged = rs.getInt("judged");
                    int rank = rs.getInt("rnk");
                    Integer rankOrNull = rs.wasNull() ? null : rank;
                    Double rate = judged == 0 ? null : rs.getInt("accepted") / (double) judged;
                    return new PublicProfile(
                            rs.getString("username"),
                            rs.getString("first_name"),
                            rs.getString("last_name"),
                            rs.getString("bio"),
                            rs.getString("country"),
                            instant(rs, "created_at"),
                            new Stats(
                                    rs.getInt("points"),
                                    rs.getInt("solved"),
                                    rs.getInt("contests"),
                                    judged,
                                    rate,
                                    rankOrNull));
                })
                .optional();
    }

    /** The user's most recent first acceptances. */
    public List<Activity> activity(long userId, int limit) {
        return jdbc.sql("""
                        SELECT s.problem_id, p.title AS problem_title, c.id AS contest_id,
                               c.title AS contest_title, min(s.created_at) AS solved_at
                        FROM submissions s
                        JOIN problems p ON p.id = s.problem_id
                        JOIN contests c ON c.id = s.contest_id
                        WHERE s.user_id = :userId AND s.status = 'ACCEPTED' AND c.published
                        GROUP BY s.problem_id, p.title, c.id, c.title
                        ORDER BY solved_at DESC
                        LIMIT :limit
                        """)
                .param("userId", userId)
                .param("limit", limit)
                .query((rs, i) -> new Activity(
                        rs.getLong("problem_id"),
                        rs.getString("problem_title"),
                        rs.getLong("contest_id"),
                        rs.getString("contest_title"),
                        instant(rs, "solved_at")))
                .list();
    }

    /** Users with at least one solved problem, by points; equal points share a rank. */
    public PageResponse<LeaderboardRow> leaderboard(String country, PageQuery page) {
        String filter = country == null ? "" : " AND country = :country";
        long total = jdbc.sql("WITH " + POINTS_CTE + " SELECT count(*) FROM scores WHERE points > 0" + filter)
                .param("country", country == null ? "" : country)
                .query(Long.class)
                .single();
        List<LeaderboardRow> rows = jdbc.sql("WITH " + POINTS_CTE
                        + " SELECT username, country, points, solved, rank() OVER (ORDER BY points DESC) AS rnk"
                        + " FROM scores WHERE points > 0" + filter
                        + " ORDER BY rnk, lower(username) LIMIT :limit OFFSET :offset")
                .param("country", country == null ? "" : country)
                .param("limit", page.size())
                .param("offset", page.offset())
                .query((rs, i) -> new LeaderboardRow(
                        rs.getInt("rnk"),
                        rs.getString("username"),
                        rs.getString("country"),
                        rs.getInt("points"),
                        rs.getInt("solved")))
                .list();
        return PageResponse.of(rows, page, total);
    }
}
