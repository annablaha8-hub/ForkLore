package com.team2c.forklore.collab;

import com.team2c.forklore.auth.CurrentUser;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.StoryAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Tells the collaboration server what the caller may do with one chapter. */
@RestController
@RequestMapping("/api/stories/{storyId}/nodes/{nodeId}/collab-access")
public class CollabAccessController {

    /** JSON body returned to the collaboration server. */
    public record CollabAccess(Long userId, CollaboratorRole role, boolean canEdit) {
    }

    private final StoryAuthorizationService authorization;
    private final StoryNodeRepository storyNodes;
    private final CurrentUser currentUser;

    public CollabAccessController(StoryAuthorizationService authorization,
            StoryNodeRepository storyNodes, CurrentUser currentUser) {
        this.authorization = authorization;
        this.storyNodes = storyNodes;
        this.currentUser = currentUser;
    }

    /**
     * @return 200 with the caller's role, 403 if not a collaborator, 404 if the story or chapter
     *     does not exist
     */
    @GetMapping
    public CollabAccess get(@PathVariable Long storyId, @PathVariable Long nodeId,
            @AuthenticationPrincipal Jwt jwt) {
        Long userId = currentUser.requireId(jwt);
        CollaboratorRole role = authorization.requireMemberRole(storyId, userId);
        if (storyNodes.findByIdAndStoryId(nodeId, storyId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter not found");
        }
        return new CollabAccess(userId, role, role.canEdit());
    }
}