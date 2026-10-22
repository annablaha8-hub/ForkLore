package com.team2c.forklore.user;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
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
 *
 * <p>Hibernate keeps every object it has saved in memory for the length of a test, so a lookup
 * can return that same object without reading the database. Tests that must prove a value was
 * really stored call {@code entityManager.clear()} first, which forces the next lookup to read
 * from the database.
 */
@DataJpaTest
class UserRepositoryTest {

    @Autowired
    private UserRepository users;

    @Autowired
    private EntityManager entityManager;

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

    /** A username is absent before a user is saved, and is read back from the database after. */
    @Test
    void userIsAbsentThenPresentAfterSaving() {
        assertTrue(users.findByUsername("dave").isEmpty());

        User newUser = new User("dave", "dave@example.com", "hash");
        users.saveAndFlush(newUser);
        entityManager.clear();

        User found = users.findByUsername("dave").orElseThrow();

        assertNotSame(newUser, found);
        assertEquals(newUser.getId(), found.getId());
        assertEquals("dave@example.com", found.getEmail());
    }

    /** The database rejects a user with no username. */
    @Test
    void rejectsNullUsername() {
        User user = new User(null, "null-username@example.com", "hash");

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(user));
    }

    /** The database rejects a user with no email address. */
    @Test
    void rejectsNullEmail() {
        User user = new User("null-email", null, "hash");

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(user));
    }

    /** The database rejects a user with no password hash. */
    @Test
    void rejectsNullPasswordHash() {
        User user = new User("null-hash", "null-hash@example.com", null);

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(user));
    }

    /** A username of exactly 50 characters, the column limit, is accepted. */
    @Test
    void acceptsUsernameAtMaximumLength() {
        User user = new User("a".repeat(50), "max-length@example.com", "hash");

        User saved = users.saveAndFlush(user);

        assertNotNull(saved.getId());
    }

    /** The database rejects a username longer than 50 characters. */
    @Test
    void rejectsUsernameOverMaximumLength() {
        User user = new User("a".repeat(51), "too-long@example.com", "hash");

        assertThrows(DataIntegrityViolationException.class, () -> users.saveAndFlush(user));
    }

    /** A username can be looked up without regard to upper or lower case. */
    @Test
    void findsUsernameIgnoringCase() {
        users.saveAndFlush(new User("Eve", "eve@example.com", "hash"));

        assertTrue(users.findByUsernameIgnoreCase("eve").isPresent());
    }

    /** Changing a user keeps the creation time the same and moves the update time forward. */
    @Test
    void updatedAtChangesButCreatedAtStaysTheSame() throws InterruptedException {
        Long id = users.saveAndFlush(new User("frank", "frank@example.com", "hash")).getId();
        entityManager.clear();
        User original = users.findById(id).orElseThrow();
        LocalDateTime createdBefore = original.getCreatedAt();
        LocalDateTime updatedBefore = original.getUpdatedAt();

        // Wait so the new update time cannot match the old one on a coarse system clock.
        Thread.sleep(10);
        original.setEmail("frank.new@example.com");
        users.saveAndFlush(original);
        entityManager.clear();

        User reloaded = users.findById(id).orElseThrow();
        assertEquals("frank.new@example.com", reloaded.getEmail());
        assertEquals(createdBefore, reloaded.getCreatedAt());
        assertTrue(reloaded.getUpdatedAt().isAfter(updatedBefore));
    }
}