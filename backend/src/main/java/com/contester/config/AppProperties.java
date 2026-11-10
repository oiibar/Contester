package com.contester.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Typed, validated application settings ({@code app.*}). Invalid values stop the application at
 * startup with a message naming the property.
 */
@Validated
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        @NotBlank String url,
        @Valid @NotNull Mail mail,
        @Valid @NotNull Judge judge,
        @Valid @NotNull RateLimits rateLimits,
        @Valid @NotNull Seed seed) {

    public record Mail(boolean enabled, @NotBlank String from) {}

    public record Judge(
            @NotBlank String pistonUrl,
            @Min(0) @Max(32) int workers,
            @Min(1) @Max(16) int parallelTests,
            @NotNull Duration pollInterval,
            @Min(1) @Max(10) int maxAttempts,
            @NotNull Duration staleAfter,
            @NotNull Duration requestTimeout) {}

    public record RateLimits(
            @Positive int loginPerMinute,
            @Positive int registerPerHour,
            @Positive int runPerMinute,
            @Positive int submitPerMinute,
            @Positive int commentPerMinute,
            @Positive int passwordResetPerHour) {}

    public record Seed(boolean enabled, @NotBlank String password) {}
}
