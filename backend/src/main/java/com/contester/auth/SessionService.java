package com.contester.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;

/** Starts, ends and revokes server-side sessions. */
@Service
public class SessionService {

    private final SecurityContextRepository contextRepository;
    /** Absent when the application runs without a web server (the one-off seeding job). */
    private final ObjectProvider<FindByIndexNameSessionRepository<? extends Session>> sessions;

    public SessionService(
            SecurityContextRepository contextRepository,
            ObjectProvider<FindByIndexNameSessionRepository<? extends Session>> sessions) {
        this.contextRepository = contextRepository;
        this.sessions = sessions;
    }

    /** Authenticates the current request and stores the identity in a fresh session ID. */
    public void login(AppPrincipal principal, HttpServletRequest request, HttpServletResponse response) {
        request.getSession(true);
        // Session fixation protection: never keep a session ID issued before login.
        request.changeSessionId();
        var authentication = UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name())));
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
    }

    public void logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
    }

    /** Deletes every session of the user except {@code keepSessionId} (may be null). */
    public void revokeAll(long userId, String keepSessionId) {
        FindByIndexNameSessionRepository<? extends Session> repository = sessions.getObject();
        repository.findByPrincipalName(Long.toString(userId)).keySet().stream()
                .filter(id -> !id.equals(keepSessionId))
                .forEach(repository::deleteById);
    }

    public static String currentSessionId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        return session == null ? null : session.getId();
    }
}
