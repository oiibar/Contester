package com.contester.problem;

import com.contester.auth.CurrentUser;
import com.contester.common.error.ApiException;
import com.contester.contest.Contest;
import com.contester.contest.ContestService;
import com.contester.contest.ContestStatus;
import com.contester.problem.ProblemDtos.ProblemDetail;
import com.contester.problem.ProblemDtos.Sample;
import java.time.Clock;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Problem pages. A problem is hidden (404) until its contest starts, except from admins. */
@Service
public class ProblemService {

    private final ProblemRepository problems;
    private final TestCaseRepository tests;
    private final ContestService contests;
    private final JdbcClient jdbc;
    private final Clock clock;

    public ProblemService(
            ProblemRepository problems,
            TestCaseRepository tests,
            ContestService contests,
            JdbcClient jdbc,
            Clock clock) {
        this.problems = problems;
        this.tests = tests;
        this.contests = contests;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** A problem together with its contest, if the caller may see it. */
    public record Visible(Problem problem, Contest contest, ContestStatus status) {}

    public Visible requireVisible(long problemId) {
        Problem problem = problems.findById(problemId).orElseThrow(() -> ApiException.notFound("Problem"));
        Contest contest;
        try {
            contest = contests.requireVisible(problem.getContestId());
        } catch (ApiException e) {
            throw ApiException.notFound("Problem");
        }
        ContestStatus status = contest.status(clock.instant());
        if (status == ContestStatus.UPCOMING && !CurrentUser.isAdmin()) {
            throw ApiException.notFound("Problem");
        }
        return new Visible(problem, contest, status);
    }

    @Transactional(readOnly = true)
    public ProblemDetail detail(long problemId) {
        Visible v = requireVisible(problemId);
        Problem p = v.problem();
        List<Sample> samples = tests.findSamples(problemId).stream()
                .map(t -> new Sample(t.input(), t.expectedOutput()))
                .toList();
        Long userId = CurrentUser.idOrNull();
        boolean solved = userId != null
                && jdbc.sql("""
                                SELECT EXISTS (SELECT 1 FROM submissions
                                               WHERE problem_id = ? AND user_id = ? AND status = 'ACCEPTED')
                                """).params(problemId, userId).query(Boolean.class).single();
        return new ProblemDetail(
                p.getId(),
                p.getContestId(),
                v.contest().getTitle(),
                v.status(),
                p.label(),
                p.getTitle(),
                p.getPoints(),
                p.getDifficulty(),
                p.getStatement(),
                p.getInputSpec(),
                p.getOutputSpec(),
                p.getTimeLimitMs(),
                p.getMemoryLimitMb(),
                samples,
                solved);
    }
}
