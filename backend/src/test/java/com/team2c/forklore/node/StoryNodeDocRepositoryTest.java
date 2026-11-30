package com.team2c.forklore.node;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.persistence.EntityManager;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * Verifies that Hibernate maps {@link StoryNodeDoc} to the database and reads it back, on the
 * in-memory H2 database. Each test's data is rolled back automatically.
 */
@DataJpaTest
class StoryNodeDocRepositoryTest {

    @Autowired
    private StoryNodeDocRepository docs;

    @Autowired
    private EntityManager entityManager;

    /** Bytes come back exactly as saved, and the timestamp is filled in. */
    @Test
    void savesAndReadsBackBytes() {
        byte[] state = {0, 1, 2, (byte) 255, (byte) 128};
        docs.saveAndFlush(new StoryNodeDoc(10L, 1L, state));
        entityManager.clear();

        StoryNodeDoc found = docs.findById(10L).orElseThrow();

        assertArrayEquals(state, found.getState());
        assertEquals(1L, found.getStoryId());
        assertNotNull(found.getUpdatedAt());
    }

    /** A state of about 1 MB fits the blob column. */
    @Test
    void storesLargeState() {
        byte[] state = new byte[1_000_000];
        new Random(42).nextBytes(state);
        docs.saveAndFlush(new StoryNodeDoc(10L, 1L, state));
        entityManager.clear();

        assertArrayEquals(state, docs.findById(10L).orElseThrow().getState());
    }

    /** Changing the state replaces it in the same row. */
    @Test
    void updatesStateInPlace() {
        StoryNodeDoc doc = docs.saveAndFlush(new StoryNodeDoc(10L, 1L, new byte[] {1}));
        doc.setState(new byte[] {2, 3});
        docs.saveAndFlush(doc);
        entityManager.clear();

        assertEquals(1, docs.count());
        assertArrayEquals(new byte[] {2, 3}, docs.findById(10L).orElseThrow().getState());
    }

    /** A row must have a state. */
    @Test
    void rejectsNullState() {
        assertThrows(DataIntegrityViolationException.class,
                () -> docs.saveAndFlush(new StoryNodeDoc(10L, 1L, null)));
    }

    /** Deleting by story removes only that story's rows. */
    @Test
    void deleteByStoryIdRemovesOnlyThatStory() {
        docs.save(new StoryNodeDoc(10L, 1L, new byte[] {1}));
        docs.save(new StoryNodeDoc(11L, 1L, new byte[] {2}));
        docs.saveAndFlush(new StoryNodeDoc(20L, 2L, new byte[] {3}));

        docs.deleteByStoryId(1L);
        docs.flush();

        assertTrue(docs.findById(10L).isEmpty());
        assertTrue(docs.findById(11L).isEmpty());
        assertTrue(docs.findById(20L).isPresent());
    }
}