package com.team2c.forklore.story;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Repository for reading and writing {@link Story} rows. */
public interface StoryRepository extends JpaRepository<Story, Long> {

    /**
     * Finds the stories a user owns.
     *
     * @param ownerId the owner's user id
     * @return the owned stories, possibly empty
     */
    List<Story> findByOwnerId(Long ownerId);

    /**
     * Finds the stories a user was added to as a collaborator, with the role they hold.
     *
     * @param userId the collaborator's user id
     * @return rows of {@code [Story, CollaboratorRole]}, possibly empty
     */
    @Query("select s, c.role from Story s, Collaborator c "
            + "where c.id.storyId = s.id and c.id.userId = :userId")
    List<Object[]> findCollaboratingStories(@Param("userId") Long userId);
}
