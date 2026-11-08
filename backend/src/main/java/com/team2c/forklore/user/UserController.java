package com.team2c.forklore.user;

import com.team2c.forklore.auth.CurrentUser;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for users, under {@code /api/users}. */
@RestController
@RequestMapping("/api/users")
public class UserController {

    /** JSON shape returned for each user. Never contains the password hash. */
    public record UserResponse(Long id, String username, String email) {
    }

    /** JSON body sent by the client to create a user. The password is plain text here only. */
    public record CreateUserRequest(String username, String email, String password) {
    }

    /** JSON body sent by the client to change a password. Both values are plain text here only. */
    public record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    /** JSON body sent by the client to change a username. */
    public record ChangeUsernameRequest(String username) {
    }

    private final UserService userService;
    private final CurrentUser currentUser;

    /**
     * Creates the controller. Spring supplies both arguments automatically.
     *
     * @param userService the service used to manage user accounts
     */
    public UserController(UserService userService, CurrentUser currentUser) {
        this.userService = userService;
        this.currentUser = currentUser;
    }

    /**
     * Lists every user.
     *
     * @return all users, possibly empty
     */
    @GetMapping
    public List<UserResponse> listAll() {
        return userService.listAll().stream()
                .map(UserController::toResponse)
                .toList();
    }

    /**
     * Creates a new user. The password is hashed before it is saved, and is never returned.
     *
     * @param request the username, email, and plain-text password from the request body
     * @return 201 with the new user, 400 if a field is missing, blank, or too long, or 409 if
     *     the username or email is already taken
     */
    @PostMapping
    public ResponseEntity<UserResponse> create(@RequestBody CreateUserRequest request) {
        try {
            UserService.CreateResult result = userService.create(
                    request.username(), request.email(), request.password());
            return switch (result.status()) {
                case CREATED -> ResponseEntity.status(HttpStatus.CREATED)
                        .body(toResponse(result.user()));
                case INVALID -> ResponseEntity.badRequest().build();
                case CONFLICT -> ResponseEntity.status(HttpStatus.CONFLICT).build();
            };
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    /**
     * Changes a user's password after checking the current one.
     *
     * @param id the id of the user whose password is changing
     * @param request the current and new plain-text passwords from the request body
     * @return 204 on success, 400 if a field is missing, blank, too long, or the new password
     *     equals the current one, 401 if the current password is wrong, 403 if the route user
     *     differs from the authenticated user, or 404 if the user does not exist
     */
    @PutMapping("/{id}/password")
    public ResponseEntity<Void> changePassword(
            @PathVariable Long id, @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        currentUser.requireMatchingId(id, jwt);
        return switch (userService.changePassword(
                id, request.currentPassword(), request.newPassword())) {
            case UPDATED -> ResponseEntity.noContent().build();
            case INVALID -> ResponseEntity.badRequest().build();
            case NOT_FOUND -> ResponseEntity.notFound().build();
            case UNAUTHORIZED -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        };
    }

    /**
     * Changes a user's username.
     *
     * @param id the id of the user whose username is changing
     * @param request the new username from the request body
     * @return 200 with the updated user, 400 if the username is missing, blank, or too long, 403
     *     if the route user differs from the authenticated user, 404 if the user does not exist,
     *     or 409 if the username is already taken
     */
    @PutMapping("/{id}/username")
    public ResponseEntity<UserResponse> changeUsername(
            @PathVariable Long id, @RequestBody ChangeUsernameRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        currentUser.requireMatchingId(id, jwt);
        try {
            UserService.UsernameChangeResult result =
                    userService.changeUsername(id, request.username());
            return switch (result.status()) {
                case UPDATED -> ResponseEntity.ok(toResponse(result.user()));
                case INVALID -> ResponseEntity.badRequest().build();
                case NOT_FOUND -> ResponseEntity.notFound().build();
                case CONFLICT -> ResponseEntity.status(HttpStatus.CONFLICT).build();
            };
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    private static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail());
    }
}