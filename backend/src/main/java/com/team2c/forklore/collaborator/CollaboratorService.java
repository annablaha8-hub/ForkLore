package com.team2c.forklore.collaborator;

import com.team2c.forklore.collab.CollabNotifier;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Performs collaborator management and ownership-transfer operations. */
@Service
public class CollaboratorService {

    /*
     * Information about a collaborator in a story.
     */
    public record CollaboratorInfo(Long userId, String username, CollaboratorRole role) {
    }

    private final CollaboratorRepository collaborators;
    private final StoryRepository stories;
    private final UserRepository users;
    private final ApplicationEventPublisher events;

    /*
     * Creates a new collaborator service.
     *
     * @param collaborators the repository for managing collaborators
     * @param stories the repository for managing stories
     * @param users the repository for managing users
     */
    public CollaboratorService(CollaboratorRepository collaborators, StoryRepository stories,
            UserRepository users, ApplicationEventPublisher events) {
        this.collaborators = collaborators;
        this.stories = stories;
        this.users = users;
        this.events = events;
    }

    /*
     * Lists all collaborators in a story.
     *
     * @param storyId the story's id
     * @param actorId the id of the user requesting the list
     * @return the list of collaborators
     */
    @Transactional(readOnly = true)
    public List<CollaboratorInfo> list(Long storyId, Long actorId) {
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

        List<CollaboratorInfo> result = new ArrayList<>();
        result.add(new CollaboratorInfo(story.getOwnerId(),
                users.findById(story.getOwnerId()).orElseThrow().getUsername(),
                CollaboratorRole.OWNER));
        for (Collaborator row : rows) {
            User user = byId.get(row.getId().getUserId());
            result.add(new CollaboratorInfo(user.getId(), user.getUsername(), row.getRole()));
        }
        return result;
    }

    /*
     * Adds a new collaborator to a story.
     *
     * @param storyId the story's id
     * @param actorId the id of the user requesting the addition
     * @param username the username of the user to add
     * @param role the role of the collaborator
     * @return the info about the added collaborator
     */
    @Transactional
    public CollaboratorInfo add(Long storyId, Long actorId, String username,
            CollaboratorRole role) {
        Story story = requireStory(storyId);
        requireManager(story, actorId);
        if (username == null || username.isBlank()
                || role == null || role == CollaboratorRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A username and a role of EDITOR, COMMENTER or VIEWER are required");
        }
        User target = users.findByUsernameIgnoreCase(username.trim()).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (roleOf(story, target.getId()) != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already part of this story");
        }

        collaborators.save(new Collaborator(storyId, target.getId(), role));
        return new CollaboratorInfo(target.getId(), target.getUsername(), role);
    }

    /*
     * Changes the role of a collaborator in a story.
     *
     * @param storyId the story's id
     * @param actorId the id of the user requesting the change
     * @param userId the id of the user whose role is to be changed
     * @param requestedRole the new role for the collaborator
     * @return the info about the updated collaborator
     */
    @Transactional
    public CollaboratorInfo changeRole(Long storyId, Long actorId, Long userId,
            CollaboratorRole requestedRole) {
        Story story = requireStory(storyId);
        requireManager(story, actorId);
        if (requestedRole == null) {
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
        CollaboratorRole previousRole = target.getRole();

        if (requestedRole == CollaboratorRole.OWNER) {
            Long previousOwner = story.getOwnerId();
            collaborators.delete(target);
            story.transferOwnership(userId);
            stories.save(story);
            Collaborator demoted = collaborators.findById(new CollaboratorId(storyId, previousOwner))
                    .orElse(new Collaborator(storyId, previousOwner, CollaboratorRole.EDITOR));
            demoted.setRole(CollaboratorRole.EDITOR);
            collaborators.save(demoted);
            // Both people's access changed, so both are told.
            events.publishEvent(new CollabNotifier.AccessChanged(
                    storyId, userId, previousRole, CollaboratorRole.OWNER));
            events.publishEvent(new CollabNotifier.AccessChanged(
                    storyId, previousOwner, CollaboratorRole.OWNER, CollaboratorRole.EDITOR));
            return new CollaboratorInfo(userId, username, CollaboratorRole.OWNER);
        }

        target.setRole(requestedRole);
        collaborators.save(target);
        events.publishEvent(
                new CollabNotifier.AccessChanged(storyId, userId, previousRole, requestedRole));

        return new CollaboratorInfo(userId, username, requestedRole);
    }

    /*
     * Removes a collaborator from a story.
     *
     * @param storyId the story's id
     * @param actorId the id of the user requesting the removal
     * @param userId the id of the user to remove
     */
    @Transactional
    public void remove(Long storyId, Long actorId, Long userId) {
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
        CollaboratorRole previousRole = target.getRole();
        collaborators.delete(target);
        events.publishEvent(new CollabNotifier.AccessChanged(storyId, userId, previousRole, null));
    }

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

    /**
     * Requires that the given user is the owner of the story.
     *
     * @param story the story
     * @param actorId the id of the user to check
     */
    private void requireManager(Story story, Long actorId) {
        requireUser(actorId);
        if (!isManager(story, actorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the owner can manage collaborators");
        }
    }

    /**
     * Checks if the given user is the owner of the story.
     *
     * @param story the story
     * @param userId the id of the user to check
     * @return true if the user is the owner, false otherwise
     */
    private boolean isManager(Story story, Long userId) {
        CollaboratorRole role = roleOf(story, userId);
        return role != null && role.canManageCollaborators();
    }

    /**
     * Gets the role of a user in a story.
     *
     * @param story the story
     * @param userId the id of the user to check
     * @return the role of the user, or null if not a collaborator
     */
    private CollaboratorRole roleOf(Story story, Long userId) {
        if (story.getOwnerId().equals(userId)) {
            return CollaboratorRole.OWNER;
        }
        return collaborators.findById(new CollaboratorId(story.getId(), userId))
                .map(Collaborator::getRole)
                .orElse(null);
    }
}