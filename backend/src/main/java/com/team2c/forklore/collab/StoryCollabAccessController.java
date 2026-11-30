package com.team2c.forklore.collab;

import com.team2c.forklore.auth.CurrentUser;
import com.team2c.forklore.collab.CollabAccessController.CollabAccess;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.story.StoryAuthorizationService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tells the collaboration server whether the caller may join a story's presence channel. */
@RestController
@RequestMapping("/api/stories/{storyId}/collab-access")
public class StoryCollabAccessController {

    private final StoryAuthorizationService authorization;
    private final CurrentUser currentUser;

    public StoryCollabAccessController(StoryAuthorizationService authorization,
            CurrentUser currentUser) {
        this.authorization = authorization;
        this.currentUser = currentUser;
    }

    /** @return 200 with the caller's role, 403 if not a member, 404 if the story is unknown */
    @GetMapping
    public CollabAccess get(@PathVariable Long storyId, @AuthenticationPrincipal Jwt jwt) {
        Long userId = currentUser.requireId(jwt);
        CollaboratorRole role = authorization.requireMemberRole(storyId, userId);
        return new CollabAccess(userId, role, role.canEdit());
    }
}