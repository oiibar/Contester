package com.contester.auth;

import com.contester.auth.AuthDtos.RegisterRequest;
import com.contester.common.error.ApiException;
import com.contester.config.AppProperties;
import com.contester.mail.MailService;
import com.contester.user.User;
import com.contester.user.UserRepository;
import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Registration, credential checks, e-mail verification and password reset. */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    static final Duration VERIFY_TTL = Duration.ofHours(24);
    static final Duration RESET_TTL = Duration.ofHours(1);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final MailService mail;
    private final SessionService sessions;
    private final Clock clock;
    private final String appUrl;
    /** Hash checked when the e-mail is unknown, so response time does not reveal which accounts exist. */
    private final String dummyHash;

    public AuthService(
            UserRepository users,
            PasswordEncoder encoder,
            TokenService tokens,
            MailService mail,
            SessionService sessions,
            Clock clock,
            AppProperties properties) {
        this.users = users;
        this.encoder = encoder;
        this.tokens = tokens;
        this.mail = mail;
        this.sessions = sessions;
        this.clock = clock;
        this.appUrl = properties.url().replaceAll("/+$", "");
        this.dummyHash = encoder.encode("timing-equaliser-password-1");
    }

    public static String normaliseEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public User register(RegisterRequest request) {
        String email = normaliseEmail(request.email());
        String username = request.username().trim();
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("An account with this e-mail already exists");
        }
        if (users.existsByUsernameIgnoreCase(username)) {
            throw ApiException.conflict("This username is taken");
        }
        User user = users.saveAndFlush(new User(email, username, encoder.encode(request.password())));
        sendVerification(user);
        log.info("User {} registered", user.getId());
        return user;
    }

    /** Returns the user for valid credentials; the error never says which part was wrong. */
    @Transactional(readOnly = true)
    public User authenticate(String email, String password) {
        Optional<User> user = users.findByEmail(normaliseEmail(email));
        if (user.isEmpty()) {
            encoder.matches(password, dummyHash);
            throw ApiException.unauthorized("Email or password is incorrect");
        }
        if (!encoder.matches(password, user.get().getPasswordHash())) {
            throw ApiException.unauthorized("Email or password is incorrect");
        }
        return user.get();
    }

    @Transactional
    public void verifyEmail(String token) {
        long userId = tokens.consume(token, TokenPurpose.VERIFY_EMAIL);
        users.findById(userId).ifPresent(user -> {
            if (user.getEmailVerifiedAt() == null) {
                user.setEmailVerifiedAt(clock.instant());
            }
        });
    }

    @Transactional
    public void resendVerification(long userId) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (user.getEmailVerifiedAt() == null) {
            sendVerification(user);
        }
    }

    /** Always succeeds from the caller's point of view, so it cannot be used to probe for accounts. */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmail(normaliseEmail(email)).ifPresent(user -> {
            String token = tokens.issue(user.getId(), TokenPurpose.RESET_PASSWORD, RESET_TTL);
            mail.send(user.getEmail(), "Reset your Contester password", """
                    Someone asked to reset the password for your Contester account.

                    Choose a new password here (the link works once, for one hour):
                    %s/reset-password?token=%s

                    If this was not you, ignore this e-mail; your password stays the same.
                    """.formatted(appUrl, token));
        });
    }

    /** Sets a new password and signs the user out everywhere. */
    @Transactional
    public void resetPassword(String token, String newPassword) {
        long userId = tokens.consume(token, TokenPurpose.RESET_PASSWORD);
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        user.setPasswordHash(encoder.encode(newPassword));
        // A reset link proves control of the inbox, so the address counts as verified.
        if (user.getEmailVerifiedAt() == null) {
            user.setEmailVerifiedAt(clock.instant());
        }
        sessions.revokeAll(userId, null);
        log.info("Password reset for user {}", userId);
    }

    private void sendVerification(User user) {
        String token = tokens.issue(user.getId(), TokenPurpose.VERIFY_EMAIL, VERIFY_TTL);
        mail.send(
                user.getEmail(), "Confirm your e-mail for Contester", """
                Welcome to Contester, %s!

                Confirm your e-mail address (the link works once, for 24 hours):
                %s/verify-email?token=%s
                """.formatted(user.getUsername(), appUrl, token));
    }
}
