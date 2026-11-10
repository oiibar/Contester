package com.contester.judge;

/** Executes untrusted code in a sandbox. Implemented by {@link PistonCodeRunner}; faked in tests. */
public interface CodeRunner {

    /**
     * Compiles (if needed) and runs {@code sourceCode} once with {@code stdin}.
     *
     * @throws JudgeUnavailableException when the sandbox cannot be reached or misbehaves; the
     *     caller may retry, since this says nothing about the submitted program
     */
    RunOutcome run(Language language, String sourceCode, String stdin, int timeLimitMs, int memoryLimitMb);
}
