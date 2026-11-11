package com.contester.contest;

import com.contester.auth.CurrentUser;
import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.ContestDetail;
import com.contester.contest.ContestDtos.ContestSummary;
import java.time.Clock;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Public contest pages and registration. Unpublished contests exist only for admins. */
@Service
public class ContestService {

    private final ContestRepository contests;
    private final ContestQueries queries;
    private final JdbcClient jdbc;
    private final Clock clock;

    public ContestService(ContestRepository contests, ContestQueries queries, JdbcClient jdbc, Clock clock) {
        this.contests = contests;
        this.queries = queries;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** The contest if the caller may see it; otherwise 404, so drafts are not revealed. */
    public Contest requireVisible(long contestId) {
        return contests.findById(contestId)
                .filter(c -> c.isPublished() || CurrentUser.isAdmin())
                .orElseThrow(() -> ApiException.notFound("Contest"));
    }

    @Transactional(readOnly = true)
    public PageResponse<ContestSummary> list(ContestStatus status, String search, PageQuery page) {
        return queries.list(status, search, CurrentUser.idOrNull(), page);
    }

    @Transactional(readOnly = true)
    public ContestDetail detail(long contestId) {
        Contest contest = requireVisible(contestId);
        Long userId = CurrentUser.idOrNull();
        ContestSummary summary = queries.summary(contestId, userId).orElseThrow();
        boolean problemsVisible = summary.status() != ContestStatus.UPCOMING || CurrentUser.isAdmin();
        return ContestDetail.of(
                summary, contest.getDescription(), problemsVisible ? queries.problems(contestId, userId) : List.of());
    }

    /** Idempotent. Allowed until the contest ends. */
    @Transactional
    public ContestSummary register(long contestId) {
        long userId = CurrentUser.required().id();
        Contest contest = requireVisible(contestId);
        if (contest.status(clock.instant()) == ContestStatus.ENDED) {
            throw ApiException.rule("This contest has ended");
        }
        ensureRegistered(contestId, userId);
        return queries.summary(contestId, userId).orElseThrow();
    }

    /** Allowed only before the start, so standings never lose a participant mid-contest. */
    @Transactional
    public void unregister(long contestId) {
        long userId = CurrentUser.required().id();
        Contest contest = requireVisible(contestId);
        if (contest.status(clock.instant()) != ContestStatus.UPCOMING) {
            throw ApiException.rule("You can only leave a contest before it starts");
        }
        jdbc.sql("DELETE FROM contest_registrations WHERE contest_id = ? AND user_id = ?")
                .params(contestId, userId)
                .update();
    }

    public void ensureRegistered(long contestId, long userId) {
        jdbc.sql("""
                        INSERT INTO contest_registrations (contest_id, user_id) VALUES (?, ?)
                        ON CONFLICT DO NOTHING
                        """).params(contestId, userId).update();
    }
}
