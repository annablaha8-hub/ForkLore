package com.team2c.forklore.edge;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

/**
 * Verifies that Hibernate maps {@link StoryEdge} to the database and reads it back, on the
 * in-memory H2 database. Each test's data is rolled back automatically.
 *
 * <p>These tests call the repository directly. Rules such as "no self-loops" and "create an edge
 * by branching a node" live in the controllers, not here.
 */
@DataJpaTest
class StoryEdgeRepositoryTest {

    @Autowired
    private StoryEdgeRepository storyEdges;

    /** A saved edge can be loaded by story id, including a null choice label. */
    @Test
    void savesAndFindsByStoryId() {
        storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 11L, "Climb the stairs", 0));
        StoryEdge blank = storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 12L, null, 1));

        // Use a set so assertions ignores order for the purposes of a simpler test.
        Set<String> labels = storyEdges.findByStoryId(1L).stream()
                .map(StoryEdge::getLabel)
                .collect(Collectors.toSet());

        assertEquals(2, labels.size());
        assertTrue(labels.contains("Climb the stairs"));
        assertTrue(labels.contains(null));
        assertNull(storyEdges.findById(blank.getId()).orElseThrow().getLabel());
    }

    /** findByStoryId returns only the edges that belong to that story. */
    @Test
    void findsOnlyEdgesFromGivenStory() {
        storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 11L, "Story one", 0));
        storyEdges.saveAndFlush(new StoryEdge(2L, 10L, 11L, "Story two", 0));

        Set<String> labels = storyEdges.findByStoryId(1L).stream()
                .map(StoryEdge::getLabel)
                .collect(Collectors.toSet());

        assertEquals(Set.of("Story one"), labels);
    }

    /** An edge is found only when both the edge id and the story id match. */
    @Test
    void findsByIdAndStoryId() {
        StoryEdge saved = storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 11L, "Climb", 0));

        StoryEdge found = storyEdges.findByIdAndStoryId(saved.getId(), 1L).orElseThrow();
        assertEquals("Climb", found.getLabel());
        assertEquals(10L, found.getFromNodeId());
        assertEquals(11L, found.getToNodeId());

        assertTrue(storyEdges.findByIdAndStoryId(saved.getId(), 2L).isEmpty());
    }

    /**
     * The highest display order is among edges leaving that node. A node with none returns -1.
     * Incoming edges and edges from other parents do not count.
     */
    @Test
    void findMaxDisplayOrderUsesOutgoingEdgesOnly() {
        storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 11L, "First", 0));
        storyEdges.saveAndFlush(new StoryEdge(1L, 10L, 12L, "Second", 2));
        storyEdges.saveAndFlush(new StoryEdge(1L, 20L, 10L, "Incoming", 5));
        storyEdges.saveAndFlush(new StoryEdge(1L, 30L, 31L, "Other parent", 9));

        assertEquals(2, storyEdges.findMaxDisplayOrder(1L, 10L));
        assertEquals(9, storyEdges.findMaxDisplayOrder(1L, 30L));
        assertEquals(-1, storyEdges.findMaxDisplayOrder(1L, 99L));
    }
}
