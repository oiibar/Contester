package com.contester.judge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.contester.common.error.ApiException;
import org.junit.jupiter.api.Test;

class LanguageTest {

    @Test
    void lookupById() {
        assertThat(Language.fromId("cpp")).isEqualTo(Language.CPP);
        assertThatThrownBy(() -> Language.fromId("C++")).isInstanceOf(ApiException.class);
    }

    @Test
    void javaGetsTheDocumentedTimeAllowance() {
        assertThat(Language.PYTHON.cpuLimitMs(1000)).isEqualTo(1000);
        assertThat(Language.JAVA.cpuLimitMs(1000)).isEqualTo(5000);
    }

    @Test
    void javascriptTemplateKeepsItsRegexBackslash() {
        // In a Java text block "\s" is an escape for a space; the template needs a literal \s.
        assertThat(Language.JAVASCRIPT.template()).contains("split(/\\s+/)");
    }
}
