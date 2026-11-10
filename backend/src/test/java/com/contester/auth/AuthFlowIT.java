package com.contester.auth;

import static com.contester.support.IntegrationTest.csrf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.contester.support.IntegrationTest;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

class AuthFlowIT extends IntegrationTest {

    private MvcResult register(String email, String username) throws Exception {
        return mvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(
                                Map.of("email", email, "username", username, "password", PASSWORD))))
                .andReturn();
    }

    @Test
    void registerLogsInAndSendsVerificationMail() throws Exception {
        MvcResult result = register("New.User@Example.com", "new_user");
        assertThat(result.getResponse().getStatus()).isEqualTo(201);
        Session session = session(result);

        getAs(session, "/api/v1/auth/me")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("new.user@example.com"))
                .andExpect(jsonPath("$.emailVerified").value(false))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        String token = mail.lastToken("new.user@example.com");
        postAs(null, "/api/v1/auth/verify-email", Map.of("token", token)).andExpect(status().isNoContent());
        getAs(session, "/api/v1/auth/me").andExpect(jsonPath("$.emailVerified").value(true));
        // Tokens are single-use.
        postAs(null, "/api/v1/auth/verify-email", Map.of("token", token)).andExpect(status().isBadRequest());
    }

    @Test
    void sessionCookieIsHttpOnly() throws Exception {
        MvcResult result = register("a@example.com", "alpha");
        assertThat(result.getResponse().getCookie("CONTESTER_SESSION").isHttpOnly())
                .isTrue();
        assertThat(result.getResponse().getHeader("Set-Cookie")).contains("SameSite=Lax");
    }

    @Test
    void duplicateEmailOrUsernameIsRejected() throws Exception {
        register("a@example.com", "alpha");
        assertThat(register("A@example.com", "beta").getResponse().getStatus()).isEqualTo(409);
        assertThat(register("b@example.com", "ALPHA").getResponse().getStatus()).isEqualTo(409);
    }

    @Test
    void weakPasswordAndBadUsernameAreFieldErrors() throws Exception {
        mvc.perform(post("/api/v1/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"x@example.com\",\"username\":\"a b\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.length()").value(2))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void wrongPasswordAndUnknownEmailGiveTheSameAnswer() throws Exception {
        createUser("carol", com.contester.user.Role.USER);
        postAs(null, "/api/v1/auth/login", Map.of("email", "carol@example.com", "password", "Wrong-pass-1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Email or password is incorrect"));
        postAs(null, "/api/v1/auth/login", Map.of("email", "nobody@example.com", "password", "Wrong-pass-1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Email or password is incorrect"));
    }

    @Test
    void loginIsRateLimited() throws Exception {
        for (int i = 0; i < 10; i++) {
            postAs(null, "/api/v1/auth/login", Map.of("email", "x@example.com", "password", "Wrong-pass-1"))
                    .andExpect(status().isUnauthorized());
        }
        postAs(null, "/api/v1/auth/login", Map.of("email", "x@example.com", "password", "Wrong-pass-1"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    void stateChangingRequestsNeedCsrfToken() throws Exception {
        mvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"a@example.com\",\"password\":\"x\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Missing or invalid CSRF token. Reload the page and try again."));
    }

    @Test
    void csrfEndpointSetsTheCookie() throws Exception {
        mvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isNoContent())
                .andExpect(cookie().exists("XSRF-TOKEN"));
    }

    @Test
    void logoutEndsTheSession() throws Exception {
        Session session = userSession("dave");
        postAs(session, "/api/v1/auth/logout", null).andExpect(status().isNoContent());
        getAs(session, "/api/v1/auth/me").andExpect(status().isUnauthorized());
    }

    @Test
    void passwordResetChangesPasswordAndRevokesSessions() throws Exception {
        Session session = userSession("erin");
        postAs(null, "/api/v1/auth/password/forgot", Map.of("email", "erin@example.com"))
                .andExpect(status().isAccepted());
        // Unknown addresses get the same answer and no mail.
        postAs(null, "/api/v1/auth/password/forgot", Map.of("email", "ghost@example.com"))
                .andExpect(status().isAccepted());
        assertThat(mail.sent).hasSize(1);

        String token = mail.lastToken("erin@example.com");
        postAs(null, "/api/v1/auth/password/reset", Map.of("token", token, "password", "New-password-9"))
                .andExpect(status().isNoContent());

        getAs(session, "/api/v1/auth/me").andExpect(status().isUnauthorized());
        login("erin@example.com", "New-password-9");
    }

    @Test
    void resetTokenExpiresAfterOneHour() throws Exception {
        createUser("fay", com.contester.user.Role.USER);
        postAs(null, "/api/v1/auth/password/forgot", Map.of("email", "fay@example.com"));
        String token = mail.lastToken("fay@example.com");
        clock.advance(Duration.ofMinutes(61));
        postAs(null, "/api/v1/auth/password/reset", Map.of("token", token, "password", "New-password-9"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void changingPasswordKeepsThisSessionAndEndsOthers() throws Exception {
        createUser("gus", com.contester.user.Role.USER);
        Session laptop = login("gus@example.com", PASSWORD);
        Session phone = login("gus@example.com", PASSWORD);

        postAs(laptop, "/api/v1/me/password", Map.of("currentPassword", "Wrong-pass-1", "newPassword", "Other-pass-2"))
                .andExpect(status().isBadRequest());
        postAs(laptop, "/api/v1/me/password", Map.of("currentPassword", PASSWORD, "newPassword", "Other-pass-2"))
                .andExpect(status().isNoContent());

        getAs(laptop, "/api/v1/auth/me").andExpect(status().isOk());
        getAs(phone, "/api/v1/auth/me").andExpect(status().isUnauthorized());
    }

    @Test
    void profileUpdateAndAccountDeletion() throws Exception {
        Session session = userSession("hana");
        patchAs(session, "/api/v1/me", Map.of("bio", "Hi", "country", "KZ", "username", "Hana_K"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Hana_K"))
                .andExpect(jsonPath("$.country").value("KZ"));
        patchAs(session, "/api/v1/me", Map.of("country", "kz")).andExpect(status().isBadRequest());

        deleteAs(session, "/api/v1/me", Map.of("password", "Wrong-pass-1")).andExpect(status().isBadRequest());
        deleteAs(session, "/api/v1/me", Map.of("password", PASSWORD)).andExpect(status().isNoContent());
        assertThat(users.findByEmail("hana@example.com")).isEmpty();
        getAs(session, "/api/v1/auth/me").andExpect(status().isUnauthorized());
    }
}
