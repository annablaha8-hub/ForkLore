package com.team2c.forklore.collaborator;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

/** Composite primary key of {@link Collaborator}: one row per story and user pair. */
@Embeddable
public class CollaboratorId implements Serializable {

    @Column(name = "story_id")
    private Long storyId;

    @Column(name = "user_id")
    private Long userId;

    /** Required by JPA. */
    protected CollaboratorId() {
    }

    public CollaboratorId(Long storyId, Long userId) {
        this.storyId = storyId;
        this.userId = userId;
    }

    public Long getStoryId() {
        return storyId;
    }

    public Long getUserId() {
        return userId;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof CollaboratorId other
                && Objects.equals(storyId, other.storyId)
                && Objects.equals(userId, other.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(storyId, userId);
    }
}
