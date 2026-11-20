package com.team2c.forklore.auth;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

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
     * Configures stateless bearer-token authentication. Account registration, login, API docs,
     * and the health endpoint remain public; other requests require a valid JWT.
     *
     * @param http the HTTP security configuration
     * @return the application's security filter chain
     * @throws Exception if the security configuration cannot be built
     */
    @Bean
        public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                // Requests authenticate with an Authorization bearer header, not a session cookie.
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/users")
                        .permitAll()
                        // Not public: CollabInternalController requires the X-Internal-Secret header.
                        .requestMatchers("/internal/collab/**")
                        .permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html",
                                "/actuator/health", "/actuator/health/**")
                        .permitAll()
                        .anyRequest().authenticated())
                // Spring validates the bearer token and exposes its claims as the Jwt principal.
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .jwt(Customizer.withDefaults()))
                .build();
        }

    /**
     * Configures browser access to the API from the comma-separated allowed frontend origins.
     *
     * @param allowedOrigins comma-separated list of exact frontend origins
     * @return the CORS configuration source
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${forklore.cors.allowed-origins}") String allowedOrigins) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        configuration.setAllowCredentials(false);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }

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