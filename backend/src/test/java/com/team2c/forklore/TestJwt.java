package com.team2c.forklore;

import org.springframework.test.web.servlet.request.RequestPostProcessor;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

/** Helpers for requests authenticated as a specific database user in MVC tests. */
public final class TestJwt {

    private TestJwt() {
    }

    public static RequestPostProcessor asUser(Long userId) {
        return jwt().jwt(token -> token.subject(userId.toString()));
    }
}
