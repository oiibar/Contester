package com.contester.auth;

import com.contester.auth.AuthDtos.UpdateProfileRequest;
import com.contester.common.error.ApiException;
import com.contester.user.User;
import com.contester.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Changes the caller makes to their own account. */
@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SessionService sessions;

    public AccountService(UserRepository users, PasswordEncoder encoder, SessionService sessions) {
        this.users = users;
        this.encoder = encoder;
        this.sessions = sessions;
    }

    @Transactional(readOnly = true)
    public User get(long userId) {
        return users.findById(userId).orElseThrow(() -> ApiException.unauthorized("Authentication required"));
    }

    /** Applies the fields that are present; blank optional text clears the field. */
    @Transactional
    public User updateProfile(long userId, UpdateProfileRequest request) {
        User user = get(userId);
        if (request.username() != null) {
            boolean renamed = !request.username().equalsIgnoreCase(user.getUsername());
            if (renamed && users.existsByUsernameIgnoreCase(request.username())) {
                throw ApiException.conflict("This username is taken");
            }
            user.setUsername(request.username());
        }
        if (request.firstName() != null) user.setFirstName(blankToNull(request.firstName()));
        if (request.lastName() != null) user.setLastName(blankToNull(request.lastName()));
        if (request.bio() != null) user.setBio(blankToNull(request.bio()));
        if (request.country() != null) user.setCountry(blankToNull(request.country()));
        return users.saveAndFlush(user);
    }

    /** Requires the current password and signs out every other session. */
    @Transactional
    public void changePassword(long userId, String currentPassword, String newPassword, String keepSessionId) {
        User user = get(userId);
        if (!encoder.matches(currentPassword, user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        user.setPasswordHash(encoder.encode(newPassword));
        sessions.revokeAll(userId, keepSessionId);
        log.info("Password changed for user {}", userId);
    }

    /**
     * Deletes the account. Submissions, registrations, comments and tokens are removed by
     * {@code ON DELETE CASCADE}; contests the user created stay (creator set to null).
     */
    @Transactional
    public void deleteAccount(long userId, String password) {
        User user = get(userId);
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw ApiException.badRequest("Password is incorrect");
        }
        users.delete(user);
        sessions.revokeAll(userId, null);
        log.info("User {} deleted their account", userId);
    }

    private static String blankToNull(String value) {
        return value.isBlank() ? null : value.trim();
    }
}
