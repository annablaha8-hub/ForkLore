package com.team2c.forklore.user;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;

import static org.junit.jupiter.api.Assertions.*;

/** Verifies Hibernate maps User to the database and reads it back. */
@DataJpaTest
class UserRepositoryTest {

    @Autowired
    private UserRepository users;

    @Test
    void savesAndFindsUserByUsername() {
        User saved = users.saveAndFlush(new User("alice", "alice@example.com", "hash"));

        User found = users.findByUsername("alice").orElseThrow();
        assertEquals(saved.getId(), found.getId());
        assertEquals("alice@example.com", found.getEmail());
        assertNotNull(found.getCreatedAt());
        assertNotNull(found.getUpdatedAt());
    }

    @Test
    void returnsEmptyForUnknownUsername() {
        assertTrue(users.findByUsername("nobody").isEmpty());
    }

    @Test
    void rejectsDuplicateUsername() {
        users.saveAndFlush(new User("bob", "bob@example.com", "hash"));
        assertThrows(DataIntegrityViolationException.class,
                () -> users.saveAndFlush(new User("bob", "other@example.com", "hash")));
    }

    @Test
    void rejectsDuplicateEmail() {
        users.saveAndFlush(new User("carol", "carol@example.com", "hash"));
        assertThrows(DataIntegrityViolationException.class,
                () -> users.saveAndFlush(new User("carol2", "carol@example.com", "hash")));
    }
}
