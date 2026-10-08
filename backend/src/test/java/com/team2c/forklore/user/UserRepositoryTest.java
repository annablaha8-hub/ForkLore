package com.team2c.forklore.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * Verifies that Hibernate maps {@link User} to the database and reads it back.
 *
 * <p>{@code @DataJpaTest} starts only the Hibernate and repository layer on an in-memory H2
 * database, so these tests are fast and need no MySQL. Each test's data is rolled back
 * automatically.
 */
@DataJpaTest
class UserRepositoryTest {

    @Autowired
    private UserRepository users;

    /** A saved user can be loaded by username, and the timestamps are filled in automatically. */
    @Test
    void savesAndFindsUserByUsername() {
        User saved = users.saveAndFlush(new User("alice", "alice@example.com", "hash"));

        User found = users.findByUsername("alice").orElseThrow();

        assertEquals(saved.getId(), found.getId());
        assertEquals("alice@example.com", found.getEmail());
        assertNotNull(found.getCreatedAt());
        assertNotNull(found.getUpdatedAt());
    }

    /** Looking up a username that does not exist returns empty instead of failing. */
    @Test
    void returnsEmptyForUnknownUsername() {
        assertTrue(users.findByUsername("nobody").isEmpty());
    }

    /** The database rejects a second user with a username that is already taken. */
    @Test
    void rejectsDuplicateUsername() {
        users.saveAndFlush(new User("bob", "bob@example.com", "hash"));
        User duplicate = new User("bob", "other@example.com", "hash");

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(duplicate));
    }

    /** The database rejects a second user with an email address that is already taken. */
    @Test
    void rejectsDuplicateEmail() {
        users.saveAndFlush(new User("carol", "carol@example.com", "hash"));
        User duplicate = new User("carol2", "carol@example.com", "hash");

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(duplicate));
    }
}