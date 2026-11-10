package com.contester.discussion;

import static com.contester.common.db.Sql.instant;
import static com.contester.common.db.Sql.ts;

import com.contester.auth.AppPrincipal;
import com.contester.auth.CurrentUser;
import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.problem.ProblemService;
import com.contester.user.User;
import com.contester.user.UserRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Problem discussions: top-level comments with one level of replies. */
@Service
public class CommentService {

    private final JdbcClient jdbc;
    private final ProblemService problems;
    private final UserRepository users;
    private final Clock clock;

    public CommentService(JdbcClient jdbc, ProblemService problems, UserRepository users, Clock clock) {
        this.jdbc = jdbc;
        this.problems = problems;
        this.users = users;
        this.clock = clock;
    }

    public record Author(String username) {}

    public record Comment(
            long id,
            Author author,
            String body,
            Instant createdAt,
            Instant updatedAt,
            boolean canDelete,
            List<Comment> replies) {}

    public record CommentInput(@NotBlank @Size(max = 2000) String body, Long parentId) {}

    private record Row(
            long id, Long parentId, long authorId, String username, String body, Instant created, Instant updated) {}

    private static final String SELECT = """
            SELECT c.id, c.parent_id, c.author_id, u.username, c.body, c.created_at, c.updated_at
            FROM comments c JOIN users u ON u.id = c.author_id
            """;

    @Transactional(readOnly = true)
    public PageResponse<Comment> list(long problemId, PageQuery page) {
        problems.requireVisible(problemId);
        long total = jdbc.sql("SELECT count(*) FROM comments WHERE problem_id = ? AND parent_id IS NULL")
                .param(problemId)
                .query(Long.class)
                .single();
        List<Row> top = jdbc.sql(SELECT
                        + " WHERE c.problem_id = :problemId AND c.parent_id IS NULL"
                        + " ORDER BY c.created_at DESC, c.id DESC LIMIT :limit OFFSET :offset")
                .param("problemId", problemId)
                .param("limit", page.size())
                .param("offset", page.offset())
                .query((rs, i) -> row(rs))
                .list();
        Map<Long, List<Comment>> replies = new HashMap<>();
        if (!top.isEmpty()) {
            jdbc.sql(SELECT + " WHERE c.parent_id IN (:ids) ORDER BY c.created_at, c.id")
                    .param("ids", top.stream().map(Row::id).toList())
                    .query((rs, i) -> row(rs))
                    .list()
                    .forEach(r -> replies.computeIfAbsent(r.parentId(), k -> new ArrayList<>())
                            .add(toDto(r, List.of())));
        }
        List<Comment> items = top.stream()
                .map(r -> toDto(r, replies.getOrDefault(r.id(), List.of())))
                .toList();
        return PageResponse.of(items, page, total);
    }

    @Transactional
    public Comment create(long problemId, CommentInput input) {
        AppPrincipal principal = CurrentUser.required();
        User user =
                users.findById(principal.id()).orElseThrow(() -> ApiException.unauthorized("Authentication required"));
        if (user.getEmailVerifiedAt() == null) {
            throw ApiException.forbidden("Confirm your e-mail address before posting comments");
        }
        problems.requireVisible(problemId);
        if (input.parentId() != null) {
            Row parent = jdbc.sql(SELECT + " WHERE c.id = ? AND c.problem_id = ?")
                    .params(input.parentId(), problemId)
                    .query((rs, i) -> row(rs))
                    .optional()
                    .orElseThrow(() -> ApiException.notFound("Parent comment"));
            if (parent.parentId() != null) {
                throw ApiException.rule("Replies can only be made to top-level comments");
            }
        }
        Instant now = clock.instant();
        long id = jdbc.sql("""
                        INSERT INTO comments (problem_id, author_id, parent_id, body, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?) RETURNING id
                        """)
                .params(problemId, user.getId(), input.parentId(), input.body().strip(), ts(now), ts(now))
                .query(Long.class)
                .single();
        return toDto(
                jdbc.sql(SELECT + " WHERE c.id = ?")
                        .param(id)
                        .query((rs, i) -> row(rs))
                        .single(),
                List.of());
    }

    /** Author or admin; replies go with the comment (ON DELETE CASCADE). */
    @Transactional
    public void delete(long commentId) {
        AppPrincipal user = CurrentUser.required();
        Long author = jdbc.sql("SELECT author_id FROM comments WHERE id = ?")
                .param(commentId)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> ApiException.notFound("Comment"));
        if (author != user.id() && !user.isAdmin()) {
            throw ApiException.forbidden("You can only delete your own comments");
        }
        jdbc.sql("DELETE FROM comments WHERE id = ?").param(commentId).update();
    }

    private static Row row(ResultSet rs) throws SQLException {
        long parent = rs.getLong("parent_id");
        Long parentId = rs.wasNull() ? null : parent; // wasNull() refers to the last column read
        return new Row(
                rs.getLong("id"),
                parentId,
                rs.getLong("author_id"),
                rs.getString("username"),
                rs.getString("body"),
                instant(rs, "created_at"),
                instant(rs, "updated_at"));
    }

    private static Comment toDto(Row r, List<Comment> replies) {
        var caller = CurrentUser.optional();
        boolean canDelete =
                caller.map(u -> u.id() == r.authorId() || u.isAdmin()).orElse(false);
        return new Comment(r.id(), new Author(r.username()), r.body(), r.created(), r.updated(), canDelete, replies);
    }
}
