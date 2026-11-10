package com.contester.judge;

import com.contester.config.AppProperties;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.boot.health.contributor.AbstractHealthIndicator;
import org.springframework.boot.health.contributor.Health;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Reports whether Piston is reachable and has every runtime in {@link Language} installed. Part of
 * the aggregate {@code /actuator/health} but not of readiness: the API keeps serving pages while
 * judging is down, and submissions wait in the queue.
 */
@Component("piston")
public class PistonHealthIndicator extends AbstractHealthIndicator {

    private final RestClient client;

    public PistonHealthIndicator(RestClient.Builder builder, AppProperties properties) {
        super("Piston health check failed");
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                // Piston rejects the h2c upgrade request the JDK client sends by default.
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(2))
                .build());
        factory.setReadTimeout(Duration.ofSeconds(3));
        this.client = builder.baseUrl(properties.judge().pistonUrl().replaceAll("/+$", ""))
                .requestFactory(factory)
                .build();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Runtime(String language, String version) {}

    @Override
    protected void doHealthCheck(Health.Builder builder) {
        Runtime[] runtimes = client.get().uri("/api/v2/runtimes").retrieve().body(Runtime[].class);
        Set<String> installed = Arrays.stream(runtimes == null ? new Runtime[0] : runtimes)
                .map(r -> r.language() + "@" + r.version())
                .collect(Collectors.toSet());
        List<String> missing = Arrays.stream(Language.values())
                .map(l -> l.pistonLanguage() + "@" + l.pistonVersion())
                .filter(key -> !installed.contains(key))
                .toList();
        if (missing.isEmpty()) {
            builder.up().withDetail("runtimes", installed.size());
        } else {
            builder.down().withDetail("missingRuntimes", missing);
        }
    }
}
