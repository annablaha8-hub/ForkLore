package com.team2c.forklore.edge;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Column;

/**
 * A reader's choice from one chapter to another. Hibernate maps each instance to one row of the
 * {@code story_edges} table.
 *
 * <p>The endpoints are stored as plain ids, matching the other entities. {@code label} is the
 * choice text, and {@code displayOrder} is that choice's place among the choices leaving the
 * same chapter.
 */
@Entity
@Table(name = "story_edges")
public class StoryEdge {
    /** Database-generated primary key. */
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Id of the story this choice belongs to. */
    @Column(name = "story_id", nullable = false)
    private Long storyId;

    /** Id of the chapter the reader is leaving. */
    @Column(name = "from_node_id", nullable = false)
    private Long fromNodeId;

    /** Id of the chapter the reader arrives at. */
    @Column(name = "to_node_id", nullable = false)
    private Long toNodeId;

    /** Choice text shown on the arrow. Null when the author left it blank. */
    @Column(length = 250)
    private String label;

    /**
     * Place of this choice among the choices leaving {@code fromNodeId}. Smaller numbers are
     * shown further left. The server assigns it; the client does not send it.
     */
    @Column(name = "display_order", nullable = false)
    private int displayOrder = 0;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected StoryEdge() {
    }

    /**
     * Creates a choice that has not been saved yet.
     *
     * @param storyId the story both chapters belong to
     * @param fromNodeId the chapter the reader is leaving
     * @param toNodeId the chapter the reader arrives at
     * @param label the choice text, or null when there is none
     * @param displayOrder this choice's place among choices leaving {@code fromNodeId}
     */
    public StoryEdge(Long storyId, Long fromNodeId, Long toNodeId, String label, int displayOrder) {
        this.storyId = storyId;
        this.fromNodeId = fromNodeId;
        this.toNodeId = toNodeId;
        this.label = label;
        this.displayOrder = displayOrder;
    }

    /**
     * Replaces the choice text. Called when the author edits the branch text in the editor.
     *
     * @param label the new choice text, or null for none
     */
    public void relabel(String label) {
        this.label = label;
    }

    public Long getId() {
        return id;
    }

    public Long getStoryId() {
        return storyId;
    }

    public Long getFromNodeId() {
        return fromNodeId;
    }

    public Long getToNodeId() {
        return toNodeId;
    }

    public String getLabel() {
        return label;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }
}
