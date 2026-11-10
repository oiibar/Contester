package com.contester.contest;

import java.time.Instant;

public enum ContestStatus {
    UPCOMING,
    ONGOING,
    ENDED;

    public static ContestStatus of(Instant startsAt, Instant endsAt, Instant now) {
        if (now.isBefore(startsAt)) {
            return UPCOMING;
        }
        return now.isBefore(endsAt) ? ONGOING : ENDED;
    }
}
