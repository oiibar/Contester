package com.contester.seed;

import static com.contester.common.db.Sql.ts;

import com.contester.config.AppProperties;
import com.contester.contest.Contest;
import com.contester.contest.ContestRepository;
import com.contester.problem.Problem;
import com.contester.problem.ProblemRepository;
import com.contester.problem.TestCaseRepository;
import com.contester.seed.SeedProblems.Spec;
import com.contester.user.Role;
import com.contester.user.User;
import com.contester.user.UserRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Loads demo data: an admin, five users, an ended contest with judged submissions (so standings and
 * profiles have content), an ongoing contest and an upcoming one. It does nothing if the admin
 * account already exists, so running it twice is safe.
 *
 * <p>Run it as a one-off: {@code --app.seed.enabled=true --spring.main.web-application-type=none
 * --app.judge.workers=0}; the process exits when seeding is done.
 */
@Component
@ConditionalOnBooleanProperty("app.seed.enabled")
public class DemoSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoSeeder.class);
    static final String ADMIN_EMAIL = "admin@contester.dev";

    private final UserRepository users;
    private final ContestRepository contests;
    private final ProblemRepository problems;
    private final TestCaseRepository tests;
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;
    private final TransactionTemplate tx;
    private final Clock clock;
    private final AppProperties properties;
    private final ConfigurableApplicationContext context;

    public DemoSeeder(
            UserRepository users,
            ContestRepository contests,
            ProblemRepository problems,
            TestCaseRepository tests,
            JdbcClient jdbc,
            PasswordEncoder encoder,
            TransactionTemplate tx,
            Clock clock,
            AppProperties properties,
            ConfigurableApplicationContext context) {
        this.users = users;
        this.contests = contests;
        this.problems = problems;
        this.tests = tests;
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.tx = tx;
        this.clock = clock;
        this.properties = properties;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.existsByEmail(ADMIN_EMAIL)) {
            log.info("Demo data already present; seeding skipped");
        } else {
            tx.executeWithoutResult(status -> seed());
            log.info("Demo data loaded. Sign in as {} or alice@contester.dev", ADMIN_EMAIL);
        }
        if ("none".equals(context.getEnvironment().getProperty("spring.main.web-application-type"))) {
            System.exit(SpringApplication.exit(context, () -> 0));
        }
    }

    private void seed() {
        Instant now = clock.instant().truncatedTo(ChronoUnit.MINUTES);
        String hash = encoder.encode(properties.seed().password());

        User admin = user(ADMIN_EMAIL, "admin", hash, Role.ADMIN, "Contest", "Admin", null);
        User alice = user("alice@contester.dev", "alice", hash, Role.USER, "Alice", "Moreau", "FR");
        User bob = user("bob@contester.dev", "bob", hash, Role.USER, "Bob", "Novak", "CZ");
        User carol = user("carol@contester.dev", "carol", hash, Role.USER, "Carol", "Tanaka", "JP");
        User dana = user("dana@contester.dev", "dana", hash, Role.USER, "Dana", "Abenova", "KZ");
        User erik = user("erik@contester.dev", "erik", hash, Role.USER, "Erik", "Lindqvist", "SE");

        // Ended two weeks ago; demo submissions below give it standings.
        Instant endedStart = now.minus(Duration.ofDays(14));
        Contest ended = contest(admin, "Warm-up Round #1", """
                A short round to get to know the judge. Three problems, two hours.

                Read from standard input and write to standard output. Penalty is the minutes from \
                the start to each accepted solution plus 10 minutes per rejected attempt before it.
                """, endedStart, endedStart.plus(Duration.ofHours(2)));
        List<Problem> endedProblems = problems(
                ended, List.of(SeedProblems.sumOfTwo(), SeedProblems.palindrome(), SeedProblems.maxSubarray()));

        Contest ongoing =
                contest(admin, "Weekly Challenge #7", """
                A week-long contest: solve the problems at your own pace. Registration is automatic \
                with your first submission.
                """, now.minus(Duration.ofDays(1)), now.plus(Duration.ofDays(6)));
        List<Problem> ongoingProblems = problems(
                ongoing,
                List.of(SeedProblems.countPrimes(), SeedProblems.balancedBrackets(), SeedProblems.distinctValues()));

        Contest upcoming = contest(
                admin,
                "Autumn Cup",
                "Two problems on counting. Register now; the problems appear when the contest starts.",
                now.plus(Duration.ofDays(3)),
                now.plus(Duration.ofDays(3)).plus(Duration.ofHours(3)));
        problems(upcoming, List.of(SeedProblems.fibonacci(), SeedProblems.gridPaths()));

        List<Spec> endedSpecs = List.of(SeedProblems.sumOfTwo(), SeedProblems.palindrome(), SeedProblems.maxSubarray());
        String wrong = "print(0)\n";

        // alice: all three, one rejected attempt on C.
        judged(alice, endedProblems.get(0), endedSpecs.get(0).solution(), true, endedStart.plusSeconds(6 * 60));
        judged(alice, endedProblems.get(1), endedSpecs.get(1).solution(), true, endedStart.plusSeconds(15 * 60));
        judged(alice, endedProblems.get(2), wrong, false, endedStart.plusSeconds(40 * 60));
        judged(alice, endedProblems.get(2), endedSpecs.get(2).solution(), true, endedStart.plusSeconds(52 * 60));
        // bob: A and B quickly, C never.
        judged(bob, endedProblems.get(0), endedSpecs.get(0).solution(), true, endedStart.plusSeconds(3 * 60));
        judged(bob, endedProblems.get(1), endedSpecs.get(1).solution(), true, endedStart.plusSeconds(9 * 60));
        judged(bob, endedProblems.get(2), wrong, false, endedStart.plusSeconds(70 * 60));
        judged(bob, endedProblems.get(2), wrong, false, endedStart.plusSeconds(95 * 60));
        // carol: A after a wrong answer, then C.
        judged(carol, endedProblems.get(0), wrong, false, endedStart.plusSeconds(5 * 60));
        judged(carol, endedProblems.get(0), endedSpecs.get(0).solution(), true, endedStart.plusSeconds(11 * 60));
        judged(carol, endedProblems.get(2), endedSpecs.get(2).solution(), true, endedStart.plusSeconds(64 * 60));
        // dana registered but did not submit; she appears with zero points.
        register(ended, dana);
        // Ongoing contest: a little activity.
        List<Spec> ongoingSpecs = List.of(SeedProblems.countPrimes(), SeedProblems.balancedBrackets());
        judged(erik, ongoingProblems.get(0), ongoingSpecs.get(0).solution(), true, now.minus(Duration.ofHours(20)));
        judged(dana, ongoingProblems.get(1), ongoingSpecs.get(1).solution(), true, now.minus(Duration.ofHours(5)));
        register(upcoming, alice);
    }

    private User user(
            String email, String username, String hash, Role role, String first, String last, String country) {
        User user = new User(email, username, hash);
        user.setRole(role);
        user.setFirstName(first);
        user.setLastName(last);
        user.setCountry(country);
        user.setEmailVerifiedAt(clock.instant());
        return users.saveAndFlush(user);
    }

    private Contest contest(User admin, String title, String description, Instant startsAt, Instant endsAt) {
        Contest contest = new Contest();
        contest.setTitle(title);
        contest.setDescription(description.strip());
        contest.setStartsAt(startsAt);
        contest.setEndsAt(endsAt);
        contest.setPublished(true);
        contest.setCreatedBy(admin.getId());
        return contests.saveAndFlush(contest);
    }

    private List<Problem> problems(Contest contest, List<Spec> specs) {
        List<Problem> saved = new ArrayList<>();
        int position = 1;
        for (Spec spec : specs) {
            Problem problem = new Problem();
            problem.setContestId(contest.getId());
            problem.setPosition(position++);
            problem.setTitle(spec.title());
            problem.setStatement(spec.statement());
            problem.setInputSpec(spec.inputSpec());
            problem.setOutputSpec(spec.outputSpec());
            problem.setTimeLimitMs(spec.timeLimitMs());
            problem.setMemoryLimitMb(256);
            problem.setPoints(spec.points());
            problem.setDifficulty(spec.difficulty());
            problem = problems.saveAndFlush(problem);
            tests.replaceAll(problem.getId(), spec.tests());
            saved.add(problem);
        }
        return saved;
    }

    private void register(Contest contest, User user) {
        jdbc.sql("INSERT INTO contest_registrations (contest_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING")
                .params(contest.getId(), user.getId())
                .update();
    }

    /**
     * Inserts an already-judged in-contest submission. Accepted ones pass every test; rejected ones
     * fail the first test with WRONG_ANSWER (the demo "wrong" program prints 0).
     */
    private void judged(User user, Problem problem, String source, boolean accepted, Instant at) {
        jdbc.sql("INSERT INTO contest_registrations (contest_id, user_id, registered_at) VALUES (?, ?, ?)"
                        + " ON CONFLICT DO NOTHING")
                .params(problem.getContestId(), user.getId(), ts(at.minusSeconds(60)))
                .update();
        int total = tests.counts(problem.getId()).tests();
        long id = jdbc.sql("""
                        INSERT INTO submissions (user_id, problem_id, contest_id, client_request_id, language,
                            source_code, status, in_contest, passed_count, total_count, failed_test, time_ms,
                            attempts, created_at, started_at, judged_at)
                        VALUES (?, ?, ?, ?, 'python', ?, ?, TRUE, ?, ?, ?, ?, 1, ?, ?, ?)
                        RETURNING id
                        """)
                .params(
                        user.getId(),
                        problem.getId(),
                        problem.getContestId(),
                        UUID.randomUUID(),
                        source,
                        accepted ? "ACCEPTED" : "WRONG_ANSWER",
                        accepted ? total : 0,
                        total,
                        accepted ? null : 1,
                        null, // demo rows were never run, so no time is shown
                        ts(at),
                        ts(at.plusSeconds(1)),
                        ts(at.plusSeconds(3)))
                .query(Long.class)
                .single();
        int results = accepted ? total : 1;
        for (int position = 1; position <= results; position++) {
            jdbc.sql("""
                            INSERT INTO submission_results (submission_id, position, verdict, time_ms)
                            VALUES (?, ?, ?, ?)
                            """)
                    .params(id, position, accepted ? "ACCEPTED" : "WRONG_ANSWER", null)
                    .update();
        }
    }
}
