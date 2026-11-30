package com.team2c.forklore.story;

import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorId;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Applies story visibility and collaborator-role rules to story operations. Public and unlisted
 * stories are readable by authenticated users; private stories are readable only by members.
 */
@Service
public class StoryAuthorizationService {

    private final StoryRepository stories;
    private final CollaboratorRepository collaborators;

    /**
     * Creates an Story Auth Service with the given repositories.
     * @param stories story repository
     * @param collaborators collaborator repository
     */
    public StoryAuthorizationService(StoryRepository stories, CollaboratorRepository collaborators) {
        this.stories = stories;
        this.collaborators = collaborators;
    }

    /** Returns the user's role in the story, or throws 403 if the user is not a member. */
    @Transactional(readOnly = true)
    public CollaboratorRole requireMemberRole(Long storyId, Long userId) {
        Story story = requireStory(storyId);
        if (story.getOwnerId().equals(userId)) {
            return CollaboratorRole.OWNER;
        }
        return collaborators.findById(new CollaboratorId(storyId, userId))
                .map(Collaborator::getRole)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "You are not a collaborator on this story"));
    }

    /**
     * Loads a story only when the user may read it.
     *
     * @param storyId the story's ID
     * @param userId the authenticated user's ID
     * @return the readable story
     */
    @Transactional(readOnly = true)
    public Story requireReadAccess(Long storyId, Long userId) {
        Story story = requireStory(storyId);
        if (story.getVisibility() != StoryVisibility.PRIVATE
                || isMember(story, userId)) {
            return story;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You do not have permission to read this story");
    }

    /**
     * Loads a story only when the user may leave comments on it.
     *
     * @param storyId the story's ID
     * @param userId the authenticated user's ID
     * @return the story
     */
    @Transactional(readOnly = true)
    public Story requireCommentAccess(Long storyId, Long userId) {
        Story story = requireStory(storyId);
        CollaboratorRole role = memberRoleOrNull(story, userId);
        if (role != null && role.canComment()) {
            return story;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You do not have permission to comment on this story");
    }

    /**
     * Loads a story only when the user may edit it.
     *
     * @param storyId the story's ID
     * @param userId the authenticated user's ID
     * @return the editable story
     */
    @Transactional(readOnly = true)
    public Story requireEditAccess(Long storyId, Long userId) {
        Story story = requireStory(storyId);
        if (story.getOwnerId().equals(userId)) {
            return story;
        }
        CollaboratorRole role = collaborators
                .findById(new CollaboratorId(storyId, userId))
                .map(collaborator -> collaborator.getRole())
                .orElse(null);
        if (role != null && role.canEdit()) {
            return story;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You do not have permission to edit this story");
    }

    /**
     * Loads a story or throws 404.
     *
     * @param storyId the story's ID
     * @return the story
     */
    private Story requireStory(Long storyId) {
        return stories.findById(storyId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Story not found"));
    }

    /**
     * Returns true if the user is the story's owner or a collaborator.
     *
     * @param story the story
     * @param userId the user's ID
     * @return true if the user is a member of the story
     */
    private boolean isMember(Story story, Long userId) {
        return memberRoleOrNull(story, userId) != null;
    }

    /**
     * Returns the user's role in the story, or null if they are not a member.
     *
     * @param story the story
     * @param userId the user's ID
     * @return the role, or null
     */
    private CollaboratorRole memberRoleOrNull(Story story, Long userId) {
        if (story.getOwnerId().equals(userId)) {
            return CollaboratorRole.OWNER;
        }
        return collaborators.findById(new CollaboratorId(story.getId(), userId))
                .map(Collaborator::getRole)
                .orElse(null);
    }
}
