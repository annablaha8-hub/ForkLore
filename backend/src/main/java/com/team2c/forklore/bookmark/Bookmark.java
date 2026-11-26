package com.team2c.forklore.bookmark;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Where a reader stopped in a story. Each user has at most one bookmark per story. Hibernate maps
 * each instance to one row of the {@code bookmarks} table.
 *
 * <p>The place is the line that was at the top of the reader: the chapter, the paragraph (or
 * other block, counted from 0) within the chapter's text, and the character within that block
 * where the line starts. Character positions do not depend on text size or window width.
 */
@Entity
@Table(name = "bookmarks", uniqueConstraints = @UniqueConstraint(
        name = "uk_bookmarks_user_story", columnNames = {"user_id", "story_id"}))
public class Bookmark {
    /** Database-generated primary key. */
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Id of the reader who owns the bookmark. */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** Id of the bookmarked story. */
    @Column(name = "story_id", nullable = false)
    private Long storyId;

    /** Id of the chapter the bookmarked line is in. */
    @Column(name = "node_id", nullable = false)
    private Long nodeId;

    /** Index of the block within the chapter's text, counted from 0. */
    @Column(name = "block_index", nullable = false)
    private int blockIndex;

    /** Character within the block where the bookmarked line starts, counted from 0. */
    @Column(name = "char_offset", nullable = false)
    private int charOffset;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected Bookmark() {
    }

    /**
     * Creates a bookmark that has not been saved yet.
     *
     * @param userId the reader who owns the bookmark
     * @param storyId the bookmarked story
     */
    public Bookmark(Long userId, Long storyId) {
        this.userId = userId;
        this.storyId = storyId;
    }

    /**
     * Moves the bookmark to another line.
     *
     * @param nodeId the chapter the line is in
     * @param blockIndex the block within the chapter's text
     * @param charOffset the character within the block where the line starts
     */
    public void moveTo(Long nodeId, int blockIndex, int charOffset) {
        this.nodeId = nodeId;
        this.blockIndex = blockIndex;
        this.charOffset = charOffset;
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public Long getStoryId() {
        return storyId;
    }

    public Long getNodeId() {
        return nodeId;
    }

    public int getBlockIndex() {
        return blockIndex;
    }

    public int getCharOffset() {
        return charOffset;
    }
}
