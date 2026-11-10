package com.contester.seed;

import com.contester.problem.Difficulty;
import com.contester.problem.ProblemDtos.TestCaseInput;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.function.Function;

/**
 * Demo problems with tests generated from a fixed seed and answered by reference solutions, so the
 * data is identical on every run and every expected output is correct by construction.
 */
final class SeedProblems {

    private SeedProblems() {}

    record Spec(
            String title,
            Difficulty difficulty,
            int points,
            int timeLimitMs,
            String statement,
            String inputSpec,
            String outputSpec,
            List<TestCaseInput> tests,
            /** Reference solution in Python, used for demo submissions. */
            String solution) {}

    private static final long MOD = 1_000_000_007L;

    static List<TestCaseInput> tests(
            long seed,
            List<String> samples,
            int generated,
            Function<Random, String> gen,
            Function<String, String> solve) {
        Random random = new Random(seed);
        List<TestCaseInput> tests = new ArrayList<>();
        for (String sample : samples) {
            tests.add(new TestCaseInput(sample, solve.apply(sample), true));
        }
        for (int i = 0; i < generated; i++) {
            String input = gen.apply(random);
            tests.add(new TestCaseInput(input, solve.apply(input), false));
        }
        return tests;
    }

    // ---------------------------------------------------------------- ended --

    static Spec sumOfTwo() {
        return new Spec(
                "Sum of Two Numbers",
                Difficulty.EASY,
                100,
                1000,
                "Given two integers *a* and *b*, print their sum.",
                "One line with two integers *a* and *b* (−10¹⁸ ≤ *a*, *b* ≤ 10¹⁸).",
                "Print *a* + *b*.",
                tests(
                        11,
                        List.of("2 3\n", "-7 4\n"),
                        8,
                        r -> (r.nextLong() % 1_000_000_000_000_000_000L) + " "
                                + (r.nextLong() % 1_000_000_000_000_000_000L) + "\n",
                        in -> {
                            String[] p = in.trim().split("\\s+");
                            return new java.math.BigInteger(p[0]).add(new java.math.BigInteger(p[1])) + "\n";
                        }),
                "a, b = map(int, input().split())\nprint(a + b)\n");
    }

    static Spec palindrome() {
        return new Spec(
                "Palindrome",
                Difficulty.EASY,
                150,
                1000,
                "A word is a *palindrome* if it reads the same forwards and backwards. Decide whether the given word is one.",
                "One line with a word *s* of lowercase English letters (1 ≤ |*s*| ≤ 10⁵).",
                "Print `YES` if *s* is a palindrome and `NO` otherwise.",
                tests(
                        12,
                        List.of("level\n", "contest\n"),
                        8,
                        r -> {
                            int n = 1 + r.nextInt(r.nextBoolean() ? 20 : 100_000);
                            char[] s = new char[n];
                            for (int i = 0; i < n; i++) {
                                s[i] = (char) ('a' + r.nextInt(3));
                            }
                            if (r.nextBoolean()) {
                                for (int i = 0; i < n / 2; i++) {
                                    s[n - 1 - i] = s[i];
                                }
                            }
                            return new String(s) + "\n";
                        },
                        in -> {
                            String s = in.trim();
                            return (new StringBuilder(s).reverse().toString().equals(s) ? "YES" : "NO") + "\n";
                        }),
                "s = input().strip()\nprint(\"YES\" if s == s[::-1] else \"NO\")\n");
    }

    static Spec maxSubarray() {
        return new Spec(
                "Maximum Subarray Sum",
                Difficulty.MEDIUM,
                250,
                2000,
                "Given an array of *n* integers, find the largest sum of a non-empty contiguous subarray.",
                "The first line contains *n* (1 ≤ *n* ≤ 10⁵). The second line contains *n* integers "
                        + "*a*ᵢ (−10⁹ ≤ *a*ᵢ ≤ 10⁹).",
                "Print the maximum subarray sum.",
                tests(
                        13,
                        List.of("5\n-2 1 -3 4 -1\n", "3\n-5 -2 -9\n"),
                        8,
                        r -> {
                            int n = 1 + r.nextInt(r.nextBoolean() ? 10 : 80_000);
                            StringBuilder sb = new StringBuilder().append(n).append('\n');
                            for (int i = 0; i < n; i++) {
                                sb.append(i == 0 ? "" : " ").append(r.nextInt(2_000_000_001) - 1_000_000_000);
                            }
                            return sb.append('\n').toString();
                        },
                        in -> {
                            String[] p = in.trim().split("\\s+");
                            int n = Integer.parseInt(p[0]);
                            long best = Long.MIN_VALUE;
                            long current = 0;
                            for (int i = 1; i <= n; i++) {
                                long v = Long.parseLong(p[i]);
                                current = Math.max(v, current + v);
                                best = Math.max(best, current);
                            }
                            return best + "\n";
                        }),
                """
                import sys

                data = sys.stdin.buffer.read().split()
                n = int(data[0])
                best = cur = None
                for x in map(int, data[1:n + 1]):
                    cur = x if cur is None or cur < 0 else cur + x
                    best = cur if best is None or cur > best else best
                print(best)
                """);
    }

    // -------------------------------------------------------------- ongoing --

    static Spec countPrimes() {
        return new Spec(
                "Count Primes",
                Difficulty.EASY,
                100,
                2000,
                "Count the prime numbers that are less than or equal to *n*.",
                "One integer *n* (1 ≤ *n* ≤ 10⁶).",
                "Print the number of primes *p* with *p* ≤ *n*.",
                tests(
                        21,
                        List.of("10\n", "1\n"),
                        8,
                        r -> (1 + r.nextInt(r.nextBoolean() ? 1000 : 1_000_000)) + "\n",
                        in -> {
                            int n = Integer.parseInt(in.trim());
                            boolean[] composite = new boolean[n + 1];
                            int count = 0;
                            for (int i = 2; i <= n; i++) {
                                if (!composite[i]) {
                                    count++;
                                    for (long j = (long) i * i; j <= n; j += i) {
                                        composite[(int) j] = true;
                                    }
                                }
                            }
                            return count + "\n";
                        }),
                """
                n = int(input())
                sieve = bytearray([1]) * (n + 1)
                sieve[0:2] = b"\\x00\\x00"[: min(2, n + 1)]
                for i in range(2, int(n ** 0.5) + 1):
                    if sieve[i]:
                        sieve[i * i :: i] = bytearray(len(range(i * i, n + 1, i)))
                print(sum(sieve))
                """);
    }

    static Spec balancedBrackets() {
        return new Spec(
                "Balanced Brackets",
                Difficulty.MEDIUM,
                200,
                1000,
                "A string of brackets `()[]{}` is *balanced* if every opening bracket is closed by the matching "
                        + "bracket in the right order. Decide whether the given string is balanced.",
                "One line with a string of the characters `()[]{}` (1 ≤ length ≤ 10⁵).",
                "Print `YES` if the string is balanced and `NO` otherwise.",
                tests(
                        22,
                        List.of("([]{})\n", "([)]\n"),
                        8,
                        r -> {
                            String open = "([{";
                            String close = ")]}";
                            int pairs = 1 + r.nextInt(r.nextBoolean() ? 10 : 50_000);
                            StringBuilder sb = new StringBuilder();
                            Deque<Character> stack = new ArrayDeque<>();
                            int opened = 0;
                            while (opened < pairs || !stack.isEmpty()) {
                                if (opened < pairs && (stack.isEmpty() || r.nextBoolean())) {
                                    int k = r.nextInt(3);
                                    sb.append(open.charAt(k));
                                    stack.push(close.charAt(k));
                                    opened++;
                                } else {
                                    sb.append(stack.pop());
                                }
                            }
                            if (r.nextInt(3) == 0) {
                                int i = r.nextInt(sb.length());
                                sb.setCharAt(i, "()[]{}".charAt(r.nextInt(6)));
                            }
                            return sb.append('\n').toString();
                        },
                        in -> {
                            Map<Character, Character> match = Map.of(')', '(', ']', '[', '}', '{');
                            Deque<Character> stack = new ArrayDeque<>();
                            for (char c : in.trim().toCharArray()) {
                                if (match.containsKey(c)) {
                                    if (stack.isEmpty() || stack.pop() != match.get(c)) {
                                        return "NO\n";
                                    }
                                } else {
                                    stack.push(c);
                                }
                            }
                            return (stack.isEmpty() ? "YES" : "NO") + "\n";
                        }),
                """
                s = input().strip()
                pairs = {")": "(", "]": "[", "}": "{"}
                stack = []
                ok = True
                for c in s:
                    if c in pairs:
                        if not stack or stack.pop() != pairs[c]:
                            ok = False
                            break
                    else:
                        stack.append(c)
                print("YES" if ok and not stack else "NO")
                """);
    }

    static Spec distinctValues() {
        return new Spec(
                "Distinct Values",
                Difficulty.EASY,
                150,
                2000,
                "Count how many different values appear in the list.",
                "The first line contains *n* (1 ≤ *n* ≤ 10⁵). The second line contains *n* integers "
                        + "*x*ᵢ (1 ≤ *x*ᵢ ≤ 10⁹).",
                "Print the number of distinct values.",
                tests(
                        23,
                        List.of("5\n2 3 2 2 3\n"),
                        9,
                        r -> {
                            int n = 1 + r.nextInt(r.nextBoolean() ? 10 : 80_000);
                            int range = 1 + r.nextInt(r.nextBoolean() ? 100 : 1_000_000_000);
                            StringBuilder sb = new StringBuilder().append(n).append('\n');
                            for (int i = 0; i < n; i++) {
                                sb.append(i == 0 ? "" : " ").append(1 + r.nextInt(range));
                            }
                            return sb.append('\n').toString();
                        },
                        in -> {
                            String[] p = in.trim().split("\\s+");
                            Set<String> seen = new HashSet<>(List.of(p).subList(1, p.length));
                            return seen.size() + "\n";
                        }),
                "import sys\n\ndata = sys.stdin.read().split()\nprint(len(set(data[1:])))\n");
    }

    // ------------------------------------------------------------- upcoming --

    static Spec fibonacci() {
        return new Spec(
                "Fibonacci Modulo",
                Difficulty.EASY,
                100,
                2000,
                "Let *F*₀ = 0, *F*₁ = 1 and *F*ₖ = *F*ₖ₋₁ + *F*ₖ₋₂. Compute *F*ₙ modulo 10⁹ + 7.",
                "One integer *n* (0 ≤ *n* ≤ 10⁶).",
                "Print *F*ₙ mod (10⁹ + 7).",
                tests(31, List.of("10\n"), 9, r -> r.nextInt(1_000_001) + "\n", in -> {
                    int n = Integer.parseInt(in.trim());
                    long a = 0;
                    long b = 1;
                    for (int i = 0; i < n; i++) {
                        long t = (a + b) % MOD;
                        a = b;
                        b = t;
                    }
                    return a + "\n";
                }),
                "n = int(input())\na, b = 0, 1\nfor _ in range(n):\n    a, b = b, (a + b) % 1000000007\nprint(a)\n");
    }

    static Spec gridPaths() {
        return new Spec(
                "Grid Paths",
                Difficulty.HARD,
                300,
                2000,
                "A robot stands in the top-left cell of an *n* × *m* grid and may only move right or down. "
                        + "How many different paths lead to the bottom-right cell? Print the answer modulo 10⁹ + 7.",
                "One line with two integers *n* and *m* (1 ≤ *n*, *m* ≤ 10⁶).",
                "Print the number of paths modulo 10⁹ + 7.",
                tests(
                        32,
                        List.of("2 3\n"),
                        9,
                        r -> (1 + r.nextInt(1_000_000)) + " " + (1 + r.nextInt(1_000_000)) + "\n",
                        in -> {
                            String[] p = in.trim().split("\\s+");
                            int n = Integer.parseInt(p[0]);
                            int m = Integer.parseInt(p[1]);
                            return binomial(n + m - 2, n - 1) + "\n";
                        }),
                """
                n, m = map(int, input().split())
                M = 10**9 + 7
                k, r = n - 1, n + m - 2
                num = den = 1
                for i in range(k):
                    num = num * (r - i) % M
                    den = den * (i + 1) % M
                print(num * pow(den, M - 2, M) % M)
                """);
    }

    private static long binomial(int n, int k) {
        long num = 1;
        long den = 1;
        for (int i = 0; i < k; i++) {
            num = num * (n - i) % MOD;
            den = den * (i + 1) % MOD;
        }
        return num * modPow(den, MOD - 2) % MOD;
    }

    private static long modPow(long base, long exp) {
        long result = 1;
        base %= MOD;
        while (exp > 0) {
            if ((exp & 1) == 1) {
                result = result * base % MOD;
            }
            base = base * base % MOD;
            exp >>= 1;
        }
        return result;
    }
}
