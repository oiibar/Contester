package com.contester.auth;

import com.contester.common.error.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Issues and consumes single-use tokens for e-mail verification and password reset. Tokens are
 * 256-bit random values; only their SHA-256 hash is stored, so a database leak does not reveal
 * usable links. Issuing a new token invalidates earlier unused ones for the same purpose.
 */
@Service
public class TokenService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcClient jdbc;
    private final Clock clock;

    public TokenService(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional
    public String issue(long userId, TokenPurpose purpose, Duration ttl) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now = clock.instant();
        jdbc.sql("DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL")
                .params(userId, purpose.name())
                .update();
        jdbc.sql(
                        "INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
                .params(userId, purpose.name(), hash(raw), ts(now.plus(ttl)), ts(now))
                .update();
        return raw;
    }

    /**
     * Marks the token used and returns its user ID. The conditional update makes consumption
     * atomic: two concurrent requests with the same token cannot both succeed.
     */
    @Transactional
    public long consume(String raw, TokenPurpose purpose) {
        if (raw == null || raw.isBlank() || raw.length() > 128) {
            throw invalid();
        }
        Instant now = clock.instant();
        return jdbc.sql("""
                        UPDATE auth_tokens SET used_at = ?
                        WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
                        RETURNING user_id
                        """)
                .params(ts(now), hash(raw), purpose.name(), ts(now))
                .query(Long.class)
                .optional()
                .orElseThrow(TokenService::invalid);
    }

    private static ApiException invalid() {
        return ApiException.badRequest("This link is invalid or has expired. Request a new one.");
    }

    static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static java.sql.Timestamp ts(Instant instant) {
        return java.sql.Timestamp.from(instant);
    }
}
