package com.contester.auth;

import com.contester.auth.AuthDtos.CurrentUserResponse;
import com.contester.auth.AuthDtos.ForgotPasswordRequest;
import com.contester.auth.AuthDtos.LoginRequest;
import com.contester.auth.AuthDtos.RegisterRequest;
import com.contester.auth.AuthDtos.ResetPasswordRequest;
import com.contester.auth.AuthDtos.TokenRequest;
import com.contester.common.ratelimit.RateLimiter;
import com.contester.config.AppProperties;
import com.contester.user.User;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Auth")
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;
    private final AccountService accounts;
    private final SessionService sessions;
    private final RateLimiter rateLimiter;
    private final AppProperties.RateLimits limits;

    public AuthController(
            AuthService auth,
            AccountService accounts,
            SessionService sessions,
            RateLimiter rateLimiter,
            AppProperties properties) {
        this.auth = auth;
        this.accounts = accounts;
        this.sessions = sessions;
        this.rateLimiter = rateLimiter;
        this.limits = properties.rateLimits();
    }

    /** Touching the deferred token makes Spring Security write the {@code XSRF-TOKEN} cookie. */
    @GetMapping("/csrf")
    public ResponseEntity<Void> csrf(CsrfToken token) {
        token.getToken();
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public CurrentUserResponse register(
            @Valid @RequestBody RegisterRequest body, HttpServletRequest request, HttpServletResponse response) {
        rateLimiter.consume("register", request.getRemoteAddr(), limits.registerPerHour(), Duration.ofHours(1));
        User user = auth.register(body);
        sessions.login(new AppPrincipal(user.getId(), user.getRole()), request, response);
        return CurrentUserResponse.of(user);
    }

    @PostMapping("/login")
    public CurrentUserResponse login(
            @Valid @RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
        rateLimiter.consume("login", request.getRemoteAddr(), limits.loginPerMinute(), Duration.ofMinutes(1));
        User user = auth.authenticate(body.email(), body.password());
        sessions.login(new AppPrincipal(user.getId(), user.getRole()), request, response);
        return CurrentUserResponse.of(user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        sessions.logout(request);
    }

    @PostMapping("/logout-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logoutAll(HttpServletRequest request) {
        long userId = CurrentUser.required().id();
        sessions.revokeAll(userId, null);
        sessions.logout(request);
    }

    @GetMapping("/me")
    public CurrentUserResponse me() {
        return CurrentUserResponse.of(accounts.get(CurrentUser.required().id()));
    }

    @PostMapping("/verify-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyEmail(@Valid @RequestBody TokenRequest body) {
        auth.verifyEmail(body.token());
    }

    @PostMapping("/verify-email/resend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resendVerification() {
        long userId = CurrentUser.required().id();
        rateLimiter.consume("verify-resend", Long.toString(userId), limits.passwordResetPerHour(), Duration.ofHours(1));
        auth.resendVerification(userId);
    }

    @PostMapping("/password/forgot")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest body, HttpServletRequest request) {
        rateLimiter.consume(
                "password-forgot", request.getRemoteAddr(), limits.passwordResetPerHour(), Duration.ofHours(1));
        auth.forgotPassword(body.email());
    }

    @PostMapping("/password/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest body, HttpServletRequest request) {
        rateLimiter.consume("password-reset", request.getRemoteAddr(), limits.loginPerMinute(), Duration.ofMinutes(1));
        auth.resetPassword(body.token(), body.password());
    }
}
