package com.contester.submission;

import com.contester.auth.AppPrincipal;
import com.contester.auth.CurrentUser;
import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestService;
import com.contester.contest.ContestStatus;
import com.contester.judge.CodeRunner;
import com.contester.judge.JudgeUnavailableException;
import com.contester.judge.Language;
import com.contester.judge.RunOutcome;
import com.contester.problem.Problem;
import com.contester.problem.ProblemService;
import com.contester.submission.SubmissionDtos.RunRequest;
import com.contester.submission.SubmissionDtos.RunResult;
import com.contester.submission.SubmissionDtos.Submission;
import com.contester.submission.SubmissionDtos.SubmitRequest;
import com.contester.submission.SubmissionRepository.Existing;
import com.contester.submission.SubmissionRepository.NewSubmission;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Accepts submissions into the judge queue, runs code on custom input and shows results. */
@Service
public class SubmissionService {

    private static final Logger log = LoggerFactory.getLogger(SubmissionService.class);

    private final SubmissionRepository submissions;
    private final ProblemService problems;
    private final ContestService contests;
    private final CodeRunner runner;
    private final Clock clock;

    public SubmissionService(
            SubmissionRepository submissions,
            ProblemService problems,
            ContestService contests,
            CodeRunner runner,
            Clock clock) {
        this.submissions = submissions;
        this.problems = problems;
        this.contests = contests;
        this.runner = runner;
        this.clock = clock;
    }

    /** A submission plus whether it was created now ({@code false} for an idempotent replay). */
    public record Accepted(Submission submission, boolean created) {}

    @Transactional
    public Accepted submit(long problemId, SubmitRequest request) {
        AppPrincipal user = CurrentUser.required();
        Language language = Language.fromId(request.language());
        checkSourceSize(request.sourceCode());

        Optional<Existing> earlier = submissions.findByRequest(user.id(), request.clientRequestId());
        if (earlier.isPresent()) {
            return replay(earlier.get(), problemId, language, request.sourceCode());
        }

        ProblemService.Visible visible = problems.requireVisible(problemId);
        Instant now = clock.instant();
        boolean inContest = visible.status() == ContestStatus.ONGOING;
        if (inContest) {
            contests.ensureRegistered(visible.contest().getId(), user.id());
        }
        Optional<Long> id = submissions.insert(new NewSubmission(
                user.id(),
                problemId,
                visible.contest().getId(),
                request.clientRequestId(),
                language.id(),
                request.sourceCode(),
                inContest,
                now));
        if (id.isEmpty()) {
            // A concurrent request with the same clientRequestId won the insert.
            Existing raced = submissions
                    .findByRequest(user.id(), request.clientRequestId())
                    .orElseThrow();
            return replay(raced, problemId, language, request.sourceCode());
        }
        log.info("Submission {} queued (problem {}, {})", id.get(), problemId, language.id());
        return new Accepted(submissions.findView(id.get()).orElseThrow(), true);
    }

    private Accepted replay(Existing existing, long problemId, Language language, String sourceCode) {
        boolean same = existing.problemId() == problemId
                && existing.language().equals(language.id())
                && existing.sourceCode().equals(sourceCode);
        if (!same) {
            throw ApiException.conflict("clientRequestId was already used for a different submission");
        }
        return new Accepted(submissions.findView(existing.id()).orElseThrow(), false);
    }

    /** Runs the code once on the caller's input with the problem's limits. Nothing is stored. */
    public RunResult run(long problemId, RunRequest request) {
        CurrentUser.required();
        Language language = Language.fromId(request.language());
        checkSourceSize(request.sourceCode());
        Problem problem = problems.requireVisible(problemId).problem();
        try {
            RunOutcome outcome = runner.run(
                    language,
                    request.sourceCode(),
                    request.input(),
                    problem.getTimeLimitMs(),
                    problem.getMemoryLimitMb());
            return new RunResult(
                    outcome.status(),
                    outcome.stdout(),
                    outcome.stderr(),
                    outcome.compileOutput(),
                    outcome.exitCode(),
                    outcome.timeMs());
        } catch (JudgeUnavailableException e) {
            log.warn("Run failed, judge unavailable: {}", e.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The judge is unavailable. Try again shortly.");
        }
    }

    /** Owner or admin only; anyone else gets 404 so submission IDs reveal nothing. */
    @Transactional(readOnly = true)
    public Submission get(long id) {
        AppPrincipal user = CurrentUser.required();
        long owner = submissions.ownerOf(id).orElseThrow(() -> ApiException.notFound("Submission"));
        if (owner != user.id() && !user.isAdmin()) {
            throw ApiException.notFound("Submission");
        }
        Submission view = submissions.findView(id).orElseThrow(() -> ApiException.notFound("Submission"));
        return view.withDetails(submissions.sourceCode(id), submissions.results(id, view.problemId()));
    }

    @Transactional(readOnly = true)
    public PageResponse<Submission> listMine(Long problemId, Long contestId, PageQuery page) {
        long userId = CurrentUser.required().id();
        long total = submissions.countForUser(userId, problemId, contestId);
        var items = submissions.listForUser(userId, problemId, contestId, page.size(), page.offset());
        return PageResponse.of(items, page, total);
    }

    @Transactional
    public int rejudgeProblem(long problemId) {
        int queued = submissions.requeueProblem(problemId, clock.instant());
        log.info("Problem {} rejudge: {} submission(s) queued", problemId, queued);
        return queued;
    }

    private static void checkSourceSize(String sourceCode) {
        if (sourceCode.getBytes(StandardCharsets.UTF_8).length > SubmissionDtos.MAX_SOURCE) {
            throw ApiException.badRequest("Source code must be at most 64 KB");
        }
    }
}
