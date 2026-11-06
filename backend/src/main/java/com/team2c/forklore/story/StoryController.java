package com.team2c.forklore.story;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for stories, under {@code /api/users/{userId}/stories}. */
@RestController
@RequestMapping("/api/users/{userId}/stories")
public class StoryController {

    /**
     * JSON body sent by the client when creating a story.
     *
     * @param visibility who can find the story; defaults to private when omitted
     */
    public record CreateStoryRequest(String title, String description, StoryVisibility visibility) {
    }

    /** JSON body sent by the client when editing a story. All three fields are replaced. */
    public record UpdateStoryRequest(String title, String description, StoryStatus status) {
    }

    private final StoryService storyService;

    /**
     * Creates the controller. Spring supplies both arguments automatically.
     *
     * @param storyService the service that performs story operations
     */
    public StoryController(StoryService storyService) {
        this.storyService = storyService;
    }

    /**
     * Lists every story a user is part of, as owner or as collaborator, newest update first.
     * A story appears once; if the user is both owner and collaborator, the role is "owner".
     *
     * @param userId the id of the user
     * @return the user's stories, possibly empty
     * @throws ResponseStatusException with 404 if no user has that id
     */
    @GetMapping
    public List<StorySummary> listForUser(@PathVariable Long userId) {
        return storyService.listForUser(userId);
    }

    /**
     * Creates a draft story owned by the user.
     *
     * @param userId the id of the owner
     * @param request the title, optional description and optional visibility
     * @return the new story, as seen by its owner
     * @throws ResponseStatusException with 404 if no user has that id, or 400 if the title is
     *     missing, blank or longer than 1000 characters
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StorySummary create(@PathVariable Long userId, @RequestBody CreateStoryRequest request) {
        return storyService.create(userId, request.title(), request.description(),
                request.visibility());
    }

    /**
     * Edits a story's title, description and status. Only the owner and editors may do this.
     *
     * @param userId the user making the change
     * @param storyId the story to change
     * @param request the new title, description and status
     * @return the updated story, as seen by the user
     * @throws ResponseStatusException with 404 if the user or story does not exist, 403 if the user
     *     is not the owner or an editor, or 400 if the title is blank or too long or the status is missing
     */
    @PutMapping("/{storyId}")
    public StorySummary update(@PathVariable Long userId, @PathVariable Long storyId,
            @RequestBody UpdateStoryRequest request) {
        return storyService.update(userId, storyId, request.title(), request.description(),
                request.status());
    }

}
