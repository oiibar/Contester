package com.contester.contest;

import com.contester.auth.CurrentUser;
import com.contester.common.error.ApiException;
import com.contester.common.web.PageQuery;
import com.contester.common.web.PageResponse;
import com.contester.contest.ContestDtos.AdminContest;
import com.contester.contest.ContestDtos.ContestInput;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Contest authoring. Every method is reachable only under {@code /api/v1/admin/**} (ADMIN role). */
@Service
public class AdminContestService {

    private static final Logger log = LoggerFactory.getLogger(AdminContestService.class);
    static final Duration MAX_DURATION = Duration.ofDays(30);

    private final ContestRepository contests;
    private final JdbcClient jdbc;
    private final Clock clock;

    public AdminContestService(ContestRepository contests, JdbcClient jdbc, Clock clock) {
        this.contests = contests;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminContest> list(PageQuery page) {
        var result = contests.findAll(
                PageRequest.of(page.page(), page.size(), Sort.by(Sort.Order.desc("startsAt"), Sort.Order.desc("id"))));
        List<AdminContest> items = result.getContent().stream().map(this::toDto).toList();
        return PageResponse.of(items, page, result.getTotalElements());
    }

    @Transactional(readOnly = true)
    public AdminContest get(long id) {
        return toDto(require(id));
    }

    @Transactional
    public AdminContest create(ContestInput input) {
        validateWindow(input);
        Contest contest = new Contest();
        apply(contest, input);
        contest.setCreatedBy(CurrentUser.required().id());
        contest = contests.saveAndFlush(contest);
        log.info("Contest {} created by user {}", contest.getId(), contest.getCreatedBy());
        return toDto(contest);
    }

    @Transactional
    public AdminContest update(long id, ContestInput input) {
        validateWindow(input);
        Contest contest = require(id);
        apply(contest, input);
        return toDto(contests.saveAndFlush(contest));
    }

    @Transactional
    public void delete(long id) {
        contests.delete(require(id));
        log.info("Contest {} deleted by user {}", id, CurrentUser.required().id());
    }

    public Contest require(long id) {
        return contests.findById(id).orElseThrow(() -> ApiException.notFound("Contest"));
    }

    private static void validateWindow(ContestInput input) {
        if (!input.endsAt().isAfter(input.startsAt())) {
            throw ApiException.rule("The contest must end after it starts");
        }
        if (Duration.between(input.startsAt(), input.endsAt()).compareTo(MAX_DURATION) > 0) {
            throw ApiException.rule("A contest can last at most 30 days");
        }
    }

    private static void apply(Contest contest, ContestInput input) {
        contest.setTitle(input.title().trim());
        contest.setDescription(input.description());
        contest.setStartsAt(input.startsAt());
        contest.setEndsAt(input.endsAt());
        contest.setPublished(input.published());
    }

    private AdminContest toDto(Contest c) {
        Instant now = clock.instant();
        int[] counts = jdbc.sql("""
                        SELECT (SELECT count(*) FROM problems WHERE contest_id = :id),
                               (SELECT count(*) FROM contest_registrations WHERE contest_id = :id)
                        """)
                .param("id", c.getId())
                .query((rs, i) -> new int[] {rs.getInt(1), rs.getInt(2)})
                .single();
        return new AdminContest(
                c.getId(),
                c.getTitle(),
                c.getDescription(),
                c.getStartsAt(),
                c.getEndsAt(),
                c.isPublished(),
                c.status(now),
                counts[0],
                counts[1],
                c.getCreatedAt(),
                c.getUpdatedAt());
    }
}
