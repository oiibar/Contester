package com.contester.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.contester.common.ratelimit.RateLimiter;
import com.contester.judge.JudgeWorker;
import com.contester.user.Role;
import com.contester.user.User;
import com.contester.user.UserRepository;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Base for HTTP-level tests: the whole application against PostgreSQL in Testcontainers, called
 * through MockMvc with real session cookies, CSRF and security rules. Each test starts from empty
 * tables. The judge worker threads are off; tests drive {@link #judgeAll()} explicitly.
 */
@SpringBootTest(
        properties = {
            "app.judge.workers=0",
            "app.judge.parallel-tests=1",
            "app.judge.piston-url=http://127.0.0.1:9",
            "app.mail.enabled=false",
            "logging.structured.format.console=",
        })
@AutoConfigureMockMvc
@Import(TestBeans.class)
public abstract class IntegrationTest {

    public static final String PASSWORD = "Password-123";

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected ObjectMapper json;

    @Autowired
    protected JdbcClient jdbc;

    @Autowired
    protected MutableClock clock;

    @Autowired
    protected RecordingMailService mail;

    @Autowired
    protected FakeCodeRunner runner;

    @Autowired
    protected UserRepository users;

    @Autowired
    protected PasswordEncoder encoder;

    @Autowired
    protected JudgeWorker worker;

    @Autowired
    private RateLimiter rateLimiter;

    /**
     * Double-submit CSRF exactly as the browser does it: the same random value in the
     * {@code XSRF-TOKEN} cookie and the {@code X-XSRF-TOKEN} header. (spring-security-test's
     * {@code csrf()} would replace the token repository and hide the real cookie behaviour.)
     */
    public static RequestPostProcessor csrf() {
        return request -> {
            String token = UUID.randomUUID().toString();
            Cookie[] existing = request.getCookies() == null ? new Cookie[0] : request.getCookies();
            Cookie[] cookies = java.util.Arrays.copyOf(existing, existing.length + 1);
            cookies[existing.length] = new Cookie("XSRF-TOKEN", token);
            request.setCookies(cookies);
            request.addHeader("X-XSRF-TOKEN", token);
            return request;
        };
    }

    /** A logged-in browser: the session cookie to send with each request. */
    public record Session(Cookie cookie, long userId) {}

    @BeforeEach
    void resetState() {
        jdbc.sql("TRUNCATE users, contests, spring_session RESTART IDENTITY CASCADE")
                .update();
        rateLimiter.reset();
        mail.sent.clear();
        clock.set(Instant.parse("2026-06-01T12:00:00Z"));
    }

    // ----------------------------------------------------------- accounts --

    protected User createUser(String username, Role role) {
        User user = new User(username.toLowerCase() + "@example.com", username, encoder.encode(PASSWORD));
        user.setRole(role);
        user.setEmailVerifiedAt(clock.instant());
        return users.saveAndFlush(user);
    }

    protected Session login(String email, String password) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return session(result);
    }

    protected Session userSession(String username) throws Exception {
        User user = createUser(username, Role.USER);
        return login(user.getEmail(), PASSWORD);
    }

    protected Session adminSession() throws Exception {
        User admin = createUser("admin", Role.ADMIN);
        return login(admin.getEmail(), PASSWORD);
    }

    protected Session session(MvcResult result) throws Exception {
        Cookie cookie = result.getResponse().getCookie("CONTESTER_SESSION");
        if (cookie == null) {
            throw new AssertionError("no session cookie set");
        }
        long id = read(result).get("id").asLong();
        return new Session(cookie, id);
    }

    // ----------------------------------------------------------- requests --

    protected ResultActions getAs(Session session, String url) throws Exception {
        return mvc.perform(withSession(get(url), session));
    }

    protected ResultActions postAs(Session session, String url, Object body) throws Exception {
        return mvc.perform(withBody(withSession(post(url).with(csrf()), session), body));
    }

    protected ResultActions putAs(Session session, String url, Object body) throws Exception {
        return mvc.perform(withBody(withSession(put(url).with(csrf()), session), body));
    }

    protected ResultActions patchAs(Session session, String url, Object body) throws Exception {
        return mvc.perform(withBody(withSession(patch(url).with(csrf()), session), body));
    }

    protected ResultActions deleteAs(Session session, String url, Object body) throws Exception {
        return mvc.perform(withBody(withSession(delete(url).with(csrf()), session), body));
    }

    private static MockHttpServletRequestBuilder withSession(MockHttpServletRequestBuilder request, Session session) {
        return session == null ? request : request.cookie(session.cookie());
    }

    private MockHttpServletRequestBuilder withBody(MockHttpServletRequestBuilder request, Object body) {
        return body == null
                ? request
                : request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }

    protected JsonNode read(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    protected JsonNode read(ResultActions actions) throws Exception {
        return read(actions.andReturn());
    }

    // ------------------------------------------------------------ fixtures --

    /** Creates a published contest through the admin API and returns its ID. */
    protected long createContest(Session admin, Instant startsAt, Duration length, boolean published) throws Exception {
        var body = Map.of(
                "title",
                "Test Contest",
                "description",
                "Description",
                "startsAt",
                startsAt.toString(),
                "endsAt",
                startsAt.plus(length).toString(),
                "published",
                published);
        return read(postAs(admin, "/api/v1/admin/contests", body).andExpect(status().isCreated()))
                .get("id")
                .asLong();
    }

    /** Creates an "add the numbers" problem with one sample and two hidden tests. */
    protected long createSumProblem(Session admin, long contestId, int position, int points) throws Exception {
        var problem = Map.of(
                "title",
                "Sum " + position,
                "statement",
                "Add the numbers.",
                "inputSpec",
                "Integers.",
                "outputSpec",
                "Their sum.",
                "timeLimitMs",
                1000,
                "memoryLimitMb",
                256,
                "points",
                points,
                "difficulty",
                "EASY",
                "position",
                position);
        long id = read(postAs(admin, "/api/v1/admin/contests/" + contestId + "/problems", problem)
                        .andExpect(status().isCreated()))
                .get("id")
                .asLong();
        var tests = List.of(
                Map.of("input", "1 2\n", "expectedOutput", "3\n", "sample", true),
                Map.of("input", "10 20\n", "expectedOutput", "30\n", "sample", false),
                Map.of("input", "-5 5\n", "expectedOutput", "0\n", "sample", false));
        putAs(admin, "/api/v1/admin/problems/" + id + "/tests", tests).andExpect(status().isOk());
        return id;
    }

    protected ResultActions submit(Session session, long problemId, String source) throws Exception {
        return postAs(
                session,
                "/api/v1/problems/" + problemId + "/submissions",
                Map.of("language", "python", "sourceCode", source, "clientRequestId", UUID.randomUUID()));
    }

    /** Runs the judge until the queue is empty (only submissions that are claimable now). */
    protected void judgeAll() throws Exception {
        int guard = 0;
        while (worker.processOne()) {
            if (++guard > 1000) {
                throw new AssertionError("judge did not drain the queue");
            }
        }
    }
}
