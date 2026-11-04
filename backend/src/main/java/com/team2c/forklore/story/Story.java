package com.team2c.forklore.story;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * A branching story. Hibernate maps each instance to one row of the {@code stories} table.
 *
 * <p>The owner and start node are kept as plain ids rather than object references, because
 * there is no story node entity yet and stories and nodes point at each other.
 */
@Entity
@Table(name = "stories")
public class Story {

    /** Database-generated primary key. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Id of the user who owns the story. */
    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /** Id of the node where reading starts. Empty until the first node exists. */
    @Column(name = "start_node_id")
    private Long startNodeId;

    @Column(nullable = false, length = 1000)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Convert(converter = StoryStatusConverter.class)
    @Column(nullable = false)
    private StoryStatus status = StoryStatus.DRAFT;

    @Convert(converter = StoryVisibilityConverter.class)
    @Column(nullable = false)
    private StoryVisibility visibility = StoryVisibility.PRIVATE;

    /** When the row was first saved. Set automatically and never changed afterward. */
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    /** When the row was last saved. Updated automatically on every change. */
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected Story() {
    }

    /**
     * Creates a new draft, private story that has not been saved yet.
     *
     * @param ownerId the id of the owning user
     * @param title the story title
     * @param description a short description, may be null
     */
    public Story(Long ownerId, String title, String description) {
        this.ownerId = ownerId;
        this.title = title;
        this.description = description;
    }

    /**
     * Creates a new draft story with the given visibility that has not been saved yet.
     *
     * @param ownerId the id of the owning user
     * @param title the story title
     * @param description a short description, may be null
     * @param visibility who can find the story
     */
    public Story(Long ownerId, String title, String description, StoryVisibility visibility) {
        this(ownerId, title, description);
        this.visibility = visibility;
    }

    /** Fills in both timestamps just before the story is first inserted. */
    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    /** Refreshes the update timestamp just before an existing story is saved. */
    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getOwnerId() {
        return ownerId;
    }

    public Long getStartNodeId() {
        return startNodeId;
    }

    /**
     * Sets the node where reading starts. Used when the first chapter is created.
     *
     * @param startNodeId the id of the start node, or null to clear it
     */
    public void setStartNodeId(Long startNodeId) {
        this.startNodeId = startNodeId;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public StoryStatus getStatus() {
        return status;
    }

    public StoryVisibility getVisibility() {
        return visibility;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    /**
     * Replaces the fields an author can change from the story editor.
     *
     * @param title the new title
     * @param description the new description, may be null
     * @param status the new publication state
     */
    public void edit(String title, String description, StoryStatus status) {
        this.title = title;
        this.description = description;
        this.status = status;
    }

    /** Hands the story to another user. The controller is responsible for demoting the old owner. */
    public void transferOwnership(Long newOwnerId) {
        if (newOwnerId == null) {
            throw new IllegalArgumentException("A story must have an owner.");
        }
        this.ownerId = newOwnerId;
    }
}
