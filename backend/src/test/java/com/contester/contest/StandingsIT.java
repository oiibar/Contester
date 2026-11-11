package com.contester.contest;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.contester.support.IntegrationTest;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class StandingsIT extends IntegrationTest {

    @Test
    void icpcScoringWithPenaltyAndSharedRanks() throws Exception {
        Session admin = adminSession();
        Instant start = clock.instant();
        long contest = createContest(admin, start, Duration.ofHours(2), true);
        long a = createSumProblem(admin, contest, 1, 100);
        long b = createSumProblem(admin, contest, 2, 200);
        Session ann = userSession("ann");
        Session ben = userSession("ben");
        Session cid = userSession("cid");
        Session dee = userSession("dee");
        putAs(dee, "/api/v1/contests/" + contest + "/registration", null).andExpect(status().isOk());

        // ann: A at 10 min; B wrong at 20, compile error at 25 (free), accepted at 30.
        clock.set(start.plus(Duration.ofMinutes(10)));
        submit(ann, a, "sum");
        clock.set(start.plus(Duration.ofMinutes(20)));
        submit(ann, b, "zero");
        clock.set(start.plus(Duration.ofMinutes(25)));
        submit(ann, b, "ce");
        clock.set(start.plus(Duration.ofMinutes(30)));
        submit(ann, b, "sum");
        // ben and cid: B at 50 min each, an exact tie for second place.
        clock.set(start.plus(Duration.ofMinutes(50)));
        submit(ben, b, "sum");
        submit(cid, b, "sum");
        judgeAll();

        // After the contest: does not count.
        clock.set(start.plus(Duration.ofHours(3)));
        submit(ben, a, "sum");
        judgeAll();

        getAs(null, "/api/v1/contests/" + contest + "/standings")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.problems.length()").value(2))
                .andExpect(jsonPath("$.rows.totalItems").value(4))
                .andExpect(jsonPath("$.rows.items[0].username").value("ann"))
                .andExpect(jsonPath("$.rows.items[0].points").value(300))
                // 10 + (30 + 10 for one wrong attempt); the compile error is free.
                .andExpect(jsonPath("$.rows.items[0].penaltyMinutes").value(50))
                .andExpect(jsonPath("$.rows.items[0].problems[1].attempts").value(2))
                .andExpect(
                        jsonPath("$.rows.items[0].problems[1].solvedAtMinute").value(30))
                .andExpect(jsonPath("$.rows.items[1].rank").value(2))
                .andExpect(jsonPath("$.rows.items[1].username").value("ben"))
                .andExpect(jsonPath("$.rows.items[1].points").value(200))
                .andExpect(jsonPath("$.rows.items[1].problems[0].solved").value(false))
                .andExpect(jsonPath("$.rows.items[2].rank").value(2))
                .andExpect(jsonPath("$.rows.items[2].username").value("cid"))
                .andExpect(jsonPath("$.rows.items[3].username").value("dee"))
                .andExpect(jsonPath("$.rows.items[3].points").value(0))
                .andExpect(jsonPath("$.rows.items[3].rank").value(4));

        // Ranks and totals are global, not per page; a page past the end still reports the total.
        getAs(null, "/api/v1/contests/" + contest + "/standings?page=1&size=3")
                .andExpect(jsonPath("$.rows.totalItems").value(4))
                .andExpect(jsonPath("$.rows.items.length()").value(1))
                .andExpect(jsonPath("$.rows.items[0].username").value("dee"))
                .andExpect(jsonPath("$.rows.items[0].rank").value(4));
        getAs(null, "/api/v1/contests/" + contest + "/standings?page=5&size=3")
                .andExpect(jsonPath("$.rows.totalItems").value(4))
                .andExpect(jsonPath("$.rows.items.length()").value(0));

        // The global leaderboard counts every distinct solved problem, including practice.
        getAs(null, "/api/v1/leaderboard")
                .andExpect(jsonPath("$.items[0].username").value("ann"))
                .andExpect(jsonPath("$.items[1].username").value("ben"))
                .andExpect(jsonPath("$.items[1].points").value(300))
                .andExpect(jsonPath("$.totalItems").value(3));
    }

    @Test
    void standingsAreUnavailableBeforeTheStart() throws Exception {
        Session admin = adminSession();
        long contest = createContest(admin, clock.instant().plus(Duration.ofDays(1)), Duration.ofHours(2), true);
        getAs(null, "/api/v1/contests/" + contest + "/standings").andExpect(status().isUnprocessableContent());
    }

    @Test
    void registrationRules() throws Exception {
        Session admin = adminSession();
        long contest = createContest(admin, clock.instant().plus(Duration.ofHours(1)), Duration.ofHours(2), true);
        Session user = userSession("eve");

        putAs(user, "/api/v1/contests/" + contest + "/registration", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registered").value(true))
                .andExpect(jsonPath("$.participantCount").value(1));
        putAs(user, "/api/v1/contests/" + contest + "/registration", null)
                .andExpect(jsonPath("$.participantCount").value(1));
        deleteAs(user, "/api/v1/contests/" + contest + "/registration", null).andExpect(status().isNoContent());

        putAs(user, "/api/v1/contests/" + contest + "/registration", null);
        clock.advance(Duration.ofHours(1));
        deleteAs(user, "/api/v1/contests/" + contest + "/registration", null)
                .andExpect(status().isUnprocessableContent());
        clock.advance(Duration.ofHours(2));
        putAs(user, "/api/v1/contests/" + contest + "/registration", null).andExpect(status().isUnprocessableContent());
    }

    @Test
    void listFiltersByStatusAndSearch() throws Exception {
        Session admin = adminSession();
        createContest(admin, clock.instant().minus(Duration.ofDays(2)), Duration.ofHours(2), true);
        createContest(admin, clock.instant().minus(Duration.ofHours(1)), Duration.ofHours(2), true);
        createContest(admin, clock.instant().plus(Duration.ofDays(1)), Duration.ofHours(2), true);

        getAs(null, "/api/v1/contests?status=ENDED")
                .andExpect(jsonPath("$.totalItems").value(1));
        getAs(null, "/api/v1/contests?status=ONGOING")
                .andExpect(jsonPath("$.totalItems").value(1));
        getAs(null, "/api/v1/contests?status=UPCOMING")
                .andExpect(jsonPath("$.totalItems").value(1));
        getAs(null, "/api/v1/contests?q=test")
                .andExpect(jsonPath("$.totalItems").value(3));
        getAs(null, "/api/v1/contests?q=100%25")
                .andExpect(jsonPath("$.totalItems").value(0));
        getAs(null, "/api/v1/contests?size=500").andExpect(status().isBadRequest());
    }
}
