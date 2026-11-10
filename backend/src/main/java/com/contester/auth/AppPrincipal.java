package com.contester.auth;

import com.contester.user.Role;
import java.io.Serializable;
import org.springframework.security.core.AuthenticatedPrincipal;

/**
 * The authenticated user as stored in the server-side session. It holds only the ID and role, so
 * nothing sensitive is serialised into the session table. {@link #getName()} is the user ID, which
 * Spring Session indexes to find (and revoke) all sessions of one user.
 */
public record AppPrincipal(long id, Role role) implements AuthenticatedPrincipal, Serializable {

    @Override
    public String getName() {
        return Long.toString(id);
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
