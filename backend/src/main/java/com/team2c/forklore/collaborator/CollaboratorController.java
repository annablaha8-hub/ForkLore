package com.team2c.forklore.collaborator;

import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** REST endpoints for a story's collaborators, under {@code /api/stories/{storyId}/collaborators}. */
@RestController
@RequestMapping("/api/stories/{storyId}/collaborators")
public class CollaboratorController {

    /** @param actorId the user making the request; @param username who to add */
    public record AddCollaboratorRequest(Long actorId, String username, CollaboratorRole role) {
    }

    /** Role OWNER transfers the story to that collaborator. */
    public record ChangeRoleRequest(Long actorId, CollaboratorRole role) {
    }

    public record CollaboratorResponse(Long userId, String username, CollaboratorRole role) {
    }

    private final CollaboratorRepository collaborators;
    private final StoryRepository stories;
    private final UserRepository users;

    public CollaboratorController(CollaboratorRepository collaborators, StoryRepository stories,
            UserRepository users) {
        this.collaborators = collaborators;
        this.stories = stories;
        this.users = users;
    }

    /**
     * Lists the owner first, then every collaborator. Any member of the story may ask.
     *
     * @throws ResponseStatusException 404 if the story or actor does not exist, 403 if the actor
     *     is not given access to the story
     */
    @GetMapping
    public List<CollaboratorResponse> list(@PathVariable Long storyId, @RequestParam Long actorId) {
        Story story = requireStory(storyId);
        requireUser(actorId);
        if (roleOf(story, actorId) == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not part of this story");
        }

        List<Collaborator> rows = collaborators.findByIdStoryId(storyId).stream()
                .filter(c -> !c.getId().getUserId().equals(story.getOwnerId()))
                .toList();
        Map<Long, User> byId = users.findAllById(
                        rows.stream().map(c -> c.getId().getUserId()).toList()).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        List<CollaboratorResponse> result = new ArrayList<>();
        result.add(new CollaboratorResponse(story.getOwnerId(),
                users.findById(story.getOwnerId()).orElseThrow().getUsername(),
                CollaboratorRole.OWNER));
        for (Collaborator row : rows) {
            User user = byId.get(row.getId().getUserId());
            result.add(new CollaboratorResponse(user.getId(), user.getUsername(), row.getRole()));
        }
        return result;
    }

    /**
     * Adds a user to the story. Only the owner may do this, and OWNER cannot be granted here.
     *
     * @throws ResponseStatusException 400 for a missing username or role, or role OWNER; 403 if
     *     the actor is not the owner; 404 if the story, actor or username is unknown; 409 if the
     *     user is already the owner or a collaborator
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CollaboratorResponse add(@PathVariable Long storyId,
            @RequestBody AddCollaboratorRequest request) {
        Story story = requireStory(storyId);
        requireManager(story, request.actorId());
        if (request.username() == null || request.username().isBlank()
                || request.role() == null || request.role() == CollaboratorRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A username and a role of EDITOR, COMMENTER or VIEWER are required");
        }
        User target = users.findByUsernameIgnoreCase(request.username().trim()).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (roleOf(story, target.getId()) != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already part of this story");
        }

        collaborators.save(new Collaborator(storyId, target.getId(), request.role()));
        return new CollaboratorResponse(target.getId(), target.getUsername(), request.role());
    }

    /**
     * Changes a collaborator's role. Role OWNER transfers the story: the target becomes the
     * owner and the previous owner becomes an editor.
     *
     * @throws ResponseStatusException 400 if the role is missing or the target is the owner;
     *     403 if the actor is not the owner; 404 if the story, actor or collaborator is unknown
     */
    @PutMapping("/{userId}")
    @Transactional
    public CollaboratorResponse changeRole(@PathVariable Long storyId, @PathVariable Long userId,
            @RequestBody ChangeRoleRequest request) {
        Story story = requireStory(storyId);
        requireManager(story, request.actorId());
        if (request.role() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A role is required");
        }
        if (userId.equals(story.getOwnerId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The owner's role cannot be changed; transfer ownership instead");
        }
        Collaborator target = collaborators.findById(new CollaboratorId(storyId, userId))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Collaborator not found"));
        String username = users.findById(userId).orElseThrow().getUsername();

        if (request.role() == CollaboratorRole.OWNER) {
            Long previousOwner = story.getOwnerId();
            collaborators.delete(target);
            story.transferOwnership(userId);
            stories.save(story);
            Collaborator demoted = collaborators.findById(new CollaboratorId(storyId, previousOwner))
                    .orElse(new Collaborator(storyId, previousOwner, CollaboratorRole.EDITOR));
            demoted.setRole(CollaboratorRole.EDITOR);
            collaborators.save(demoted);
            return new CollaboratorResponse(userId, username, CollaboratorRole.OWNER);
        }

        target.setRole(request.role());
        collaborators.save(target);
        return new CollaboratorResponse(userId, username, request.role());
    }

    /**
     * Removes a collaborator. The owner may remove anyone; a collaborator may remove
     * themselves. The owner can never be removed.
     * 
     * @throws ResponseStatusException 404 if the story or actor does not exist, 403 if the actor is
     *     neither the owner nor the collaborator being removed, 400 if the target is the owner, or
     *     404 if the target is not a collaborator of the story
     */
    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void remove(@PathVariable Long storyId, @PathVariable Long userId,
            @RequestParam Long actorId) {
        Story story = requireStory(storyId);
        requireUser(actorId);
        boolean leaving = actorId.equals(userId);
        if (!leaving && !isManager(story, actorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the owner can remove others");
        }
        if (userId.equals(story.getOwnerId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The owner cannot be removed; transfer ownership first");
        }
        Collaborator target = collaborators.findById(new CollaboratorId(storyId, userId))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Collaborator not found"));
        collaborators.delete(target);
    }

    // ---- helpers ----

    private Story requireStory(Long storyId) {
        return stories.findById(storyId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Story not found"));
    }

    private void requireUser(Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "actorId is required");
        }
        if (!users.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
    }

    private void requireManager(Story story, Long actorId) {
        requireUser(actorId);
        if (!isManager(story, actorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the owner can manage collaborators");
        }
    }

    private boolean isManager(Story story, Long userId) {
        CollaboratorRole role = roleOf(story, userId);
        return role != null && role.canManageCollaborators();
    }

    /** The user's role in the story, or null if they are not part of it. */
    private CollaboratorRole roleOf(Story story, Long userId) {
        if (story.getOwnerId().equals(userId)) {
            return CollaboratorRole.OWNER;
        }
        return collaborators.findById(new CollaboratorId(story.getId(), userId))
                .map(Collaborator::getRole)
                .orElse(null);
    }
}