package com.team2c.forklore.story;

import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.user.UserRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** REST endpoints for stories, under {@code /api/users/{userId}/stories}. */
@RestController
@RequestMapping("/api/users/{userId}/stories")
public class StoryController {

    private final StoryRepository stories;
    private final UserRepository users;

    /**
     * Creates the controller. Spring supplies both arguments automatically.
     *
     * @param stories the repository used to find stories
     * @param users the repository used to check that the user exists
     */
    public StoryController(StoryRepository stories, UserRepository users) {
        this.stories = stories;
        this.users = users;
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
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }

        Map<Long, StorySummary> byStoryId = new LinkedHashMap<>();
        for (Story story : stories.findByOwnerId(userId)) {
            byStoryId.put(story.getId(), StorySummary.of(story, "owner"));
        }
        for (Object[] row : stories.findCollaboratingStories(userId)) {
            Story story = (Story) row[0];
            CollaboratorRole role = (CollaboratorRole) row[1];
            byStoryId.putIfAbsent(story.getId(),
                    StorySummary.of(story, role.name().toLowerCase()));
        }

        return byStoryId.values().stream()
                .sorted(Comparator.comparing(StorySummary::updatedAt).reversed())
                .toList();
    }
}
