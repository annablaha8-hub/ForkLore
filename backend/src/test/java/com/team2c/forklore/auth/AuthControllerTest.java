package com.team2c.forklore.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests the login endpoint through the full stack: Full stack: 
 * HTTP request -> controller -> repository -> Hibernate -> database.
 * This is the same request the React login screen sends.
 *
 * <p>The tests run on the in-memory H2 database configured in
 * {@code src/test/resources/application.properties}.
 */
@SpringBootTest
@AutoConfigureMockMvc
// Each test's data is rolled back, so tests do not affect one another.
@Transactional
class AuthControllerTest {

    private static final String LOGIN_URL = "/api/auth/login";
    private static final String USERNAME = "alice";
    private static final String PASSWORD = "correct-password";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder encoder;

    /** Saves a known user before every test, with the password stored as a BCrypt hash. */
    @BeforeEach
    void seedUser() {
        String passwordHash = encoder.encode(PASSWORD);
        users.save(new User(USERNAME, "alice@example.com", passwordHash));
    }

    /** The right username and password return 200 with the user's id and username. */
    @Test
    void loginSucceedsWithCorrectCredentials() throws Exception {
        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(USERNAME, PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(USERNAME))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.accessToken").isString());
    }

    /** A wrong password for an existing user returns 401. */
    @Test
    void loginFailsWithWrongPassword() throws Exception {
        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(USERNAME, "wrong-password")))
                .andExpect(status().isUnauthorized());
    }

    /** An unknown username also returns 401, so the response does not reveal which users exist. */
    @Test
    void loginFailsForUnknownUser() throws Exception {
        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("ghost", "whatever")))
                .andExpect(status().isUnauthorized());
    }

    /** A request with no password field is rejected as a bad request. */
    @Test
    void loginRejectsMissingFields() throws Exception {
        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"alice\"}"))
                .andExpect(status().isBadRequest());
    }

    /** The response body never includes the stored password hash. */
    @Test
    void responseNeverLeaksPasswordHash() throws Exception {
        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson(USERNAME, PASSWORD)))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    /** Builds the JSON body that the login endpoint expects. */
    private String loginJson(String username, String password) {
        return "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password);
    }
}