package com.contester.auth;

import com.contester.user.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** Request and response bodies for authentication and the account endpoints. */
public final class AuthDtos {

    private AuthDtos() {}

    public static final String USERNAME_PATTERN = "^[A-Za-z0-9_]{3,20}$";
    public static final String USERNAME_MESSAGE = "must be 3-20 letters, digits or underscores";
    /** 8-128 characters containing at least one letter and one digit. */
    public static final String PASSWORD_PATTERN = "^(?=.*[A-Za-z])(?=.*\\d).{8,128}$";

    public static final String PASSWORD_MESSAGE = "must be 8-128 characters with a letter and a digit";

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,

            @NotBlank @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE)
            String username,

            @NotBlank @Pattern(regexp = PASSWORD_PATTERN, message = PASSWORD_MESSAGE)
            String password) {}

    public record LoginRequest(
            @NotBlank @Size(max = 254) String email,
            @NotBlank @Size(max = 128) String password) {}

    public record TokenRequest(@NotBlank @Size(max = 128) String token) {}

    public record ForgotPasswordRequest(
            @NotBlank @Email @Size(max = 254) String email) {}

    public record ResetPasswordRequest(
            @NotBlank @Size(max = 128) String token,

            @NotBlank @Pattern(regexp = PASSWORD_PATTERN, message = PASSWORD_MESSAGE)
            String password) {}

    public record UpdateProfileRequest(
            @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE)
            String username,

            @Size(max = 50) String firstName,
            @Size(max = 50) String lastName,
            @Size(max = 500) String bio,

            @Pattern(regexp = "^[A-Z]{2}$", message = "must be an ISO 3166-1 alpha-2 code")
            String country) {}

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 128) String currentPassword,

            @NotBlank @Pattern(regexp = PASSWORD_PATTERN, message = PASSWORD_MESSAGE)
            String newPassword) {}

    public record DeleteAccountRequest(
            @NotBlank @Size(max = 128) String password) {}

    public record CurrentUserResponse(
            long id,
            String email,
            String username,
            String role,
            String firstName,
            String lastName,
            String bio,
            String country,
            boolean emailVerified,
            Instant createdAt) {

        public static CurrentUserResponse of(User user) {
            return new CurrentUserResponse(
                    user.getId(),
                    user.getEmail(),
                    user.getUsername(),
                    user.getRole().name(),
                    user.getFirstName(),
                    user.getLastName(),
                    user.getBio(),
                    user.getCountry(),
                    user.getEmailVerifiedAt() != null,
                    user.getCreatedAt());
        }
    }
}
