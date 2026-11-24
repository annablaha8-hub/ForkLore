package com.team2c.forklore.bookmark;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for reading and writing {@link Bookmark} rows. */
public interface BookmarkRepository extends JpaRepository<Bookmark, Long> {

    Optional<Bookmark> findByUserIdAndStoryId(Long userId, Long storyId);

    List<Bookmark> findByStoryId(Long storyId);

    List<Bookmark> findByNodeId(Long nodeId);
}
