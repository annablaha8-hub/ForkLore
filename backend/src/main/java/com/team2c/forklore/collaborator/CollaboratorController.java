package com.team2c.forklore.collaborator;

import com.team2c.forklore.auth.CurrentUser;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for a story's collaborators, under {@code /api/stories/{storyId}/collaborators}. */
@RestController
@RequestMapping("/api/stories/{storyId}/collaborators")
public class CollaboratorController {

    /** @param username who to add */
    public record AddCollaboratorRequest(String username, CollaboratorRole role) {
    }

    /** Role OWNER transfers the story to that collaborator. */
    public record ChangeRoleRequest(CollaboratorRole role) {
    }

    public record CollaboratorResponse(Long userId, String username, CollaboratorRole role) {
    }

    private final CollaboratorService collaboratorService;
    private final CurrentUser currentUser;

    public CollaboratorController(CollaboratorService collaboratorService,
            CurrentUser currentUser) {
        this.collaboratorService = collaboratorService;
        this.currentUser = currentUser;
    }

    /**
     * Lists the owner first, then every collaborator. Any member of the story may ask.
     *
     * @throws ResponseStatusException 404 if the story or actor does not exist, 403 if the actor
     *     is not given access to the story
     */
    @GetMapping
    public List<CollaboratorResponse> list(@PathVariable Long storyId,
            @AuthenticationPrincipal Jwt jwt) {
        return collaboratorService.list(storyId, currentUser.requireId(jwt)).stream()
                .map(CollaboratorController::toResponse)
                .toList();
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
    public CollaboratorResponse add(@PathVariable Long storyId,
            @RequestBody AddCollaboratorRequest request, @AuthenticationPrincipal Jwt jwt) {
        return toResponse(collaboratorService.add(storyId, currentUser.requireId(jwt), request.username(),
                request.role()));
    }

    /**
     * Changes a collaborator's role. Role OWNER transfers the story: the target becomes the
     * owner and the previous owner becomes an editor.
     *
     * @throws ResponseStatusException 400 if the role is missing or the target is the owner;
     *     403 if the actor is not the owner; 404 if the story, actor or collaborator is unknown
     */
    @PutMapping("/{userId}")
    public CollaboratorResponse changeRole(@PathVariable Long storyId, @PathVariable Long userId,
            @RequestBody ChangeRoleRequest request, @AuthenticationPrincipal Jwt jwt) {
        return toResponse(collaboratorService.changeRole(storyId, currentUser.requireId(jwt), userId,
                request.role()));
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
    public void remove(@PathVariable Long storyId, @PathVariable Long userId,
            @AuthenticationPrincipal Jwt jwt) {
        collaboratorService.remove(storyId, currentUser.requireId(jwt), userId);
    }

    private static CollaboratorResponse toResponse(CollaboratorService.CollaboratorInfo info) {
        return new CollaboratorResponse(info.userId(), info.username(), info.role());
    }
}