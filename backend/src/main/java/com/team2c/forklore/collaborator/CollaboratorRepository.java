package com.team2c.forklore.collaborator;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for reading and writing {@link Collaborator} rows. */
public interface CollaboratorRepository extends JpaRepository<Collaborator, CollaboratorId> {

    /**
     * Finds every collaborator on a story. Used to remove them before the story is deleted.
     *
     * @param storyId the story's id, read from the composite key
     * @return the story's collaborators, possibly empty
     */
    List<Collaborator> findByIdStoryId(Long storyId);
}
