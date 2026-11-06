package com.team2c.forklore.story;

import java.time.LocalDateTime;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint for reading one story, under {@code /api/stories/{storyId}}. */
@RestController
@RequestMapping("/api/stories/{storyId}")
public class StoryDetailsController {

    /**
     * JSON body returned for one story. {@code startNodeId} is null until the opening chapter
     * has been created.
     */
    public record StoryDetails(Long id, String title, String description, StoryStatus status,
            StoryVisibility visibility, Long ownerId, Long startNodeId, LocalDateTime updatedAt) {

        /** Copies a saved story into the JSON shape returned to the client. */
        static StoryDetails of(Story story) {
            return new StoryDetails(story.getId(), story.getTitle(), story.getDescription(),
                    story.getStatus(), story.getVisibility(), story.getOwnerId(),
                    story.getStartNodeId(), story.getUpdatedAt());
        }
    }

    private final StoryService storyService;

    /**
     * Creates the controller. Spring supplies the argument automatically.
     *
     * @param storyService the service used to find the story
     */
    public StoryDetailsController(StoryService storyService) {
        this.storyService = storyService;
    }

    /**
     * Loads one story so the story page can show its title and find its opening chapter.
     *
     * @param storyId the story's id
     * @return 200 with the story, or 404 if no story has that id
     */
    @GetMapping
    public ResponseEntity<StoryDetails> getStory(@PathVariable Long storyId) {
        return storyService.findById(storyId)
                .map(story -> ResponseEntity.ok(StoryDetails.of(story)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
