package com.contester.submission;

import com.contester.judge.RunStatus;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class SubmissionDtos {

    private SubmissionDtos() {}

    /** 64 KB; the service also checks the UTF-8 byte length, which the database enforces. */
    public static final int MAX_SOURCE = 64 * 1024;

    public static final int MAX_RUN_INPUT = 64 * 1024;

    public record SubmitRequest(
            @NotBlank String language,
            @NotBlank @Size(max = MAX_SOURCE) String sourceCode,
            @NotNull UUID clientRequestId) {}

    public record RunRequest(
            @NotBlank String language,
            @NotBlank @Size(max = MAX_SOURCE) String sourceCode,
            @NotNull @Size(max = MAX_RUN_INPUT) String input) {}

    public record RunResult(
            RunStatus status, String stdout, String stderr, String compileOutput, Integer exitCode, Integer timeMs) {}

    public record TestResult(
            int position,
            boolean sample,
            SubmissionStatus verdict,
            Integer timeMs,
            @JsonInclude(JsonInclude.Include.NON_NULL) String input,
            @JsonInclude(JsonInclude.Include.NON_NULL) String expectedOutput,
            @JsonInclude(JsonInclude.Include.NON_NULL) String actualOutput) {}

    public record Submission(
            long id,
            long problemId,
            String problemLabel,
            String problemTitle,
            long contestId,
            String username,
            String language,
            SubmissionStatus status,
            int passedCount,
            int totalCount,
            Integer failedTest,
            Integer timeMs,
            String compileOutput,
            boolean inContest,
            Instant createdAt,
            Instant judgedAt,
            @JsonInclude(JsonInclude.Include.NON_NULL) String sourceCode,
            @JsonInclude(JsonInclude.Include.NON_NULL) List<TestResult> results) {

        Submission withDetails(String source, List<TestResult> testResults) {
            return new Submission(
                    id,
                    problemId,
                    problemLabel,
                    problemTitle,
                    contestId,
                    username,
                    language,
                    status,
                    passedCount,
                    totalCount,
                    failedTest,
                    timeMs,
                    compileOutput,
                    inContest,
                    createdAt,
                    judgedAt,
                    source,
                    testResults);
        }
    }
}
