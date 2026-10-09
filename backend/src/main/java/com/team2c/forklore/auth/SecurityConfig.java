package com.team2c.forklore.auth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Spring configuration for password handling.
 *
 * <p>Passwords are never stored as plain text. This class provides the encoder that turns a
 * password into a one-way hash when a user is created, and that checks a login attempt against
 * the stored hash.
 */
@Configuration
public class SecurityConfig {

    /**
     * Creates the shared password encoder. Spring calls this once at startup and injects the
     * result wherever a {@link PasswordEncoder} is needed, such as in {@link AuthController}.
     *
     * <p>BCrypt adds a random salt to every hash, so two users with the same password get
     * different hashes, and it is deliberately slow to make guessing attacks expensive.
     *
     * @return a BCrypt password encoder
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}