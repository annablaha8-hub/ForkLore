package com.team2c.forklore.node;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * The collaborative (Yjs) state of one chapter, so edits survive a restart or a closed tab.
 * Hibernate maps each instance to one row of the {@code story_node_docs} table.
 */
@Entity
@Table(name = "story_node_docs")
public class StoryNodeDoc {

    /** Id of the chapter this state belongs to. Also the primary key: one row per chapter. */
    @Id
    @Column(name = "node_id")
    private Long nodeId;

    /** Id of the story the chapter belongs to, so a whole story's states can be deleted. */
    @Column(name = "story_id", nullable = false)
    private Long storyId;

    /** The binary Yjs document state. */
    @Column(nullable = false, columnDefinition = "LONGBLOB")
    private byte[] state;

    /** When the state was last saved. Updated automatically on every change. */
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected StoryNodeDoc() {
    }

    /**
     * Creates a state that has not been saved yet.
     *
     * @param nodeId the chapter the state belongs to
     * @param storyId the story the chapter belongs to
     * @param state the binary Yjs state
     */
    public StoryNodeDoc(Long nodeId, Long storyId, byte[] state) {
        this.nodeId = nodeId;
        this.storyId = storyId;
        this.state = state;
    }

    /** Fills in the timestamp just before the row is inserted or updated. */
    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = LocalDateTime.now();
    }

    public Long getNodeId() {
        return nodeId;
    }

    public Long getStoryId() {
        return storyId;
    }

    public byte[] getState() {
        return state;
    }

    /**
     * Replaces the stored state.
     *
     * @param state the new binary Yjs state
     */
    public void setState(byte[] state) {
        this.state = state;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}