package com.contester.problem;

import com.contester.common.error.ApiException;
import com.contester.contest.AdminContestService;
import com.contester.problem.ProblemDtos.AdminProblem;
import com.contester.problem.ProblemDtos.ProblemInput;
import com.contester.problem.ProblemDtos.TestCase;
import com.contester.problem.ProblemDtos.TestCaseInput;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Problem and test authoring for admins. */
@Service
public class AdminProblemService {

    private static final Logger log = LoggerFactory.getLogger(AdminProblemService.class);
    static final int MAX_TESTS = 100;

    private final ProblemRepository problems;
    private final TestCaseRepository tests;
    private final AdminContestService contests;

    public AdminProblemService(ProblemRepository problems, TestCaseRepository tests, AdminContestService contests) {
        this.problems = problems;
        this.tests = tests;
        this.contests = contests;
    }

    @Transactional(readOnly = true)
    public List<AdminProblem> listForContest(long contestId) {
        contests.require(contestId);
        return problems.findByContestIdOrderByPosition(contestId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminProblem get(long problemId) {
        return toDto(require(problemId));
    }

    @Transactional
    public AdminProblem create(long contestId, ProblemInput input) {
        contests.require(contestId);
        ensurePositionFree(contestId, input.position(), null);
        Problem problem = new Problem();
        problem.setContestId(contestId);
        apply(problem, input);
        problem = problems.saveAndFlush(problem);
        log.info("Problem {} created in contest {}", problem.getId(), contestId);
        return toDto(problem);
    }

    @Transactional
    public AdminProblem update(long problemId, ProblemInput input) {
        Problem problem = require(problemId);
        ensurePositionFree(problem.getContestId(), input.position(), problem.getId());
        apply(problem, input);
        return toDto(problems.saveAndFlush(problem));
    }

    @Transactional
    public void delete(long problemId) {
        problems.delete(require(problemId));
        log.info("Problem {} deleted", problemId);
    }

    @Transactional(readOnly = true)
    public List<TestCase> tests(long problemId) {
        require(problemId);
        return tests.findByProblem(problemId);
    }

    @Transactional
    public List<TestCase> replaceTests(long problemId, List<TestCaseInput> input) {
        require(problemId);
        if (input.isEmpty() || input.size() > MAX_TESTS) {
            throw ApiException.rule("A problem needs between 1 and " + MAX_TESTS + " tests");
        }
        List<TestCase> saved = tests.replaceAll(problemId, input);
        log.info("Problem {} tests replaced ({} tests)", problemId, saved.size());
        return saved;
    }

    public Problem require(long problemId) {
        return problems.findById(problemId).orElseThrow(() -> ApiException.notFound("Problem"));
    }

    private void ensurePositionFree(long contestId, int position, Long selfId) {
        boolean taken = problems.findByContestIdOrderByPosition(contestId).stream()
                .anyMatch(p -> p.getPosition() == position && !Objects.equals(p.getId(), selfId));
        if (taken) {
            throw ApiException.conflict("Position " + Problem.label(position) + " is already used in this contest");
        }
    }

    private static void apply(Problem problem, ProblemInput input) {
        problem.setTitle(input.title().trim());
        problem.setStatement(input.statement());
        problem.setInputSpec(input.inputSpec());
        problem.setOutputSpec(input.outputSpec());
        problem.setTimeLimitMs(input.timeLimitMs());
        problem.setMemoryLimitMb(input.memoryLimitMb());
        problem.setPoints(input.points());
        problem.setDifficulty(input.difficulty());
        problem.setPosition(input.position());
    }

    private AdminProblem toDto(Problem p) {
        TestCaseRepository.Counts counts = tests.counts(p.getId());
        return AdminProblem.of(p, counts.tests(), counts.samples());
    }
}
