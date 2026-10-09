package com.team2c.forklore.auth;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.sql.Connection;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Runs the login flow against the real MySQL from docker-compose instead of H2.
 *
 * <p>The test is skipped unless the {@code DB_URL} environment variable is set, so a plain
 * {@code ./gradlew test} still works without MySQL. To run it:
 *
 * <pre>{@code
 * docker compose up -d db
 * DB_URL=jdbc:mysql://localhost:3306/forklore DB_USER=... DB_PASSWORD=... ./gradlew test
 * }</pre>
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("mysql")
@EnabledIfEnvironmentVariable(named = "DB_URL", matches = ".+")
// Each test's data is rolled back, so the real database stays clean.
@Transactional
class MySqlLoginIntegrationTest {

    private static final String LOGIN_URL = "/api/auth/login";
    private static final String PASSWORD = "pw-12345";

    @Autowired
    private DataSource dataSource;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder encoder;

    /** Hibernate's connection points at a MySQL server, not at H2. */
    @Test
    void hibernateIsConnectedToMySql() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            String product = connection.getMetaData().getDatabaseProductName();

            assertTrue(product.toLowerCase().contains("mysql"));
        }
    }

    /** A user stored in MySQL can log in with the right password and not with a wrong one. */
    @Test
    void loginChecksCredentialsStoredInMySql() throws Exception {
        String username = "it-" + UUID.randomUUID().toString().substring(0, 8);
        String email = username + "@example.com";
        String passwordHash = encoder.encode(PASSWORD);
        users.saveAndFlush(new User(username, email, passwordHash));

        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(username, PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username));

        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(username, "nope")))
                .andExpect(status().isUnauthorized());

        assertTrue(users.findByUsername(username).isPresent());
    }

    private String loginJson(String username, String password) {
        return "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password);
    }
}