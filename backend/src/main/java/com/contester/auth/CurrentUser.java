package com.contester.auth;

import com.contester.common.error.ApiException;
import java.util.Optional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** Access to the caller's identity from services and controllers. */
public final class CurrentUser {

    private CurrentUser() {}

    public static Optional<AppPrincipal> optional() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AppPrincipal principal) {
            return Optional.of(principal);
        }
        return Optional.empty();
    }

    public static AppPrincipal required() {
        return optional().orElseThrow(() -> ApiException.unauthorized("Authentication required"));
    }

    /** The caller's ID, or {@code null} for anonymous requests (used in read-model queries). */
    public static Long idOrNull() {
        return optional().map(AppPrincipal::id).orElse(null);
    }

    public static boolean isAdmin() {
        return optional().map(AppPrincipal::isAdmin).orElse(false);
    }
}
