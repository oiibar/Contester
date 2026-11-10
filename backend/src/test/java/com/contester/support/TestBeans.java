package com.contester.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Real PostgreSQL in a container, plus fakes for the clock, the sandbox and outgoing mail. */
@TestConfiguration(proxyBeanMethods = false)
public class TestBeans {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:17-alpine");
    }

    @Bean
    @Primary
    MutableClock testClock() {
        return new MutableClock();
    }

    @Bean
    @Primary
    FakeCodeRunner fakeCodeRunner() {
        return new FakeCodeRunner();
    }

    @Bean
    @Primary
    RecordingMailService recordingMailService() {
        return new RecordingMailService();
    }
}
