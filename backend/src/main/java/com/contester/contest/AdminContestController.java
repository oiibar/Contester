package com.contester.contest;

import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.AdminContest;
import com.contester.contest.ContestDtos.ContestInput;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin: contests")
@RestController
@RequestMapping("/api/v1/admin/contests")
public class AdminContestController {

    private final AdminContestService contests;

    public AdminContestController(AdminContestService contests) {
        this.contests = contests;
    }

    @GetMapping
    public PageResponse<AdminContest> list(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return contests.list(new PageQuery(page, size));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AdminContest create(@Valid @RequestBody ContestInput input) {
        return contests.create(input);
    }

    @GetMapping("/{id}")
    public AdminContest get(@PathVariable long id) {
        return contests.get(id);
    }

    @PutMapping("/{id}")
    public AdminContest update(@PathVariable long id, @Valid @RequestBody ContestInput input) {
        return contests.update(id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        contests.delete(id);
    }
}
