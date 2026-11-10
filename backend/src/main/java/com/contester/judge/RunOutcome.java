package com.contester.judge;

/**
 * Result of one execution.
 *
 * @param timeMs CPU time of the run stage, or {@code null} when it did not run
 * @param compileOutput compiler messages, set only for {@link RunStatus#COMPILATION_ERROR}
 */
public record RunOutcome(
        RunStatus status, String stdout, String stderr, String compileOutput, Integer exitCode, Integer timeMs) {}
