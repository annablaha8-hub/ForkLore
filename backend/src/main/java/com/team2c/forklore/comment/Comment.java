package com.team2c.forklore.comment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * A comment left on a chapter. Hibernate maps each instance to one row of the {@code comments}
 * table.
 *
 * <p>{@code fromOffset} and {@code toOffset} are ProseMirror positions in the chapter text when
 * the comment was written. Both are null for a chapter-level comment with no highlighted range.
 * {@code quotedText} is the selected text at that time, so the editor can still find the place if
 * the offsets drift.
 */
@Entity
@Table(name = "comments")
public class Comment {
    /** Database-generated primary key. */
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Id of the story the chapter belongs to. */
    @Column(name = "story_id", nullable = false)
    private Long storyId;

    /** Id of the chapter being commented on. */
    @Column(name = "node_id", nullable = false)
    private Long nodeId;

    /** Id of the user who wrote the comment. */
    @Column(name = "author_id", nullable = false)
    private Long authorId;

    /** The comment text. */
    @Column(nullable = false, length = 2000)
    private String body;

    /** Start of the highlighted range, or null for a chapter-level comment. */
    @Column(name = "from_offset")
    private Integer fromOffset;

    /** End of the highlighted range, or null for a chapter-level comment. */
    @Column(name = "to_offset")
    private Integer toOffset;

    /** Text that was selected when the comment was written, or null when there was no selection. */
    @Column(name = "quoted_text", length = 2000)
    private String quotedText;

    /** Whether an editor has resolved the comment. */
    @Column(nullable = false)
    private boolean resolved = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected Comment() {
    }

    /**
     * Creates an unresolved comment that has not been saved yet.
     *
     * @param storyId the story the chapter belongs to
     * @param nodeId the chapter being commented on
     * @param authorId the user writing the comment
     * @param body the comment text
     * @param fromOffset start of the highlighted range, or null
     * @param toOffset end of the highlighted range, or null
     * @param quotedText the selected text, or null
     */
    public Comment(Long storyId, Long nodeId, Long authorId, String body, Integer fromOffset,
            Integer toOffset, String quotedText) {
        this.storyId = storyId;
        this.nodeId = nodeId;
        this.authorId = authorId;
        this.body = body;
        this.fromOffset = fromOffset;
        this.toOffset = toOffset;
        this.quotedText = quotedText;
    }

    /** Marks the comment resolved so editors no longer see its highlight. */
    public void resolve() {
        this.resolved = true;
    }

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getStoryId() {
        return storyId;
    }

    public Long getNodeId() {
        return nodeId;
    }

    public Long getAuthorId() {
        return authorId;
    }

    public String getBody() {
        return body;
    }

    public Integer getFromOffset() {
        return fromOffset;
    }

    public Integer getToOffset() {
        return toOffset;
    }

    public String getQuotedText() {
        return quotedText;
    }

    public boolean isResolved() {
        return resolved;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
