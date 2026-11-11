package com.contester.config;

import com.contester.common.error.GlobalExceptionHandler;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfException;
import tools.jackson.databind.ObjectMapper;

/**
 * Deny-by-default access rules. Sessions are server-side (Spring Session JDBC) and identified by
 * an HttpOnly cookie; CSRF uses the double-submit cookie pattern for SPAs (XSRF-TOKEN cookie,
 * X-XSRF-TOKEN header). Ownership rules (e.g. "only your own submissions") are enforced in the
 * services, which return 404 for resources the caller may not see.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String API = "/api/v1";

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper mapper) throws Exception {
        http.csrf(csrf -> csrf.spa())
                .cors(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .anonymous(anonymous -> {})
                .securityContext(context -> context.securityContextRepository(securityContextRepository()))
                .sessionManagement(session -> session.sessionFixation(fixation -> fixation.changeSessionId()))
                .authorizeHttpRequests(auth -> auth
                        // Operations
                        .requestMatchers("/actuator/health/**", "/actuator/health", "/actuator/info")
                        .permitAll()
                        // Only reachable on the internal network; the public proxies return 404.
                        .requestMatchers("/actuator/prometheus")
                        .permitAll()
                        // Swagger UI (only when SWAGGER_ENABLED): /api/docs redirects to its assets
                        // under /api/swagger-ui.
                        .requestMatchers("/api/docs", "/api/docs/**", "/api/swagger-ui/**")
                        .permitAll()
                        // Authentication
                        .requestMatchers(HttpMethod.GET, API + "/auth/csrf")
                        .permitAll()
                        .requestMatchers(
                                HttpMethod.POST,
                                API + "/auth/register",
                                API + "/auth/login",
                                API + "/auth/verify-email",
                                API + "/auth/password/forgot",
                                API + "/auth/password/reset")
                        .permitAll()
                        // Public read-only catalogue
                        .requestMatchers(
                                HttpMethod.GET,
                                API + "/contests",
                                API + "/contests/*",
                                API + "/contests/*/standings",
                                API + "/problems/*",
                                API + "/problems/*/comments",
                                API + "/users/*",
                                API + "/users/*/activity",
                                API + "/leaderboard",
                                API + "/languages")
                        .permitAll()
                        // Administration
                        .requestMatchers(API + "/admin/**")
                        .hasRole("ADMIN")
                        // Everything else under the API needs a session
                        .requestMatchers(API + "/**")
                        .authenticated()
                        .anyRequest()
                        .denyAll())
                .exceptionHandling(errors -> errors.authenticationEntryPoint((request, response, ex) ->
                                write(response, mapper, HttpStatus.UNAUTHORIZED, "Authentication required"))
                        .accessDeniedHandler((request, response, ex) -> write(
                                response,
                                mapper,
                                HttpStatus.FORBIDDEN,
                                ex instanceof CsrfException
                                        ? "Missing or invalid CSRF token. Reload the page and try again."
                                        : "You are not allowed to do this")));
        return http.build();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    /** Argon2id with Spring Security's recommended parameters (m=16 MiB, t=2, p=1). */
    @Bean
    PasswordEncoder passwordEncoder() {
        return Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    private static void write(HttpServletResponse response, ObjectMapper mapper, HttpStatus status, String detail)
            throws IOException {
        ProblemDetail body = GlobalExceptionHandler.problem(status, detail);
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getOutputStream(), body);
    }
}
