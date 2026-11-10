package com.contester.judge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.contester.support.IntegrationTest;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** The server-side judging pipeline: queue, verdicts, idempotency, retries and data hiding. */
class JudgingIT extends IntegrationTest {

    private Session admin;
    private Session user;
    private long contest;
    private long problem;

    @BeforeEach
    void contest() throws Exception {
        admin = adminSession();
        contest = createContest(admin, clock.instant().minus(Duration.ofHours(1)), Duration.ofHours(3), true);
        problem = createSumProblem(admin, contest, 1, 100);
        user = userSession("olga");
    }

    private JsonNode judged(String source) throws Exception {
        long id = read(submit(user, problem, source).andExpect(status().isAccepted()))
                .get("id")
                .asLong();
        judgeAll();
        return read(getAs(user, "/api/v1/submissions/" + id).andExpect(status().isOk()));
    }

    @Test
    void correctSolutionIsAccepted() throws Exception {
        JsonNode s = judged("sum");
        assertThat(s.get("status").asString()).isEqualTo("ACCEPTED");
        assertThat(s.get("passedCount").asInt()).isEqualTo(3);
        assertThat(s.get("totalCount").asInt()).isEqualTo(3);
        assertThat(s.get("inContest").asBoolean()).isTrue();
        assertThat(s.get("judgedAt").isNull()).isFalse();
        assertThat(s.get("results")).hasSize(3);
    }

    @Test
    void wrongAnswerStopsAtTheFirstFailingTest() throws Exception {
        int before = runner.calls.get();
        JsonNode s = judged("zero");
        // Test 1 (sample, "1 2") fails, so tests 2 and 3 never run.
        assertThat(s.get("status").asString()).isEqualTo("WRONG_ANSWER");
        assertThat(s.get("failedTest").asInt()).isEqualTo(1);
        assertThat(s.get("passedCount").asInt()).isZero();
        assertThat(runner.calls.get() - before).isEqualTo(1);
    }

    @Test
    void hiddenTestDataIsNeverReturned() throws Exception {
        JsonNode s = judged("echo");
        // Echo fails test 1 (a sample) with its own input as output; the sample data is shown.
        JsonNode first = s.get("results").get(0);
        assertThat(first.get("sample").asBoolean()).isTrue();
        assertThat(first.get("input").asString()).isEqualTo("1 2\n");
        assertThat(first.get("actualOutput").asString()).isEqualTo("1 2\n");

        JsonNode accepted = judged("sum");
        for (JsonNode result : accepted.get("results")) {
            if (!result.get("sample").asBoolean()) {
                assertThat(result.has("input")).isFalse();
                assertThat(result.has("expectedOutput")).isFalse();
                assertThat(result.has("actualOutput")).isFalse();
            }
        }
        getAs(user, "/api/v1/problems/" + problem)
                .andExpect(jsonPath("$.samples.length()").value(1))
                .andExpect(jsonPath("$.solved").value(true));
    }

    @Test
    void compilationErrorAndOtherVerdicts() throws Exception {
        JsonNode ce = judged("ce");
        assertThat(ce.get("status").asString()).isEqualTo("COMPILATION_ERROR");
        assertThat(ce.get("compileOutput").asString()).contains("error");
        assertThat(judged("tle").get("status").asString()).isEqualTo("TIME_LIMIT_EXCEEDED");
        assertThat(judged("crash").get("status").asString()).isEqualTo("RUNTIME_ERROR");
    }

    @Test
    void clientRequestIdMakesSubmitIdempotent() throws Exception {
        UUID requestId = UUID.randomUUID();
        var body = Map.of("language", "python", "sourceCode", "sum", "clientRequestId", requestId);
        long first = read(postAs(user, "/api/v1/problems/" + problem + "/submissions", body)
                        .andExpect(status().isAccepted()))
                .get("id")
                .asLong();
        postAs(user, "/api/v1/problems/" + problem + "/submissions", body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(first));
        postAs(
                        user,
                        "/api/v1/problems/" + problem + "/submissions",
                        Map.of("language", "python", "sourceCode", "zero", "clientRequestId", requestId))
                .andExpect(status().isConflict());
        assertThat(jdbc.sql("SELECT count(*) FROM submissions")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
    }

    @Test
    void submitValidatesLanguageAndSize() throws Exception {
        postAs(
                        user,
                        "/api/v1/problems/" + problem + "/submissions",
                        Map.of("language", "cobol", "sourceCode", "x", "clientRequestId", UUID.randomUUID()))
                .andExpect(status().isBadRequest());
        postAs(
                        user,
                        "/api/v1/problems/" + problem + "/submissions",
                        Map.of(
                                "language",
                                "python",
                                "sourceCode",
                                "x".repeat(70_000),
                                "clientRequestId",
                                UUID.randomUUID()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void outageIsRetriedWithBackoffThenMarkedInternalError() throws Exception {
        long id = read(submit(user, problem, "down")).get("id").asLong();
        judgeAll();
        // First failure: back in the queue but not claimable for 30 seconds.
        assertThat(statusOf(id)).isEqualTo("QUEUED");
        judgeAll();
        assertThat(statusOf(id)).isEqualTo("QUEUED");

        clock.advance(Duration.ofSeconds(31));
        judgeAll();
        assertThat(statusOf(id)).isEqualTo("QUEUED");
        clock.advance(Duration.ofSeconds(61));
        judgeAll();
        assertThat(statusOf(id)).isEqualTo("INTERNAL_ERROR");
    }

    @Test
    void rejudgeRequeuesFinishedSubmissions() throws Exception {
        judged("zero");
        postAs(admin, "/api/v1/admin/problems/" + problem + "/rejudge", null)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.queued").value(1));
        assertThat(jdbc.sql("SELECT status FROM submissions")
                        .query(String.class)
                        .single())
                .isEqualTo("QUEUED");
    }

    @Test
    void submittingAfterTheContestIsPracticeAndDoesNotRegister() throws Exception {
        clock.advance(Duration.ofHours(3));
        JsonNode s = judged("sum");
        assertThat(s.get("inContest").asBoolean()).isFalse();
        getAs(user, "/api/v1/contests/" + contest)
                .andExpect(jsonPath("$.registered").value(false));
    }

    @Test
    void submittingDuringTheContestRegisters() throws Exception {
        judged("sum");
        getAs(user, "/api/v1/contests/" + contest)
                .andExpect(jsonPath("$.registered").value(true))
                .andExpect(jsonPath("$.problems[0].solved").value(true));
    }

    @Test
    void runReturnsOutputWithoutStoringAnything() throws Exception {
        postAs(
                        user,
                        "/api/v1/problems/" + problem + "/run",
                        Map.of("language", "python", "sourceCode", "sum", "input", "4 5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.stdout").value("9\n"));
        postAs(
                        user,
                        "/api/v1/problems/" + problem + "/run",
                        Map.of("language", "python", "sourceCode", "down", "input", ""))
                .andExpect(status().isServiceUnavailable());
        assertThat(jdbc.sql("SELECT count(*) FROM submissions")
                        .query(Long.class)
                        .single())
                .isZero();
    }

    @Test
    void mySubmissionsAreListedNewestFirst() throws Exception {
        judged("zero");
        clock.advance(Duration.ofMinutes(1));
        judged("sum");
        getAs(user, "/api/v1/submissions?problemId=" + problem)
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.items[0].status").value("ACCEPTED"))
                .andExpect(jsonPath("$.items[0].sourceCode").doesNotExist());
    }

    private String statusOf(long id) {
        return jdbc.sql("SELECT status FROM submissions WHERE id = ?")
                .param(id)
                .query(String.class)
                .single();
    }
}
