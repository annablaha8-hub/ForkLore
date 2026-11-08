package com.team2c.forklore.collaborator;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** Gives a user, other than the owner, access to a story. One row of {@code collaborators}. */
@Entity
// The primary key starts with story_id, so this index makes "stories for a user" lookups fast.
@Table(name = "collaborators", indexes = @Index(name = "idx_collaborators_user", columnList = "user_id"))
public class Collaborator {

    @EmbeddedId
    private CollaboratorId id;

    @Convert(converter = CollaboratorRoleConverter.class)
    @Column(nullable = false)
    private CollaboratorRole role;

    /** Required by JPA. */
    protected Collaborator() {
    }

    public Collaborator(Long storyId, Long userId, CollaboratorRole role) {
        this.id = new CollaboratorId(storyId, userId);
        setRole(role);
    }

    public CollaboratorId getId() {
        return id;
    }

    public CollaboratorRole getRole() {
        return role;
    }

    /** Changes what this collaborator may do. OWNER is never stored, so it is rejected here. */
    public void setRole(CollaboratorRole role) {
        if (role == CollaboratorRole.OWNER) {
            throw new IllegalArgumentException("Ownership is stored on the story, not as a role.");
        }
        this.role = role;
    }
}
