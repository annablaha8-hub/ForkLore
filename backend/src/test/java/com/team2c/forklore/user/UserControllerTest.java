package com.team2c.forklore.user;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Tests {@code GET /api/users} through the full stack on in-memory H2. Data is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    /** Every saved user is returned, and the password hash is never exposed. */
    @Test
    void returnsAllUsersWithoutPasswordHash() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));
        users.save(new User("bob", "bob@example.com", "secret-hash"));

        mockMvc.perform(get("/api/users"))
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

        String body = mockMvc.perform(get("/api/users"))
                .andReturn().getResponse().getContentAsString();

        assertFalse(body.contains("secret-hash"));
    }

    /** With no users the response is an empty list, not an error. */
    @Test
    void returnsEmptyListWhenNoUsers() throws Exception {
        mockMvc.perform(get("/api/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Each user in the response has an id, a username, and an email. */
    @Test
    void eachUserHasIdUsernameAndEmail() throws Exception {
        users.save(new User("alice", "alice@example.com", "secret-hash"));

        mockMvc.perform(get("/api/users"))
                .andExpect(jsonPath("$[0].id").isNumber())
                .andExpect(jsonPath("$[0].username").value("alice"))
                .andExpect(jsonPath("$[0].email").value("alice@example.com"));
    }
}