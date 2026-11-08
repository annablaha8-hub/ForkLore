package com.team2c.forklore.collaborator;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for reading and writing {@link Collaborator} rows. */
public interface CollaboratorRepository extends JpaRepository<Collaborator, CollaboratorId> {
    /** Finds every collaborator row of a story. */
    List<Collaborator> findByIdStoryId(Long storyId);
}
