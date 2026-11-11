package com.contester.problem;

import com.contester.problem.ProblemDtos.AdminProblem;
import com.contester.problem.ProblemDtos.ProblemInput;
import com.contester.problem.ProblemDtos.TestCase;
import com.contester.problem.ProblemDtos.TestCaseInput;
import com.contester.submission.SubmissionService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin: problems")
@RestController
@RequestMapping("/api/v1/admin")
public class AdminProblemController {

    private final AdminProblemService problems;
    private final SubmissionService submissions;

    public AdminProblemController(AdminProblemService problems, SubmissionService submissions) {
        this.problems = problems;
        this.submissions = submissions;
    }

    @GetMapping("/contests/{contestId}/problems")
    public List<AdminProblem> list(@PathVariable long contestId) {
        return problems.listForContest(contestId);
    }

    @PostMapping("/contests/{contestId}/problems")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminProblem create(@PathVariable long contestId, @Valid @RequestBody ProblemInput input) {
        return problems.create(contestId, input);
    }

    @GetMapping("/problems/{id}")
    public AdminProblem get(@PathVariable long id) {
        return problems.get(id);
    }

    @PutMapping("/problems/{id}")
    public AdminProblem update(@PathVariable long id, @Valid @RequestBody ProblemInput input) {
        return problems.update(id, input);
    }

    @DeleteMapping("/problems/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        problems.delete(id);
    }

    @GetMapping("/problems/{id}/tests")
    public List<TestCase> tests(@PathVariable long id) {
        return problems.tests(id);
    }

    @PutMapping("/problems/{id}/tests")
    public List<TestCase> replaceTests(@PathVariable long id, @RequestBody List<@Valid TestCaseInput> tests) {
        return problems.replaceTests(id, tests);
    }

    @PostMapping("/problems/{id}/rejudge")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, Integer> rejudge(@PathVariable long id) {
        problems.require(id);
        return Map.of("queued", submissions.rejudgeProblem(id));
    }
}
