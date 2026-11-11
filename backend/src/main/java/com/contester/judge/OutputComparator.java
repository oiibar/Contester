package com.contester.judge;

import java.util.ArrayList;
import java.util.List;

/**
 * Compares program output with the expected answer, ignoring trailing whitespace on each line,
 * trailing blank lines and the difference between {@code \r\n} and {@code \n}.
 */
public final class OutputComparator {

    private OutputComparator() {}

    public static boolean matches(String expected, String actual) {
        return normalise(expected).equals(normalise(actual));
    }

    static List<String> normalise(String text) {
        List<String> lines = new ArrayList<>();
        for (String line : (text == null ? "" : text).split("\r?\n", -1)) {
            lines.add(line.stripTrailing());
        }
        while (!lines.isEmpty() && lines.getLast().isEmpty()) {
            lines.removeLast();
        }
        return lines;
    }
}
