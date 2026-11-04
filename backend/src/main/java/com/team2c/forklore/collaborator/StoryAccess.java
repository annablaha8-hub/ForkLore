package com.team2c.forklore.collaborator;

import com.team2c.forklore.story.Story;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Answers what a user may do with a story. Shared by every controller that changes one. */
@Component
public class StoryAccess {

    private final CollaboratorRepository collaborators;

    public StoryAccess(CollaboratorRepository collaborators) {
        this.collaborators = collaborators;
    }

    /** The user's role in the story, or null if they are not part of it. */
    public CollaboratorRole roleOf(Story story, Long userId) {
        if (userId == null) {
            return null;
        }
        if (story.getOwnerId().equals(userId)) {
            return CollaboratorRole.OWNER;
        }
        return collaborators.findById(new CollaboratorId(story.getId(), userId))
                .map(Collaborator::getRole)
                .orElse(null);
    }

    /**
     * Lets only the owner and editors through.
     *
     * @throws ResponseStatusException 400 if actorId is missing, 403 if the user may not edit
     */
    public void requireEdit(Story story, Long actorId) {
        if (actorId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "actorId is required");
        }
        CollaboratorRole role = roleOf(story, actorId);
        if (role == null || !role.canEdit()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to edit this story");
        }
    }
}