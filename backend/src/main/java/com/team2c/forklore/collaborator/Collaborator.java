package com.team2c.forklore.collaborator;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** Gives a user, other than the owner, access to a story. One row of {@code collaborators}. */
@Entity
// The primary key starts with story_id, so this index makes "stories for a user" lookups fast.
@Table(name = "collaborators", indexes = @Index(name = "idx_collaborators_user", columnList = "user_id"))
public class Collaborator {

    @EmbeddedId
    private CollaboratorId id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CollaboratorRole role;

    /** Required by JPA. */
    protected Collaborator() {
    }

    public Collaborator(Long storyId, Long userId, CollaboratorRole role) {
        this.id = new CollaboratorId(storyId, userId);
        this.role = role;
    }

    public CollaboratorId getId() {
        return id;
    }

    public CollaboratorRole getRole() {
        return role;
    }
}
