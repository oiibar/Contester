package com.contester.judge;

import com.contester.config.AppProperties;
import com.contester.problem.Problem;
import com.contester.problem.ProblemDtos.TestCase;
import com.contester.problem.ProblemRepository;
import com.contester.problem.TestCaseRepository;
import com.contester.submission.SubmissionRepository;
import com.contester.submission.SubmissionRepository.Job;
import com.contester.submission.SubmissionRepository.ResultRow;
import com.contester.submission.SubmissionRepository.Verdict;
import com.contester.submission.SubmissionStatus;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Judges one claimed submission: runs it against every test in order, stops at the first failure
 * and stores the verdict. Program output is stored only for sample tests, so hidden test data
 * cannot be recovered from the results.
 */
@Service
public class JudgeService {

    private static final Logger log = LoggerFactory.getLogger(JudgeService.class);

    /** Stored program output per sample test is cut to this many characters. */
    static final int STORED_OUTPUT_CHARS = 4 * 1024;

    private final CodeRunner runner;
    private final ProblemRepository problems;
    private final TestCaseRepository tests;
    private final SubmissionRepository submissions;
    private final Clock clock;
    private final MeterRegistry meters;
    private final Timer judgeTimer;
    private final int parallelTests;

    public JudgeService(
            CodeRunner runner,
            ProblemRepository problems,
            TestCaseRepository tests,
            SubmissionRepository submissions,
            Clock clock,
            MeterRegistry meters,
            AppProperties properties) {
        this.runner = runner;
        this.problems = problems;
        this.tests = tests;
        this.submissions = submissions;
        this.clock = clock;
        this.meters = meters;
        this.parallelTests = properties.judge().parallelTests();
        this.judgeTimer = Timer.builder("contester.judge.duration")
                .description("Time to judge one submission against all its tests")
                .publishPercentileHistogram()
                .register(meters);
    }

    /**
     * Judges the job and stores the verdict.
     *
     * @throws JudgeUnavailableException if the sandbox fails; the caller releases the job
     */
    public SubmissionStatus judge(Job job) {
        Timer.Sample sample = Timer.start(meters);
        Optional<Problem> problem = problems.findById(job.problemId());
        if (problem.isEmpty()) {
            return SubmissionStatus.INTERNAL_ERROR; // deleted meanwhile; the cascade removes the row too
        }
        Verdict verdict = evaluate(job, problem.get(), tests.findByProblem(job.problemId()));
        boolean stored = submissions.complete(job.id(), verdict, clock.instant());
        sample.stop(judgeTimer);
        if (stored) {
            Counter.builder("contester.judge.verdicts")
                    .description("Judged submissions by verdict")
                    .tag("verdict", verdict.status().name())
                    .tag("language", job.language())
                    .register(meters)
                    .increment();
            log.info(
                    "Submission {} judged: {} ({}/{} tests)",
                    job.id(),
                    verdict.status(),
                    verdict.passedCount(),
                    verdict.totalCount());
        }
        return verdict.status();
    }

    Verdict evaluate(Job job, Problem problem, List<TestCase> testCases) {
        Language language = Language.fromId(job.language());
        List<ResultRow> results = new ArrayList<>();
        int passed = 0;
        Integer maxTime = null;
        if (testCases.isEmpty()) {
            log.warn("Problem {} has no tests; submission {} cannot be judged", problem.getId(), job.id());
            return new Verdict(SubmissionStatus.INTERNAL_ERROR, 0, 0, null, null, null, results);
        }
        // Piston compiles on every execution, so tests run in parallel batches; the verdict is still
        // decided by the first failing test in order, and later batches are not started after it.
        for (int from = 0; from < testCases.size(); from += parallelTests) {
            List<TestCase> batch = testCases.subList(from, Math.min(from + parallelTests, testCases.size()));
            List<RunOutcome> outcomes = runBatch(language, job.sourceCode(), problem, batch);
            for (int i = 0; i < batch.size(); i++) {
                TestCase test = batch.get(i);
                RunOutcome outcome = outcomes.get(i);
                if (outcome.status() == RunStatus.COMPILATION_ERROR) {
                    return new Verdict(
                            SubmissionStatus.COMPILATION_ERROR,
                            0,
                            testCases.size(),
                            null,
                            null,
                            outcome.compileOutput(),
                            List.of());
                }
                if (outcome.timeMs() != null) {
                    maxTime = maxTime == null ? outcome.timeMs() : Math.max(maxTime, outcome.timeMs());
                }
                SubmissionStatus testVerdict = switch (outcome.status()) {
                    case OK ->
                        OutputComparator.matches(test.expectedOutput(), outcome.stdout())
                                ? SubmissionStatus.ACCEPTED
                                : SubmissionStatus.WRONG_ANSWER;
                    case TIME_LIMIT_EXCEEDED -> SubmissionStatus.TIME_LIMIT_EXCEEDED;
                    case MEMORY_LIMIT_EXCEEDED -> SubmissionStatus.MEMORY_LIMIT_EXCEEDED;
                    case RUNTIME_ERROR -> SubmissionStatus.RUNTIME_ERROR;
                    case COMPILATION_ERROR -> throw new IllegalStateException("handled above");
                };
                String output = test.sample() ? clip(outcome.stdout()) : null;
                results.add(new ResultRow(test.position(), testVerdict, outcome.timeMs(), output));
                if (testVerdict != SubmissionStatus.ACCEPTED) {
                    return new Verdict(testVerdict, passed, testCases.size(), test.position(), maxTime, null, results);
                }
                passed++;
            }
        }
        return new Verdict(SubmissionStatus.ACCEPTED, passed, testCases.size(), null, maxTime, null, results);
    }

    private List<RunOutcome> runBatch(Language language, String source, Problem problem, List<TestCase> batch) {
        if (batch.size() == 1) {
            TestCase test = batch.getFirst();
            return List.of(
                    runner.run(language, source, test.input(), problem.getTimeLimitMs(), problem.getMemoryLimitMb()));
        }
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<RunOutcome>> futures = batch.stream()
                    .map(test -> executor.submit(() -> runner.run(
                            language, source, test.input(), problem.getTimeLimitMs(), problem.getMemoryLimitMb())))
                    .toList();
            List<RunOutcome> outcomes = new ArrayList<>(futures.size());
            for (Future<RunOutcome> future : futures) {
                outcomes.add(future.get());
            }
            return outcomes;
        } catch (ExecutionException e) {
            if (e.getCause() instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new JudgeUnavailableException("Test run failed", e.getCause());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new JudgeUnavailableException("Interrupted while judging", e);
        }
    }

    private static String clip(String text) {
        return text.length() <= STORED_OUTPUT_CHARS ? text : text.substring(0, STORED_OUTPUT_CHARS);
    }
}
