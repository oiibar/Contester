package com.contester.problem;

import com.contester.contest.ContestStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class ProblemDtos {

    private ProblemDtos() {}

    /** Largest test input or expected output, in characters (the database checks bytes). */
    public static final int MAX_TEST_CHARS = 1024 * 1024;

    public record ProblemSummary(
            long id,
            String label,
            String title,
            int points,
            Difficulty difficulty,
            boolean solved,
            boolean attempted) {}

    public record Sample(String input, String output) {}

    public record ProblemDetail(
            long id,
            long contestId,
            String contestTitle,
            ContestStatus contestStatus,
            String label,
            String title,
            int points,
            Difficulty difficulty,
            String statement,
            String inputSpec,
            String outputSpec,
            int timeLimitMs,
            int memoryLimitMb,
            List<Sample> samples,
            boolean solved) {}

    public record ProblemInput(
            @NotBlank @Size(min = 3, max = 120) String title,
            @NotBlank @Size(max = 20_000) String statement,
            @NotNull @Size(max = 20_000) String inputSpec,
            @NotNull @Size(max = 20_000) String outputSpec,
            @Min(250) @Max(10_000) int timeLimitMs,
            @Min(32) @Max(512) int memoryLimitMb,
            @Min(1) @Max(10_000) int points,
            @NotNull Difficulty difficulty,
            @Min(1) @Max(26) int position) {}

    public record AdminProblem(
            long id,
            long contestId,
            String label,
            String title,
            String statement,
            String inputSpec,
            String outputSpec,
            int timeLimitMs,
            int memoryLimitMb,
            int points,
            Difficulty difficulty,
            int position,
            int testCount,
            int sampleCount,
            Instant createdAt,
            Instant updatedAt) {

        public static AdminProblem of(Problem p, int testCount, int sampleCount) {
            return new AdminProblem(
                    p.getId(),
                    p.getContestId(),
                    p.label(),
                    p.getTitle(),
                    p.getStatement(),
                    p.getInputSpec(),
                    p.getOutputSpec(),
                    p.getTimeLimitMs(),
                    p.getMemoryLimitMb(),
                    p.getPoints(),
                    p.getDifficulty(),
                    p.getPosition(),
                    testCount,
                    sampleCount,
                    p.getCreatedAt(),
                    p.getUpdatedAt());
        }
    }

    public record TestCaseInput(
            @NotNull @Size(max = MAX_TEST_CHARS) String input,
            @NotNull @Size(max = MAX_TEST_CHARS) String expectedOutput,
            boolean sample) {}

    public record TestCase(long id, int position, String input, String expectedOutput, boolean sample) {}
}
