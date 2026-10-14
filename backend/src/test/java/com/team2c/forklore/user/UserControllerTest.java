package com.team2c.forklore.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests {@code GET /api/users} and {@code POST /api/users} through the full stack on in-memory
 * H2. Data is rolled back after each test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserControllerTest {

    private static final String USERS_URL = "/api/users";
    private static final String LOGIN_URL = "/api/auth/login";
    private static final String PASSWORD = "pw-12345";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder encoder;

    // ---- GET /api/users ----

    /** Every saved user is returned, and the password hash is never exposed. */
    @Test
    void returnsAllUsersWithoutPasswordHash() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));
        users.save(new User("bob", "bob@example.com", "secret-hash"));

        mockMvc.perform(get(USERS_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.username=='alice')].email").value("alice@example.com"))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$[0].password_hash").doesNotExist());
    }

    /** The password hash never appears anywhere in the response body, under any field name. */
    @Test
    void responseBodyNeverContainsTheHash() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));
        users.save(new User("bob", "bob@example.com", "secret-hash"));

        String body = mockMvc.perform(get(USERS_URL))
                .andReturn().getResponse().getContentAsString();

        assertFalse(body.contains("secret-hash"));
    }

    /** With no users the response is an empty list, not an error. */
    @Test
    void returnsEmptyListWhenNoUsers() throws Exception {
        mockMvc.perform(get(USERS_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Each user in the response has an id, a username, and an email. */
    @Test
    void eachUserHasIdUsernameAndEmail() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));

        mockMvc.perform(get(USERS_URL))
                .andExpect(jsonPath("$[0].id").isNumber())
                .andExpect(jsonPath("$[0].username").value("alice"))
                .andExpect(jsonPath("$[0].email").value("alice@example.com"));
    }

    // ---- POST /api/users: success ----

    /** A valid request creates the user and returns 201 with the new id, username, and email. */
    @Test
    void createsUserAndReturnsCreated() throws Exception {
        create(createJson("grace", "grace@example.com", PASSWORD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.username").value("grace"))
                .andExpect(jsonPath("$.email").value("grace@example.com"));

        assertTrue(users.findByUsername("grace").isPresent());
    }

    /** The response never includes the plain password or any hash of it. */
    @Test
    void createResponseNeverContainsPasswordOrHash() throws Exception {
        String body = create(createJson("grace", "grace@example.com", PASSWORD))
                .andReturn().getResponse().getContentAsString();

        String storedHash = users.findByUsername("grace").orElseThrow().getPasswordHash();
        assertFalse(body.contains(PASSWORD));
        assertFalse(body.contains(storedHash));
        assertFalse(body.contains("password"));
    }

    /** The stored password is a hash that matches the original, not the plain text. */
    @Test
    void storesPasswordAsHash() throws Exception {
        create(createJson("grace", "grace@example.com", PASSWORD))
                .andExpect(status().isCreated());

        String storedHash = users.findByUsername("grace").orElseThrow().getPasswordHash();
        assertNotEquals(PASSWORD, storedHash);
        assertTrue(encoder.matches(PASSWORD, storedHash));
    }

    /** Spaces around the username and email are removed before the user is saved. */
    @Test
    void trimsWhitespaceAroundUsernameAndEmail() throws Exception {
        create(createJson("  heidi  ", "  heidi@example.com  ", PASSWORD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("heidi"))
                .andExpect(jsonPath("$.email").value("heidi@example.com"));

        assertTrue(users.findByUsername("heidi").isPresent());
    }

    /** A user created through the API appears in the list of all users. */
    @Test
    void createdUserAppearsInList() throws Exception {
        create(createJson("grace", "grace@example.com", PASSWORD))
                .andExpect(status().isCreated());

        mockMvc.perform(get(USERS_URL))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("grace"));
    }

    /** A user created through the API can log in with the password they registered with. */
    @Test
    void createdUserCanLogIn() throws Exception {
        create(createJson("ivan", "ivan@example.com", PASSWORD))
                .andExpect(status().isCreated());

        mockMvc.perform(post(LOGIN_URL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"ivan\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ivan"));
    }

    // ---- POST /api/users: duplicates ----

    /** A username that is already taken returns 409. */
    @Test
    void rejectsDuplicateUsername() throws Exception {
        users.save(new User("alice", "alice@example.com", "hash"));

        create(createJson("alice", "other@example.com", PASSWORD))
                .andExpect(status().isConflict());
    }

    /** A username that differs only in upper and lower case is also taken. */
    @Test
    void rejectsDuplicateUsernameWithDifferentCase() throws Exception {
        users.save(new User("alice", "alice@example.com", "hash"));

        create(createJson("ALICE", "other@example.com", PASSWORD))
                .andExpect(status().isConflict());
    }

    /** An email address that is already taken returns 409. */
    @Test
    void rejectsDuplicateEmail() throws Exception {
        users.save(new User("alice", "alice@example.com", "hash"));

        create(createJson("someone-else", "alice@example.com", PASSWORD))
                .andExpect(status().isConflict());
    }

    /** An email address that differs only in upper and lower case is also taken. */
    @Test
    void rejectsDuplicateEmailWithDifferentCase() throws Exception {
        users.save(new User("alice", "alice@example.com", "hash"));

        create(createJson("someone-else", "ALICE@example.com", PASSWORD))
                .andExpect(status().isConflict());
    }

    // ---- POST /api/users: invalid input ----

    /** A request with no username returns 400. */
    @Test
    void rejectsMissingUsername() throws Exception {
        create(createJson(null, "grace@example.com", PASSWORD))
                .andExpect(status().isBadRequest());
    }

    /** A request with no email returns 400. */
    @Test
    void rejectsMissingEmail() throws Exception {
        create(createJson("grace", null, PASSWORD))
                .andExpect(status().isBadRequest());
    }

    /** A request with no password returns 400. */
    @Test
    void rejectsMissingPassword() throws Exception {
        create(createJson("grace", "grace@example.com", null))
                .andExpect(status().isBadRequest());
    }

    /** A username made only of spaces counts as missing and returns 400. */
    @Test
    void rejectsBlankUsername() throws Exception {
        create(createJson("   ", "grace@example.com", PASSWORD))
                .andExpect(status().isBadRequest());
    }

    /** A password made only of spaces counts as missing and returns 400. */
    @Test
    void rejectsBlankPassword() throws Exception {
        create(createJson("grace", "grace@example.com", "   "))
                .andExpect(status().isBadRequest());
    }

    /** A username longer than the 50-character column limit returns 400. */
    @Test
    void rejectsUsernameOverMaximumLength() throws Exception {
        create(createJson("a".repeat(51), "long@example.com", PASSWORD))
                .andExpect(status().isBadRequest());
    }

    /** An email longer than the 255-character column limit returns 400. */
    @Test
    void rejectsEmailOverMaximumLength() throws Exception {
        String longEmail = "a".repeat(250) + "@example.com";

        create(createJson("grace", longEmail, PASSWORD))
                .andExpect(status().isBadRequest());
    }

    /** A body that is not valid JSON returns 400. */
    @Test
    void rejectsMalformedJson() throws Exception {
        create("{not valid json")
                .andExpect(status().isBadRequest());
    }

    /** A rejected request does not leave a user behind in the database. */
    @Test
    void rejectedRequestDoesNotSaveUser() throws Exception {
        create(createJson("   ", "grace@example.com", PASSWORD))
                .andExpect(status().isBadRequest());

        assertEquals(0, users.count());
    }

    /** Sends a POST to the create-user endpoint with the given JSON body. */
    private ResultActions create(String json) throws Exception {
        return mockMvc.perform(post(USERS_URL)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    /** Builds the JSON body for creating a user. A null value is sent as JSON null. */
    private String createJson(String username, String email, String password) {
        return "{\"username\":%s,\"email\":%s,\"password\":%s}"
                .formatted(quote(username), quote(email), quote(password));
    }

    private String quote(String value) {
        return value == null ? "null" : "\"" + value + "\"";
    }
}