package com.contester.judge;

import com.contester.config.AppProperties;
import com.contester.submission.SubmissionRepository;
import com.contester.submission.SubmissionRepository.Job;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.context.SmartLifecycle;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Background judge loop. {@code app.judge.workers} virtual threads each claim one queued submission
 * at a time; with zero workers (seeding, some tests) nothing is judged in this process.
 */
@Component
public class JudgeWorker implements SmartLifecycle {

    private static final Logger log = LoggerFactory.getLogger(JudgeWorker.class);

    /** Pause after a sandbox failure so an outage does not burn through every submission's attempts. */
    static final Duration FAILURE_BACKOFF = Duration.ofSeconds(5);

    static final Duration RETRY_DELAY = Duration.ofSeconds(30);

    private final SubmissionRepository submissions;
    private final JudgeService judge;
    private final AppProperties.Judge settings;
    private final Clock clock;
    private final List<Thread> threads = new ArrayList<>();
    private volatile boolean running;

    public JudgeWorker(
            SubmissionRepository submissions,
            JudgeService judge,
            AppProperties properties,
            Clock clock,
            MeterRegistry meters) {
        this.submissions = submissions;
        this.judge = judge;
        this.settings = properties.judge();
        this.clock = clock;
        Gauge.builder("contester.judge.queue", submissions, SubmissionRepository::countQueued)
                .description("Submissions waiting to be judged")
                .register(meters);
    }

    @Override
    public synchronized void start() {
        // With no workers nothing loops, and processOne() never sleeps (tests call it directly).
        running = settings.workers() > 0;
        for (int i = 0; i < settings.workers(); i++) {
            threads.add(Thread.ofVirtual().name("judge-" + i).start(this::loop));
        }
        log.info("Judge started with {} worker(s)", settings.workers());
    }

    @Override
    public synchronized void stop() {
        running = false;
        threads.forEach(Thread::interrupt);
        for (Thread thread : threads) {
            try {
                thread.join(Duration.ofSeconds(10));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        threads.clear();
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    private void loop() {
        while (running) {
            try {
                if (!processOne()) {
                    sleep(settings.pollInterval());
                }
            } catch (InterruptedException e) {
                return;
            } catch (RuntimeException e) {
                log.error("Judge loop error", e);
                try {
                    sleep(FAILURE_BACKOFF);
                } catch (InterruptedException ie) {
                    return;
                }
            }
        }
    }

    /** Claims and judges one submission. Returns false when the queue was empty. */
    public boolean processOne() throws InterruptedException {
        Optional<Job> claimed = submissions.claimNext(clock.instant());
        if (claimed.isEmpty()) {
            return false;
        }
        Job job = claimed.get();
        MDC.put("submissionId", Long.toString(job.id()));
        try {
            judge.judge(job);
        } catch (JudgeUnavailableException e) {
            log.warn("Judge unavailable for submission {} (attempt {}): {}", job.id(), job.attempts(), e.getMessage());
            release(job);
            sleep(FAILURE_BACKOFF);
        } catch (RuntimeException e) {
            log.error("Judging submission {} failed", job.id(), e);
            release(job);
        } finally {
            MDC.remove("submissionId");
        }
        return true;
    }

    /** Retries back off linearly (30 s, 60 s, ...) so a short outage does not exhaust the attempts. */
    private void release(Job job) {
        var now = clock.instant();
        submissions.releaseAfterFailure(
                job.id(), settings.maxAttempts(), now, now.plus(RETRY_DELAY.multipliedBy(job.attempts())));
    }

    /** Requeues submissions whose worker died (process killed mid-judge). */
    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    void recoverStale() {
        int recovered = submissions.recoverStale(
                clock.instant().minus(settings.staleAfter()), settings.maxAttempts(), clock.instant());
        if (recovered > 0) {
            log.warn("Recovered {} stale RUNNING submission(s)", recovered);
        }
    }

    private void sleep(Duration duration) throws InterruptedException {
        if (running) {
            Thread.sleep(duration);
        }
    }
}
