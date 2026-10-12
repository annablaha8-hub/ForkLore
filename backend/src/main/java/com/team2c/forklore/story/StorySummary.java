package com.team2c.forklore.story;

import java.time.LocalDateTime;

/**
 * JSON shape returned for each story in a user's story list.
 *
 * @param role the user's relationship to the story: "owner", "editor" or "viewer"
 */
public record StorySummary(
        Long id,
        String title,
        String description,
        StoryStatus status,
        StoryVisibility visibility,
        Long ownerId,
        String role,
        LocalDateTime updatedAt) {

    /** Builds a summary of {@code story} as seen by a user holding {@code role}. */
    static StorySummary of(Story story, String role) {
        return new StorySummary(story.getId(), story.getTitle(), story.getDescription(),
                story.getStatus(), story.getVisibility(), story.getOwnerId(), role,
                story.getUpdatedAt());
    }
}
