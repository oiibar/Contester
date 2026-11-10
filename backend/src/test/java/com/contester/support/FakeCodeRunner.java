package com.contester.support;

import com.contester.judge.CodeRunner;
import com.contester.judge.JudgeUnavailableException;
import com.contester.judge.Language;
import com.contester.judge.RunOutcome;
import com.contester.judge.RunStatus;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Deterministic stand-in for Piston. The "source code" is a keyword that selects the behaviour:
 *
 * <ul>
 *   <li>{@code sum} prints the sum of the integers on stdin (correct for the test problems)
 *   <li>{@code zero} prints 0
 *   <li>{@code echo} prints stdin unchanged
 *   <li>{@code ce} fails to compile, {@code tle} times out, {@code crash} exits with status 1
 *   <li>{@code down} simulates the sandbox being unreachable
 * </ul>
 */
public class FakeCodeRunner implements CodeRunner {

    public final AtomicInteger calls = new AtomicInteger();

    @Override
    public RunOutcome run(Language language, String sourceCode, String stdin, int timeLimitMs, int memoryLimitMb) {
        calls.incrementAndGet();
        return switch (sourceCode.trim()) {
            case "sum" ->
                ok(Long.toString(Arrays.stream(stdin.trim().split("\\s+"))
                                .filter(s -> !s.isEmpty())
                                .mapToLong(Long::parseLong)
                                .sum())
                        + "\n");
            case "zero" -> ok("0\n");
            case "echo" -> ok(stdin);
            case "ce" ->
                new RunOutcome(RunStatus.COMPILATION_ERROR, "", "", "main.cpp:1: error: expected ';'", 1, null);
            case "tle" -> new RunOutcome(RunStatus.TIME_LIMIT_EXCEEDED, "", "", null, null, timeLimitMs + 1);
            case "crash" -> new RunOutcome(RunStatus.RUNTIME_ERROR, "", "Traceback", null, 1, 12);
            case "down" -> throw new JudgeUnavailableException("simulated outage");
            default -> ok("");
        };
    }

    private static RunOutcome ok(String stdout) {
        return new RunOutcome(RunStatus.OK, stdout, "", null, 0, 10);
    }
}
