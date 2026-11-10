package com.contester.contest;

import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.ContestDetail;
import com.contester.contest.ContestDtos.ContestSummary;
import com.contester.contest.ContestDtos.Standings;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Contests")
@RestController
@RequestMapping("/api/v1/contests")
public class ContestController {

    private final ContestService contests;
    private final StandingsService standings;

    public ContestController(ContestService contests, StandingsService standings) {
        this.contests = contests;
        this.standings = standings;
    }

    @GetMapping
    public PageResponse<ContestSummary> list(
            @RequestParam(required = false) ContestStatus status,
            @RequestParam(required = false) @Size(max = 100) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return contests.list(status, q, new PageQuery(page, size));
    }

    @GetMapping("/{id}")
    public ContestDetail detail(@PathVariable long id) {
        return contests.detail(id);
    }

    @PutMapping("/{id}/registration")
    public ContestSummary register(@PathVariable long id) {
        return contests.register(id);
    }

    @DeleteMapping("/{id}/registration")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unregister(@PathVariable long id) {
        contests.unregister(id);
    }

    @GetMapping("/{id}/standings")
    public Standings standings(
            @PathVariable long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return standings.standings(id, new PageQuery(page, size));
    }
}
