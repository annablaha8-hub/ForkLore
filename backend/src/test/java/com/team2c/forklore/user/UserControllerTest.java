package com.team2c.forklore.user;

import com.team2c.forklore.TestJwt;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests {@code GET /api/users}, {@code POST /api/users},
 * {@code PUT /api/users/{id}/password} and {@code PUT /api/users/{id}/username} through the
 * full stack on in-memory H2. Data is rolled back after each test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@WithMockUser
@Transactional
class UserControllerTest {

    private static final String USERS_URL = "/api/users";
    private static final String LOGIN_URL = "/api/auth/login";
    private static final String PASSWORD = "pw-12345";
    private static final String NEW_PASSWORD = "new-pw-67890";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder encoder;

    @Autowired
    private EntityManager entityManager;

    // ---- GET /api/users ----

    /** Every saved user is returned, and the password hash is never exposed. */
    @Test
    void returnsAllUsersWithoutPasswordHash() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));
        users.save(new User("bob", "bob@example.com", "secret-hash"));

        mockMvc.perform(get(USERS_URL).with(TestJwt.asUser(1L)))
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

        String body = mockMvc.perform(get(USERS_URL).with(TestJwt.asUser(1L)))
                .andReturn().getResponse().getContentAsString();

        assertFalse(body.contains("secret-hash"));
    }

    /** With no users the response is an empty list, not an error. */
    @Test
    void returnsEmptyListWhenNoUsers() throws Exception {
        mockMvc.perform(get(USERS_URL).with(TestJwt.asUser(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Each user in the response has an id, a username, and an email. */
    @Test
    void eachUserHasIdUsernameAndEmail() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));

        mockMvc.perform(get(USERS_URL).with(TestJwt.asUser(1L)))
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

        mockMvc.perform(get(USERS_URL).with(TestJwt.asUser(1L)))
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

    // ---- PUT /api/users/{id}/password ----

    /** The right current password changes the stored hash and returns 204. */
    @Test
    void changesPassword() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), PASSWORD, NEW_PASSWORD)
                .andExpect(status().isNoContent());

        String storedHash = users.findById(alice.getId()).orElseThrow().getPasswordHash();
        assertTrue(encoder.matches(NEW_PASSWORD, storedHash));
        assertFalse(encoder.matches(PASSWORD, storedHash));
    }

    /** After a change, login works with the new password and fails with the old one. */
    @Test
    void loginUsesNewPasswordAfterChange() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), PASSWORD, NEW_PASSWORD)
                .andExpect(status().isNoContent());

        login("alice", NEW_PASSWORD).andExpect(status().isOk());
        login("alice", PASSWORD).andExpect(status().isUnauthorized());
    }

    /** A wrong current password returns 401 and leaves the password unchanged. */
    @Test
    void changePasswordRejectsWrongCurrentPassword() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), "not-the-password", NEW_PASSWORD)
                .andExpect(status().isUnauthorized());

        String storedHash = users.findById(alice.getId()).orElseThrow().getPasswordHash();
        assertTrue(encoder.matches(PASSWORD, storedHash));
    }

    /** An unknown user id returns 404. */
    @Test
    void changePasswordReturns404ForUnknownUser() throws Exception {
        changePassword(999999L, PASSWORD, NEW_PASSWORD)
                .andExpect(status().isNotFound());
    }

    /** A missing or blank current or new password returns 400. */
    @Test
    void changePasswordRejectsMissingOrBlankFields() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), null, NEW_PASSWORD)
                .andExpect(status().isBadRequest());
        changePassword(alice.getId(), PASSWORD, null)
                .andExpect(status().isBadRequest());
        changePassword(alice.getId(), PASSWORD, "   ")
                .andExpect(status().isBadRequest());
    }

    /** Reusing the current password as the new one returns 400. */
    @Test
    void changePasswordRejectsNewPasswordSameAsCurrent() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), PASSWORD, PASSWORD)
                .andExpect(status().isBadRequest());
    }

    /** A new password over BCrypt's 72-character limit returns 400. */
    @Test
    void changePasswordRejectsTooLongNewPassword() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), PASSWORD, "a".repeat(73))
                .andExpect(status().isBadRequest());
    }

    /** Changing the password does not change the username or email. */
    @Test
    void changePasswordLeavesUsernameAndEmailAlone() throws Exception {
        User alice = saveUserWithPassword();

        changePassword(alice.getId(), PASSWORD, NEW_PASSWORD)
                .andExpect(status().isNoContent());

        User reloaded = users.findById(alice.getId()).orElseThrow();
        assertEquals("alice", reloaded.getUsername());
        assertEquals("alice@example.com", reloaded.getEmail());
    }

    /** Changing the password moves the update time forward and keeps the creation time. */
    @Test
    void changePasswordUpdatesTimestamps() throws Exception {
        Long id = saveUserWithPassword().getId();
        entityManager.flush();
        entityManager.clear();
        User before = users.findById(id).orElseThrow();
        LocalDateTime createdBefore = before.getCreatedAt();
        LocalDateTime updatedBefore = before.getUpdatedAt();

        // Wait so the new update time cannot match the old one on a coarse system clock.
        Thread.sleep(10);
        changePassword(id, PASSWORD, NEW_PASSWORD).andExpect(status().isNoContent());
        entityManager.clear();

        User after = users.findById(id).orElseThrow();
        assertEquals(createdBefore, after.getCreatedAt());
        assertTrue(after.getUpdatedAt().isAfter(updatedBefore));
    }

    /** A password over BCrypt's 72-character limit returns 400. */
    @Test
    void rejectsPasswordOverMaximumLength() throws Exception {
        create(createJson("grace", "grace@example.com", "a".repeat(73)))
                .andExpect(status().isBadRequest());
    }

    // ---- PUT /api/users/{id}/username ----

    /** A valid new username is saved and returned with the user's id and email. */
    @Test
    void changesUsername() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "alicia")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(alice.getId()))
                .andExpect(jsonPath("$.username").value("alicia"))
                .andExpect(jsonPath("$.email").value("alice@example.com"));

        assertEquals("alicia", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** The response never includes the password hash. */
    @Test
    void changeUsernameResponseNeverContainsPasswordOrHash() throws Exception {
        User alice = saveUserWithPassword();

        String body = changeUsername(alice.getId(), "alicia")
                .andReturn().getResponse().getContentAsString();

        assertFalse(body.contains(alice.getPasswordHash()));
        assertFalse(body.contains("password"));
    }

    /** Spaces around the new username are removed before it is saved. */
    @Test
    void changeUsernameTrimsWhitespace() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "  alicia  ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("alicia"));

        assertEquals("alicia", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** After a change, login works with the new username and fails with the old one. */
    @Test
    void loginUsesNewUsernameAfterChange() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "alicia").andExpect(status().isOk());

        login("alicia", PASSWORD).andExpect(status().isOk());
        login("alice", PASSWORD).andExpect(status().isUnauthorized());
    }

    /** A user can change only the capitalization of their own username. */
    @Test
    void changeUsernameAllowsChangingOwnCapitalization() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "Alice")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Alice"));

        assertEquals("Alice", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** A username already used by another user returns 409 and leaves the name unchanged. */
    @Test
    void changeUsernameRejectsTakenUsername() throws Exception {
        User alice = saveUserWithPassword();
        users.save(new User("bob", "bob@example.com", "hash"));

        changeUsername(alice.getId(), "bob")
                .andExpect(status().isConflict());

        assertEquals("alice", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** A username that differs from another user's only in case is also taken. */
    @Test
    void changeUsernameRejectsTakenUsernameWithDifferentCase() throws Exception {
        User alice = saveUserWithPassword();
        users.save(new User("bob", "bob@example.com", "hash"));

        changeUsername(alice.getId(), "BOB")
                .andExpect(status().isConflict());
    }

    /** An unknown user id returns 404. */
    @Test
    void changeUsernameReturns404ForUnknownUser() throws Exception {
        changeUsername(999999L, "alicia")
                .andExpect(status().isNotFound());
    }

    /** A missing or blank username returns 400 and leaves the name unchanged. */
    @Test
    void changeUsernameRejectsMissingOrBlankUsername() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), null).andExpect(status().isBadRequest());
        changeUsername(alice.getId(), "   ").andExpect(status().isBadRequest());

        assertEquals("alice", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** A username over the 50-character limit returns 400. */
    @Test
    void changeUsernameRejectsUsernameOverMaximumLength() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "a".repeat(51))
                .andExpect(status().isBadRequest());
    }

    /** A username of exactly 50 characters is accepted. */
    @Test
    void changeUsernameAcceptsUsernameOfMaximumLength() throws Exception {
        User alice = saveUserWithPassword();
        String maxLength = "a".repeat(50);

        changeUsername(alice.getId(), maxLength)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(maxLength));
    }

    /** A body that is not valid JSON returns 400. */
    @Test
    void changeUsernameRejectsMalformedJson() throws Exception {
        User alice = saveUserWithPassword();

        mockMvc.perform(put(USERS_URL + "/{id}/username", alice.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not valid json")
                        .with(TestJwt.asUser(alice.getId())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void accountChangeCannotTargetAnotherUser() throws Exception {
        User alice = saveUserWithPassword();

        mockMvc.perform(put(USERS_URL + "/{id}/username", alice.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"hijacked\"}")
                        .with(TestJwt.asUser(alice.getId() + 1)))
                .andExpect(status().isForbidden());

        assertEquals("alice", users.findById(alice.getId()).orElseThrow().getUsername());
    }

    /** Changing the username does not change the email or the password. */
    @Test
    void changeUsernameLeavesEmailAndPasswordAlone() throws Exception {
        User alice = saveUserWithPassword();

        changeUsername(alice.getId(), "alicia").andExpect(status().isOk());

        User reloaded = users.findById(alice.getId()).orElseThrow();
        assertEquals("alice@example.com", reloaded.getEmail());
        assertTrue(encoder.matches(PASSWORD, reloaded.getPasswordHash()));
    }

    /** Changing the username moves the update time forward and keeps the creation time. */
    @Test
    void changeUsernameUpdatesTimestamps() throws Exception {
        Long id = saveUserWithPassword().getId();
        entityManager.flush();
        entityManager.clear();
        User before = users.findById(id).orElseThrow();
        LocalDateTime createdBefore = before.getCreatedAt();
        LocalDateTime updatedBefore = before.getUpdatedAt();

        // Wait so the new update time cannot match the old one on a coarse system clock.
        Thread.sleep(10);
        changeUsername(id, "alicia").andExpect(status().isOk());
        entityManager.clear();

        User after = users.findById(id).orElseThrow();
        assertEquals(createdBefore, after.getCreatedAt());
        assertTrue(after.getUpdatedAt().isAfter(updatedBefore));
    }

    // ---- helper methods ----

    /** Sends a POST to the login endpoint with the given credentials. */
    private ResultActions login(String username, String password) throws Exception {
        return mockMvc.perform(post(LOGIN_URL)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"%s\",\"password\":\"%s\"}"
                        .formatted(username, password)));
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

    /** Saves a user "alice" whose password is {@code PASSWORD}, stored as a BCrypt hash. */
    private User saveUserWithPassword() {
        return users.save(new User("alice", "alice@example.com", encoder.encode(PASSWORD)));
    }

    /** Sends a PUT to the change-password endpoint. A null value is sent as JSON null. */
    private ResultActions changePassword(Long id, String currentPassword, String newPassword)
            throws Exception {
        return mockMvc.perform(put(USERS_URL + "/{id}/password", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":%s,\"newPassword\":%s}"
                        .formatted(quote(currentPassword), quote(newPassword)))
                .with(TestJwt.asUser(id)));
    }

    /** Sends a PUT to the change-username endpoint. A null value is sent as JSON null. */
    private ResultActions changeUsername(Long id, String username) throws Exception {
        return mockMvc.perform(put(USERS_URL + "/{id}/username", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":%s}".formatted(quote(username)))
                .with(TestJwt.asUser(id)));
    }
}