package com.team2c.forklore.story;

<<<<<<< HEAD
=======
import com.team2c.forklore.collaborator.CollaboratorId;
>>>>>>> main
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.user.UserRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** REST endpoints for listing, creating and deleting a user's stories, under {@code /api/users/{userId}/stories}. */
@RestController
@RequestMapping("/api/users/{userId}/stories")
public class StoryController {

    /** Longest title the {@code stories.title} column can hold. */
    private static final int MAX_TITLE_LENGTH = 1000;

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

    private final StoryRepository stories;
    private final UserRepository users;
<<<<<<< HEAD
    private final StoryNodeRepository storyNodes;
    private final StoryEdgeRepository edges;
=======
>>>>>>> main
    private final CollaboratorRepository collaborators;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param stories the repository used to find stories
     * @param users the repository used to check that the user exists
     * @param storyNodes the repository used to delete a story's chapters
     * @param edges the repository used to delete a story's choices
     * @param collaborators the repository used to delete a story's collaborators
     */
    public StoryController(StoryRepository stories, UserRepository users,
<<<<<<< HEAD
            StoryNodeRepository storyNodes, StoryEdgeRepository edges,
            CollaboratorRepository collaborators) {
        this.stories = stories;
        this.users = users;
        this.storyNodes = storyNodes;
        this.edges = edges;
=======
            CollaboratorRepository collaborators) {
        this.stories = stories;
        this.users = users;
>>>>>>> main
        this.collaborators = collaborators;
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
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        String title = request.title() == null ? "" : request.title().strip();
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Title is required and must be at most " + MAX_TITLE_LENGTH + " characters");
        }

        StoryVisibility visibility =
                request.visibility() == null ? StoryVisibility.PRIVATE : request.visibility();
        Story saved = stories.save(new Story(userId, title, request.description(), visibility));
        return StorySummary.of(saved, "owner");
    }

    /**
     * Deletes a story together with its chapters, choices and collaborators. Only the owner may
     * delete it.
     *
     * <p>The rows are removed child-first because the database has foreign keys to the story:
     * the start chapter is cleared from the story, then choices, collaborators, chapters, and
     * finally the story itself.
     *
     * @param userId the id of the user asking to delete; must be the owner
     * @param storyId the story's id
     * @return 204 once the story and everything in it is deleted
     * @throws ResponseStatusException with 404 if the user or story does not exist, or 403 if the
     *     user is not the owner
     */
    @DeleteMapping("/{storyId}")
    @Transactional
    public ResponseEntity<Void> deleteStory(@PathVariable Long userId, @PathVariable Long storyId) {
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        Story story = stories.findById(storyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Story not found"));
        // userId comes from the URL until login creates a session, so this only stops honest mistakes.
        if (!story.getOwnerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the owner can delete a story");
        }

        // stories.start_node_id points at a chapter, so it must be cleared before chapters go.
        story.setStartNodeId(null);
        stories.saveAndFlush(story);
        edges.deleteAll(edges.findByStoryId(storyId));
        collaborators.deleteAll(collaborators.findByIdStoryId(storyId));
        storyNodes.deleteAll(storyNodes.findByStoryId(storyId));
        stories.delete(story);
        return ResponseEntity.noContent().build();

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
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to edit this story");
            }
            role = "editor";
        }

        String title = request.title() == null ? "" : request.title().strip();
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH || request.status() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Title and status are required, and the title must be at most "
                            + MAX_TITLE_LENGTH + " characters");
        }

        story.edit(title, request.description(), request.status());
        return StorySummary.of(stories.saveAndFlush(story), role);
    }

}

