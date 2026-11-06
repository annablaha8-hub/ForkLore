package com.team2c.forklore.story;

import com.team2c.forklore.collaborator.CollaboratorId;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.user.UserRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Performs story listing and editing operations. */
@Service
public class StoryService {

    /** Longest title the {@code stories.title} column can hold. */
    private static final int MAX_TITLE_LENGTH = 1000;

    private final StoryRepository stories;
    private final UserRepository users;
    private final CollaboratorRepository collaborators;

    /**
     * Creates a new story service.
     *
     * @param stories the repository for managing stories
     * @param users the repository for managing users
     * @param collaborators the repository for managing collaborators
     */
    public StoryService(StoryRepository stories, UserRepository users,
            CollaboratorRepository collaborators) {
        this.stories = stories;
        this.users = users;
        this.collaborators = collaborators;
    }

    /**
     * Lists all stories a user owns or collaborates on.
     *
     * @param userId the user's id
     * @return the list of stories, sorted by last updated time (most recent first)
     */
    @Transactional(readOnly = true)
    public List<StorySummary> listForUser(Long userId) {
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

    /**
     * Creates a new story.
     *
     * @param userId the user's id
     * @param requestedTitle the requested title for the story
     * @param description the story's description
     * @param requestedVisibility the requested visibility for the story
     * @return the created story summary
     */
    @Transactional
    public StorySummary create(Long userId, String requestedTitle, String description,
            StoryVisibility requestedVisibility) {
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        String title = requestedTitle == null ? "" : requestedTitle.strip();
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Title is required and must be at most " + MAX_TITLE_LENGTH + " characters");
        }

        StoryVisibility visibility =
                requestedVisibility == null ? StoryVisibility.PRIVATE : requestedVisibility;
        Story saved = stories.save(new Story(userId, title, description, visibility));
        return StorySummary.of(saved, "owner");
    }

    /**
     * Updates an existing story.
     *
     * @param userId the user's id
     * @param storyId the story's id
     * @param requestedTitle the requested title for the story
     * @param description the story's description
     * @param status the story's status
     * @return the updated story summary
     */
    @Transactional
    public StorySummary update(Long userId, Long storyId, String requestedTitle,
            String description, StoryStatus status) {
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        Story story = stories.findById(storyId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Story not found"));

        String role;
        if (story.getOwnerId().equals(userId)) {
            role = "owner";
        } else {
            CollaboratorRole collaboratorRole = collaborators
                    .findById(new CollaboratorId(storyId, userId))
                    .map(c -> c.getRole())
                    .orElse(null);
            if (collaboratorRole != CollaboratorRole.EDITOR) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Not allowed to edit this story");
            }
            role = "editor";
        }

        String title = requestedTitle == null ? "" : requestedTitle.strip();
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH || status == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Title and status are required, and the title must be at most "
                            + MAX_TITLE_LENGTH + " characters");
        }

        story.edit(title, description, status);
        return StorySummary.of(stories.saveAndFlush(story), role);
    }

    /**
     * Finds a story by its ID.
     *
     * @param storyId the story's id
     * @return the story, or empty if not found
     */
    @Transactional(readOnly = true)
    public Optional<Story> findById(Long storyId) {
        return stories.findById(storyId);
    }
}
