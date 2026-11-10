package com.contester.contest;

import com.contester.common.web.PageResponse;
import com.contester.problem.ProblemDtos.ProblemSummary;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class ContestDtos {

    private ContestDtos() {}

    public record ContestSummary(
            long id,
            String title,
            Instant startsAt,
            Instant endsAt,
            ContestStatus status,
            int problemCount,
            int participantCount,
            boolean registered) {}

    public record ContestDetail(
            long id,
            String title,
            Instant startsAt,
            Instant endsAt,
            ContestStatus status,
            int problemCount,
            int participantCount,
            boolean registered,
            String description,
            List<ProblemSummary> problems) {

        static ContestDetail of(ContestSummary s, String description, List<ProblemSummary> problems) {
            return new ContestDetail(
                    s.id(),
                    s.title(),
                    s.startsAt(),
                    s.endsAt(),
                    s.status(),
                    s.problemCount(),
                    s.participantCount(),
                    s.registered(),
                    description,
                    problems);
        }
    }

    public record StandingsProblem(long id, String label, int points) {}

    public record ProblemCell(long problemId, boolean solved, int attempts, Integer solvedAtMinute) {}

    public record StandingsRow(
            int rank, String username, String country, int points, long penaltyMinutes, List<ProblemCell> problems) {}

    public record Standings(List<StandingsProblem> problems, PageResponse<StandingsRow> rows) {}

    public record ContestInput(
            @NotBlank @Size(min = 3, max = 120) String title,
            @NotNull @Size(max = 10_000) String description,
            @NotNull Instant startsAt,
            @NotNull Instant endsAt,
            boolean published) {}

    public record AdminContest(
            long id,
            String title,
            String description,
            Instant startsAt,
            Instant endsAt,
            boolean published,
            ContestStatus status,
            int problemCount,
            int participantCount,
            Instant createdAt,
            Instant updatedAt) {}
}
