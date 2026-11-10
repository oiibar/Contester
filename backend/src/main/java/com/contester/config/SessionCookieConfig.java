package com.contester.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;

/**
 * The session cookie, configured explicitly. Spring Session writes its own cookie and, on Boot 4,
 * does not pick up {@code server.servlet.session.cookie.*}; without this bean the cookie was sent
 * as {@code SESSION} without HttpOnly or SameSite (caught by {@code AuthFlowIT}).
 */
@Configuration
public class SessionCookieConfig {

    public static final String COOKIE_NAME = "CONTESTER_SESSION";

    @Bean
    CookieSerializer cookieSerializer(@Value("${server.servlet.session.cookie.secure:true}") boolean secure) {
        DefaultCookieSerializer serializer = new DefaultCookieSerializer();
        serializer.setCookieName(COOKIE_NAME);
        serializer.setCookiePath("/");
        serializer.setUseHttpOnlyCookie(true);
        serializer.setSameSite("Lax");
        serializer.setUseSecureCookie(secure);
        // The session ID is already random; base64 only made it longer.
        serializer.setUseBase64Encoding(false);
        return serializer;
    }
}
