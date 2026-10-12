package com.team2c.forklore.node;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

/**
 * Verifies that Hibernate maps {@link StoryNode} to the database and reads it back, on the
 * in-memory H2 database. Each test's data is rolled back automatically.
 */
@DataJpaTest
class StoryNodeRepositoryTest {

    @Autowired
    private StoryNodeRepository storyNodes;

    /** A saved node can be loaded back, and the timestamps are filled in automatically. */
    @Test
    void savesAndFindsStoryNode() {
        StoryNode saved = storyNodes.saveAndFlush(
                new StoryNode(1L, 1L, "Test Title", "Test Content"));

        StoryNode found = storyNodes.findById(saved.getId()).orElseThrow();

        assertEquals("Test Title", found.getTitle());
        assertEquals("Test Content", found.getContent());
        assertNotNull(found.getCreatedAt());
        assertNotNull(found.getUpdatedAt());
    }

    /** Editing a node and saving it stores the new title and content. */
    @Test
    void changesContentAndTitle() {
        StoryNode saved = storyNodes.saveAndFlush(
                new StoryNode(1L, 1L, "Test Title", "Test Content"));

        saved.edit("New Title", "New Content");
        storyNodes.saveAndFlush(saved);

        StoryNode found = storyNodes.findById(saved.getId()).orElseThrow();
        assertEquals("New Title", found.getTitle());
        assertEquals("New Content", found.getContent());
    }

    /** A node cannot be found through a story it does not belong to. */
    @Test
    void findsNothingForWrongStoryId() {
        StoryNode saved = storyNodes.saveAndFlush(
                new StoryNode(1L, 1L, "Test Title", "Test Content"));

        assertTrue(storyNodes.findByIdAndStoryId(saved.getId(), 2L).isEmpty());
        assertTrue(storyNodes.findByIdAndStoryId(saved.getId(), 1L).isPresent());
    }
}
