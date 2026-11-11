package com.contester.judge;

import static org.assertj.core.api.Assertions.assertThat;

import com.contester.config.AppProperties;
import java.time.Duration;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

/**
 * Runs real programs on a real Piston (with the four runtimes installed) to check the verdict
 * mapping end to end. Excluded by default; run with
 * {@code PISTON_URL=http://localhost:2000 ./mvnw verify -Dit.groups=piston -Dit.excludedGroups=none -Dit.test=PistonIT}.
 */
@Tag("piston")
class PistonIT {

    private static PistonCodeRunner runner;

    @BeforeAll
    static void connect() {
        String url = System.getenv().getOrDefault("PISTON_URL", "http://localhost:2000");
        var judge = new AppProperties.Judge(
                url, 1, 4, Duration.ofMillis(500), 3, Duration.ofMinutes(5), Duration.ofSeconds(90));
        var properties = new AppProperties(
                "http://localhost",
                new AppProperties.Mail(false, "x@example.com"),
                judge,
                new AppProperties.RateLimits(1, 1, 1, 1, 1, 1),
                new AppProperties.Seed(false, "unused-1"));
        runner = new PistonCodeRunner(RestClient.builder(), properties);
    }

    private static RunOutcome run(Language language, String source, String stdin) {
        return runner.run(language, source, stdin, 2000, 256);
    }

    @Test
    void sumInEveryLanguage() {
        assertThat(run(Language.PYTHON, "a, b = map(int, input().split())\nprint(a + b)\n", "2 3")
                        .stdout())
                .isEqualTo("5\n");
        assertThat(run(
                                Language.JAVASCRIPT,
                                "const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(' ').map(Number);\n"
                                        + "console.log(a + b);\n",
                                "2 3")
                        .stdout())
                .isEqualTo("5\n");
        assertThat(run(Language.JAVA, """
                                import java.util.Scanner;

                                public class Main {
                                    public static void main(String[] args) {
                                        Scanner in = new Scanner(System.in);
                                        System.out.println(in.nextLong() + in.nextLong());
                                    }
                                }
                                """, "2 3").stdout()).isEqualTo("5\n");
        RunOutcome cpp = run(Language.CPP, """
                #include <iostream>
                int main() { long long a, b; std::cin >> a >> b; std::cout << a + b << std::endl; }
                """, "2 3");
        assertThat(cpp.status()).isEqualTo(RunStatus.OK);
        assertThat(cpp.stdout()).isEqualTo("5\n");
    }

    @Test
    void templatesCompileAndRun() {
        for (Language language : Language.values()) {
            assertThat(run(language, language.template(), "1 2").status())
                    .as(language.id())
                    .isEqualTo(RunStatus.OK);
        }
    }

    @Test
    void compilationErrors() {
        RunOutcome cpp = run(Language.CPP, "int main() { return x; }\n", "");
        assertThat(cpp.status()).isEqualTo(RunStatus.COMPILATION_ERROR);
        assertThat(cpp.compileOutput()).contains("not declared");
        RunOutcome java = run(Language.JAVA, "public class Main { void f() { int x = \"s\"; } }\n", "");
        assertThat(java.status()).isIn(RunStatus.COMPILATION_ERROR, RunStatus.RUNTIME_ERROR);
    }

    @Test
    void infiniteLoopIsTimeLimitExceeded() {
        assertThat(run(Language.PYTHON, "while True:\n    pass\n", "").status())
                .isEqualTo(RunStatus.TIME_LIMIT_EXCEEDED);
        assertThat(run(Language.CPP, "int main() { volatile long x = 0; for (;;) x++; }\n", "")
                        .status())
                .isEqualTo(RunStatus.TIME_LIMIT_EXCEEDED);
    }

    @Test
    void exceptionIsRuntimeError() {
        RunOutcome out = run(Language.PYTHON, "raise ValueError('boom')\n", "");
        assertThat(out.status()).isEqualTo(RunStatus.RUNTIME_ERROR);
        assertThat(out.stderr()).contains("ValueError");
    }

    @Test
    void allocatingPastTheLimitIsMemoryLimitExceeded() {
        RunOutcome out = runner.run(Language.PYTHON, "a = bytearray(300 * 1024 * 1024)\nprint(len(a))\n", "", 2000, 64);
        assertThat(out.status()).isEqualTo(RunStatus.MEMORY_LIMIT_EXCEEDED);
    }
}
