package com.team2c.forklore.comment;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for reading and writing {@link Comment} rows. */
public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByStoryIdAndNodeIdAndResolvedFalseOrderByCreatedAtAsc(Long storyId, Long nodeId);

    Optional<Comment> findByIdAndStoryIdAndNodeId(Long id, Long storyId, Long nodeId);

    List<Comment> findByStoryId(Long storyId);

    List<Comment> findByNodeId(Long nodeId);
}
