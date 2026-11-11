package com.contester.judge;

import com.contester.common.error.ApiException;
import java.util.Arrays;

/**
 * Supported languages. The Piston runtime name and version must match a package installed with
 * {@code scripts/piston-install.sh}; the version is pinned so verdicts do not drift on upgrade.
 */
public enum Language {
    PYTHON(1, 0, "python", "Python", "python", "3.12.0", "main.py", "python", """
            import sys


            def main() -> None:
                data = sys.stdin.read().split()
                # Read the input, solve, print the answer.


            if __name__ == "__main__":
                main()
            """),
    JAVASCRIPT(1, 0, "javascript", "JavaScript (Node.js)", "javascript", "20.11.1", "main.js", "javascript", """
            const data = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/);
            // Read the input, solve, print the answer with console.log.
            """),
    // Piston's Java 15 compiles inside the run stage (source launcher), and CPU time counts the
    // compiler and JIT threads: A+B alone measured 2.3-3.0 s. Hence the multiplier and allowance.
    JAVA(2, 3000, "java", "Java", "java", "15.0.2", "Main.java", "java", """
            import java.io.*;
            import java.util.*;

            public class Main {
                public static void main(String[] args) throws IOException {
                    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
                    // Read the input, solve, print the answer.
                }
            }
            """),
    CPP(1, 0, "cpp", "C++17 (GCC)", "c++", "10.2.0", "main.cpp", "cpp", """
            #include <iostream>
            #include <vector>
            using namespace std;

            int main() {
                ios::sync_with_stdio(false);
                cin.tie(nullptr);
                // Read the input, solve, print the answer.
                return 0;
            }
            """);

    private final int timeFactor;
    private final int timeAllowanceMs;
    private final String id;
    private final String displayName;
    private final String pistonLanguage;
    private final String pistonVersion;
    private final String fileName;
    private final String monaco;
    private final String template;

    Language(
            int timeFactor,
            int timeAllowanceMs,
            String id,
            String displayName,
            String pistonLanguage,
            String pistonVersion,
            String fileName,
            String monaco,
            String template) {
        this.timeFactor = timeFactor;
        this.timeAllowanceMs = timeAllowanceMs;
        this.id = id;
        this.displayName = displayName;
        this.pistonLanguage = pistonLanguage;
        this.pistonVersion = pistonVersion;
        this.fileName = fileName;
        this.monaco = monaco;
        this.template = template;
    }

    /** The CPU time limit applied to this language for a problem limit of {@code problemLimitMs}. */
    public int cpuLimitMs(int problemLimitMs) {
        return problemLimitMs * timeFactor + timeAllowanceMs;
    }

    public String id() {
        return id;
    }

    public String displayName() {
        return displayName;
    }

    public String pistonLanguage() {
        return pistonLanguage;
    }

    public String pistonVersion() {
        return pistonVersion;
    }

    public String fileName() {
        return fileName;
    }

    public String monaco() {
        return monaco;
    }

    public String template() {
        return template;
    }

    public static Language fromId(String id) {
        return Arrays.stream(values())
                .filter(l -> l.id.equals(id))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("Unsupported language: " + id));
    }
}
