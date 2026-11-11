package com.contester.common.ratelimit;

import com.contester.common.error.TooManyRequestsException;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * In-process token buckets keyed by action and caller (user ID or client IP).
 *
 * <p>Limits are per application instance; running several API replicas would need a shared store
 * such as Redis (see ADR 0007). Idle buckets are dropped every ten minutes so memory stays bounded.
 */
@Component
public class RateLimiter {

    private record Entry(Bucket bucket, long capacity, Duration period, long lastUsedNanos) {}

    private final Map<String, Entry> buckets = new ConcurrentHashMap<>();

    /**
     * Takes one token from the bucket for {@code action}/{@code key}, allowing {@code capacity}
     * requests per {@code period}.
     *
     * @throws TooManyRequestsException when the bucket is empty, with the seconds to wait
     */
    public void consume(String action, String key, long capacity, Duration period) {
        String id = action + ':' + key;
        Entry entry = buckets.compute(id, (k, existing) -> {
            Bucket bucket = existing != null
                            && existing.capacity() == capacity
                            && existing.period().equals(period)
                    ? existing.bucket()
                    : Bucket.builder()
                            .addLimit(Bandwidth.builder()
                                    .capacity(capacity)
                                    .refillGreedy(capacity, period)
                                    .build())
                            .build();
            return new Entry(bucket, capacity, period, System.nanoTime());
        });
        ConsumptionProbe probe = entry.bucket().tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            long waitSeconds = Math.max(1, TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill()) + 1);
            throw new TooManyRequestsException(waitSeconds);
        }
    }

    /** Removes everything; used by tests. */
    public void reset() {
        buckets.clear();
    }

    @Scheduled(fixedDelay = 10, timeUnit = TimeUnit.MINUTES)
    void evictIdle() {
        long cutoff = System.nanoTime() - Duration.ofHours(1).toNanos();
        buckets.values().removeIf(e -> e.lastUsedNanos() < cutoff);
    }
}
