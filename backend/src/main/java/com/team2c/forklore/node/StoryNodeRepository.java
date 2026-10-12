package com.team2c.forklore.node;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for reading and writing {@link StoryNode} rows. Spring Data JPA generates the
 * implementation at startup from the method names.
 */
public interface StoryNodeRepository extends JpaRepository<StoryNode, Long> {
    /**
     * Finds every node in a story.
     *
     * @param storyId the story's id
     * @return the story's nodes, possibly empty
     */
    List<StoryNode> findByStoryId(Long storyId);

    /**
     * Finds a node only if it belongs to the given story, so a node cannot be reached through
     * another story's URL.
     *
     * @param id the node's id
     * @param storyId the story the node must belong to
     * @return the node, or empty if it does not exist or belongs to a different story
     */
    Optional<StoryNode> findByIdAndStoryId(Long id, Long storyId);
}
