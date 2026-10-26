package com.team2c.forklore.edge;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Repository for reading and writing {@link StoryEdge} rows. */
public interface StoryEdgeRepository extends JpaRepository<StoryEdge, Long> {

    /**
     * Finds every edge in a story.
     *
     * @param storyId the story's id
     * @return the story's edges, possibly empty
     */
    List<StoryEdge> findByStoryId(Long storyId);

    /**
     * Finds an edge only if it belongs to the given story.
     *
     * @param id the edge's id
     * @param storyId the story the edge must belong to
     * @return the edge, or empty if it does not exist or belongs to a different story
     */
    Optional<StoryEdge> findByIdAndStoryId(Long id, Long storyId);

    /**
     * Highest display order among edges leaving a node, or {@code -1} if the node has none yet.
     *
     * @param storyId the story's id
     * @param fromNodeId the parent node's id
     * @return the max display order, or -1 when there are no outbound edges
     */
    @Query("select coalesce(max(e.displayOrder), -1) from StoryEdge e "
            + "where e.storyId = :storyId and e.fromNodeId = :fromNodeId")
    int findMaxDisplayOrder(@Param("storyId") Long storyId, @Param("fromNodeId") Long fromNodeId);

    /**
     * Reports whether a chapter still has branches. Used to refuse deleting a chapter that is
     * not a leaf.
     *
     * @param storyId the story's id
     * @param fromNodeId the chapter that would be deleted
     * @return true when any choice leaves that chapter
     */
    boolean existsByStoryIdAndFromNodeId(Long storyId, Long fromNodeId);

    /**
     * Finds every choice that arrives at a chapter. Used when deleting a leaf, and when checking
     * that deleting one choice would not leave the chapter unreachable.
     *
     * @param storyId the story's id
     * @param toNodeId the chapter being arrived at, not the chapter being left
     * @return the incoming choices, possibly empty
     */
    List<StoryEdge> findByStoryIdAndToNodeId(Long storyId, Long toNodeId);
}
