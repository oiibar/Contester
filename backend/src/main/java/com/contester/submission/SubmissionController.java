package com.contester.submission;

import com.contester.auth.CurrentUser;
import com.contester.common.ratelimit.RateLimiter;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.config.AppProperties;
import com.contester.problem.ProblemDtos.ProblemDetail;
import com.contester.problem.ProblemService;
import com.contester.submission.SubmissionDtos.RunRequest;
import com.contester.submission.SubmissionDtos.RunResult;
import com.contester.submission.SubmissionDtos.Submission;
import com.contester.submission.SubmissionDtos.SubmitRequest;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Problems and submissions")
@RestController
@RequestMapping("/api/v1")
public class SubmissionController {

    private final ProblemService problems;
    private final SubmissionService submissions;
    private final RateLimiter rateLimiter;
    private final AppProperties.RateLimits limits;

    public SubmissionController(
            ProblemService problems, SubmissionService submissions, RateLimiter rateLimiter, AppProperties properties) {
        this.problems = problems;
        this.submissions = submissions;
        this.rateLimiter = rateLimiter;
        this.limits = properties.rateLimits();
    }

    @GetMapping("/problems/{id}")
    public ProblemDetail problem(@PathVariable long id) {
        return problems.detail(id);
    }

    @PostMapping("/problems/{id}/run")
    public RunResult run(@PathVariable long id, @Valid @RequestBody RunRequest body) {
        rateLimiter.consume(
                "run", Long.toString(CurrentUser.required().id()), limits.runPerMinute(), Duration.ofMinutes(1));
        return submissions.run(id, body);
    }

    @PostMapping("/problems/{id}/submissions")
    public ResponseEntity<Submission> submit(@PathVariable long id, @Valid @RequestBody SubmitRequest body) {
        rateLimiter.consume(
                "submit", Long.toString(CurrentUser.required().id()), limits.submitPerMinute(), Duration.ofMinutes(1));
        SubmissionService.Accepted accepted = submissions.submit(id, body);
        return ResponseEntity.status(accepted.created() ? HttpStatus.ACCEPTED : HttpStatus.OK)
                .body(accepted.submission());
    }

    @GetMapping("/submissions/{id}")
    public Submission get(@PathVariable long id) {
        return submissions.get(id);
    }

    @GetMapping("/submissions")
    public PageResponse<Submission> mine(
            @RequestParam(required = false) Long problemId,
            @RequestParam(required = false) Long contestId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return submissions.listMine(problemId, contestId, new PageQuery(page, size));
    }
}
