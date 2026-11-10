package com.contester.judge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.contester.judge.PistonCodeRunner.ExecuteResponse;
import com.contester.judge.PistonCodeRunner.Stage;
import org.junit.jupiter.api.Test;

/** Verdict mapping for the response shapes Piston returned during development (see docs/judge.md). */
class PistonResponseMappingTest {

    private static Stage run(String stdout, Integer code, String signal, String status, Long memory, int cpuMs) {
        return new Stage(stdout, "", stdout, code, signal, status, null, memory, cpuMs, cpuMs + 50);
    }

    @Test
    void successfulRun() {
        RunOutcome out =
                PistonCodeRunner.map(new ExecuteResponse(null, run("5\n", 0, null, null, 10_520_000L, 351)), 2000, 256);
        assertThat(out.status()).isEqualTo(RunStatus.OK);
        assertThat(out.stdout()).isEqualTo("5\n");
        assertThat(out.timeMs()).isEqualTo(351);
    }

    @Test
    void wallClockTimeout() {
        RunOutcome out = PistonCodeRunner.map(
                new ExecuteResponse(null, run("", null, "SIGKILL", "TO", 3_552_000L, 922)), 1000, 256);
        assertThat(out.status()).isEqualTo(RunStatus.TIME_LIMIT_EXCEEDED);
    }

    @Test
    void cpuTimeAboveLimitIsTimeLimitEvenIfTheProcessFinished() {
        RunOutcome out =
                PistonCodeRunner.map(new ExecuteResponse(null, run("1\n", 0, null, null, 1L, 1500)), 1000, 256);
        assertThat(out.status()).isEqualTo(RunStatus.TIME_LIMIT_EXCEEDED);
    }

    @Test
    void killedAtTheMemoryLimitIsMemoryLimitExceeded() {
        RunOutcome out =
                PistonCodeRunner.map(new ExecuteResponse(null, run("", 137, null, "RE", 67_108_000L, 200)), 2000, 64);
        assertThat(out.status()).isEqualTo(RunStatus.MEMORY_LIMIT_EXCEEDED);
    }

    @Test
    void nonZeroExitIsRuntimeError() {
        RunOutcome out =
                PistonCodeRunner.map(new ExecuteResponse(null, run("", 1, null, "RE", 5_280_000L, 65)), 2000, 256);
        assertThat(out.status()).isEqualTo(RunStatus.RUNTIME_ERROR);
        assertThat(out.exitCode()).isEqualTo(1);
    }

    @Test
    void failedCompileStageIsCompilationError() {
        Stage compile = new Stage("", "err", "main.cpp:1:1: error", 1, null, "RE", null, null, 300, 400);
        RunOutcome out = PistonCodeRunner.map(new ExecuteResponse(compile, run("", 0, null, null, 0L, 0)), 2000, 256);
        assertThat(out.status()).isEqualTo(RunStatus.COMPILATION_ERROR);
        assertThat(out.compileOutput()).contains("error");
    }

    @Test
    void pistonInternalErrorIsAnOutageNotAVerdict() {
        assertThatThrownBy(() ->
                        PistonCodeRunner.map(new ExecuteResponse(null, run("", null, null, "XX", null, 0)), 2000, 256))
                .isInstanceOf(JudgeUnavailableException.class);
    }

    @Test
    void outputIsTruncated() {
        String huge = "x".repeat(PistonCodeRunner.MAX_OUTPUT_CHARS + 10);
        RunOutcome out = PistonCodeRunner.map(new ExecuteResponse(null, run(huge, 0, null, null, 1L, 1)), 2000, 256);
        assertThat(out.stdout()).hasSize(PistonCodeRunner.MAX_OUTPUT_CHARS);
    }
}
