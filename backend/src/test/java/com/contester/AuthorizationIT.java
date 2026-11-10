package com.contester;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.contester.support.IntegrationTest;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** The access rules that the original code was missing. */
class AuthorizationIT extends IntegrationTest {

    @Test
    void adminApiNeedsTheAdminRole() throws Exception {
        getAs(null, "/api/v1/admin/contests").andExpect(status().isUnauthorized());
        Session user = userSession("mallory");
        getAs(user, "/api/v1/admin/contests").andExpect(status().isForbidden());
        postAs(user, "/api/v1/admin/contests", Map.of("title", "x")).andExpect(status().isForbidden());
        getAs(adminSession(), "/api/v1/admin/contests").andExpect(status().isOk());
    }

    @Test
    void unpublishedContestsAreInvisibleToUsers() throws Exception {
        Session admin = adminSession();
        long draft = createContest(admin, clock.instant().minus(Duration.ofHours(1)), Duration.ofHours(3), false);
        long problem = createSumProblem(admin, draft, 1, 100);
        Session user = userSession("ivan");

        getAs(user, "/api/v1/contests/" + draft).andExpect(status().isNotFound());
        getAs(user, "/api/v1/problems/" + problem).andExpect(status().isNotFound());
        getAs(user, "/api/v1/contests").andExpect(jsonPath("$.totalItems").value(0));
        getAs(admin, "/api/v1/contests/" + draft).andExpect(status().isOk());
    }

    @Test
    void problemsAreHiddenUntilTheContestStarts() throws Exception {
        Session admin = adminSession();
        long contest = createContest(admin, clock.instant().plus(Duration.ofHours(1)), Duration.ofHours(2), true);
        long problem = createSumProblem(admin, contest, 1, 100);

        getAs(null, "/api/v1/problems/" + problem).andExpect(status().isNotFound());
        getAs(null, "/api/v1/contests/" + contest)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.problems.length()").value(0))
                .andExpect(jsonPath("$.problemCount").value(1));

        clock.advance(Duration.ofHours(1));
        getAs(null, "/api/v1/problems/" + problem)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.samples.length()").value(1));
    }

    @Test
    void submissionsAreVisibleOnlyToOwnerAndAdmin() throws Exception {
        Session admin = adminSession();
        long contest = createContest(admin, clock.instant().minus(Duration.ofHours(1)), Duration.ofHours(3), true);
        long problem = createSumProblem(admin, contest, 1, 100);
        Session owner = userSession("judy");
        Session other = userSession("ken");

        long id = read(submit(owner, problem, "sum")).get("id").asLong();
        getAs(owner, "/api/v1/submissions/" + id).andExpect(status().isOk());
        getAs(admin, "/api/v1/submissions/" + id).andExpect(status().isOk());
        getAs(other, "/api/v1/submissions/" + id).andExpect(status().isNotFound());
        getAs(null, "/api/v1/submissions/" + id).andExpect(status().isUnauthorized());
    }

    @Test
    void publicProfileDoesNotExposeEmailOrPassword() throws Exception {
        createUser("lena", com.contester.user.Role.USER);
        getAs(null, "/api/v1/users/lena")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("lena"))
                .andExpect(jsonPath("$.email").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void commentsNeedVerifiedEmailAndOnlyAuthorOrAdminDeletes() throws Exception {
        Session admin = adminSession();
        long contest = createContest(admin, clock.instant().minus(Duration.ofHours(1)), Duration.ofHours(3), true);
        long problem = createSumProblem(admin, contest, 1, 100);
        Session author = userSession("mia");
        Session other = userSession("ned");

        long comment = read(postAs(author, "/api/v1/problems/" + problem + "/comments", Map.of("body", "Hint?"))
                        .andExpect(status().isCreated()))
                .get("id")
                .asLong();
        long reply = read(postAs(
                                other,
                                "/api/v1/problems/" + problem + "/comments",
                                Map.of("body", "Think sums", "parentId", comment))
                        .andExpect(status().isCreated()))
                .get("id")
                .asLong();
        postAs(other, "/api/v1/problems/" + problem + "/comments", Map.of("body", "deeper", "parentId", reply))
                .andExpect(status().isUnprocessableContent());

        getAs(author, "/api/v1/problems/" + problem + "/comments")
                .andExpect(jsonPath("$.items[0].canDelete").value(true))
                .andExpect(jsonPath("$.items[0].replies[0].canDelete").value(false));

        deleteAs(other, "/api/v1/comments/" + comment, null).andExpect(status().isForbidden());
        deleteAs(admin, "/api/v1/comments/" + comment, null).andExpect(status().isNoContent());
        getAs(null, "/api/v1/problems/" + problem + "/comments")
                .andExpect(jsonPath("$.totalItems").value(0));

        jdbc.sql("UPDATE users SET email_verified_at = NULL WHERE id = ?")
                .param(author.userId())
                .update();
        postAs(author, "/api/v1/problems/" + problem + "/comments", Map.of("body", "again"))
                .andExpect(status().isForbidden());
    }
}
