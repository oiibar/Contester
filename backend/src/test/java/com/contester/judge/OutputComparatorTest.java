package com.contester.judge;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class OutputComparatorTest {

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "3\\n          | 3            | true",
                "3\\n          | 3\\n\\n\\n     | true",
                "1 2\\n3\\n     | 1 2   \\n3   | true",
                "a\\r\\nb\\r\\n | a\\nb\\n       | true",
                "3\\n          | 4\\n         | false",
                "1 2\\n        | 1  2\\n       | false",
                "1\\n2\\n       | 1\\n\\n2\\n    | false",
                "''            | \\n          | true",
            })
    void comparesLineByLineIgnoringTrailingWhitespace(String expected, String actual, boolean matches) {
        assertThat(OutputComparator.matches(unescape(expected), unescape(actual)))
                .isEqualTo(matches);
    }

    private static String unescape(String s) {
        return s.replace("''", "").replace("\\r", "\r").replace("\\n", "\n");
    }
}
