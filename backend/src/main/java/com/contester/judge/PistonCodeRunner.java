package com.contester.judge;

import com.contester.config.AppProperties;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * {@link CodeRunner} backed by a self-hosted <a href="https://github.com/engineer-man/piston">Piston</a>
 * instance. Piston isolates each run (separate user, cgroup limits, no network) and reports a
 * status code that this class maps to verdicts.
 */
@Component
public class PistonCodeRunner implements CodeRunner {

    /** Output beyond this is cut off before it reaches the database or the client. */
    static final int MAX_OUTPUT_CHARS = 64 * 1024;

    private static final int COMPILE_TIMEOUT_MS = 15_000;

    private final RestClient client;

    public PistonCodeRunner(RestClient.Builder builder, AppProperties properties) {
        AppProperties.Judge judge = properties.judge();
        HttpClient http = HttpClient.newBuilder()
                // Piston rejects the h2c upgrade request the JDK client sends by default.
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(judge.requestTimeout());
        this.client = builder.baseUrl(judge.pistonUrl().replaceAll("/+$", ""))
                .requestFactory(factory)
                .build();
    }

    @Override
    public RunOutcome run(Language language, String sourceCode, String stdin, int timeLimitMs, int memoryLimitMb) {
        var request = new ExecuteRequest(
                language.pistonLanguage(),
                language.pistonVersion(),
                List.of(new SourceFile(language.fileName(), sourceCode)),
                stdin == null ? "" : stdin,
                COMPILE_TIMEOUT_MS,
                // Wall clock gets headroom for I/O and process start; CPU time is the real limit.
                language.cpuLimitMs(timeLimitMs) * 2 + 1000,
                COMPILE_TIMEOUT_MS,
                language.cpuLimitMs(timeLimitMs),
                (long) memoryLimitMb * 1024 * 1024);
        ExecuteResponse response;
        try {
            response = client.post()
                    .uri("/api/v2/execute")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(ExecuteResponse.class);
        } catch (RestClientResponseException e) {
            // Piston explains rejected requests (for example limits above its configuration) in the body.
            throw new JudgeUnavailableException(
                    "Piston returned " + e.getStatusCode().value() + ": " + e.getResponseBodyAsString(), e);
        } catch (RestClientException e) {
            throw new JudgeUnavailableException("Piston request failed: " + e.getMessage(), e);
        }
        if (response == null || response.run() == null) {
            throw new JudgeUnavailableException("Piston returned no run result");
        }
        return map(response, language.cpuLimitMs(timeLimitMs), memoryLimitMb);
    }

    static RunOutcome map(ExecuteResponse response, int timeLimitMs, int memoryLimitMb) {
        Stage compile = response.compile();
        if (compile != null && (compile.status() != null || (compile.code() != null && compile.code() != 0))) {
            if ("XX".equals(compile.status())) {
                throw new JudgeUnavailableException("Piston internal error while compiling: " + compile.message());
            }
            String output = truncate(compile.output());
            if ("TO".equals(compile.status())) {
                output = (output.isEmpty() ? "" : output + "\n") + "Compilation timed out";
            }
            return new RunOutcome(RunStatus.COMPILATION_ERROR, "", "", output, compile.code(), null);
        }

        Stage run = response.run();
        if ("XX".equals(run.status())) {
            throw new JudgeUnavailableException("Piston internal error: " + run.message());
        }
        Integer timeMs = run.cpuTime();
        String stdout = truncate(run.stdout());
        String stderr = truncate(run.stderr());
        RunStatus status;
        if ("TO".equals(run.status()) || (timeMs != null && timeMs > timeLimitMs)) {
            status = RunStatus.TIME_LIMIT_EXCEEDED;
        } else if (killed(run) && run.memory() != null && run.memory() >= memoryLimitMb * 1024L * 1024 * 9 / 10) {
            // The kernel's OOM killer ends the process with SIGKILL once it reaches the cgroup limit.
            status = RunStatus.MEMORY_LIMIT_EXCEEDED;
        } else if ("OE".equals(run.status())) {
            status = RunStatus.RUNTIME_ERROR;
            stderr = stderr.isEmpty() ? "Output limit exceeded" : stderr + "\nOutput limit exceeded";
        } else if (run.status() != null || (run.code() != null && run.code() != 0) || run.signal() != null) {
            status = RunStatus.RUNTIME_ERROR;
        } else {
            status = RunStatus.OK;
        }
        return new RunOutcome(status, stdout, stderr, null, run.code(), timeMs);
    }

    private static boolean killed(Stage run) {
        return "SIGKILL".equals(run.signal()) || Integer.valueOf(137).equals(run.code());
    }

    static String truncate(String text) {
        if (text == null) {
            return "";
        }
        return text.length() <= MAX_OUTPUT_CHARS ? text : text.substring(0, MAX_OUTPUT_CHARS);
    }

    record SourceFile(String name, String content) {}

    record ExecuteRequest(
            String language,
            String version,
            List<SourceFile> files,
            String stdin,
            @JsonProperty("compile_timeout") int compileTimeout,
            @JsonProperty("run_timeout") int runTimeout,
            @JsonProperty("compile_cpu_time") int compileCpuTime,
            @JsonProperty("run_cpu_time") int runCpuTime,
            @JsonProperty("run_memory_limit") long runMemoryLimit) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    record ExecuteResponse(Stage compile, Stage run) {}

    /**
     * One Piston stage. {@code status} is null on success, otherwise {@code RE} (non-zero exit),
     * {@code SG} (signal), {@code TO} (timeout), {@code OE} (output too large) or {@code XX}
     * (Piston internal error).
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Stage(
            String stdout,
            String stderr,
            String output,
            Integer code,
            String signal,
            String status,
            String message,
            Long memory,
            @JsonProperty("cpu_time") Integer cpuTime,
            @JsonProperty("wall_time") Integer wallTime) {}
}
