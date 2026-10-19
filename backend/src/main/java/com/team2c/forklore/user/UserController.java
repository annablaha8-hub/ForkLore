package com.team2c.forklore.user;

import java.util.List;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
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

    private static final int MAX_USERNAME_LENGTH = 50;
    private static final int MAX_EMAIL_LENGTH = 255;
    private static final int MAX_PASSWORD_LENGTH = 72;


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

    private final UserRepository users;
    private final PasswordEncoder encoder;

    /**
     * Creates the controller. Spring supplies both arguments automatically.
     *
     * @param users the repository used to read and write users
     * @param encoder the encoder used to hash passwords before they are stored
     */
    public UserController(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    /**
     * Lists every user.
     *
     * @return all users, possibly empty
     */
    @GetMapping
    public List<UserResponse> listAll() {
        return users.findAll().stream()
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
        if (isBlank(request.username()) || isBlank(request.email())
                || isBlank(request.password())) {
            return ResponseEntity.badRequest().build();
        }

        String username = request.username().trim();
        String email = request.email().trim();
        if (username.length() > MAX_USERNAME_LENGTH || email.length() > MAX_EMAIL_LENGTH
                || request.password().length() > MAX_PASSWORD_LENGTH) {
            return ResponseEntity.badRequest().build();
        }
        if (users.existsByUsernameIgnoreCase(username) || users.existsByEmailIgnoreCase(email)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        String passwordHash = encoder.encode(request.password());
        try {
            User saved = users.saveAndFlush(new User(username, email, passwordHash));
            return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(saved));
        } catch (DataIntegrityViolationException e) {
            // Two requests can pass the checks above at once. The database's unique constraint
            // rejects the second one, and that is reported as a conflict, not a server error.
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    /**
     * Changes a user's password after checking the current one.
     *
     * @param id the id of the user whose password is changing
     * @param request the current and new plain-text passwords from the request body
     * @return 204 on success, 400 if a field is missing, blank, too long, or the new password
     *     equals the current one, 401 if the current password is wrong, or 404 if the user does
     *     not exist
     */
    @PutMapping("/{id}/password")
    public ResponseEntity<Void> changePassword(
            @PathVariable Long id, @RequestBody ChangePasswordRequest request) {
        if (isBlank(request.currentPassword()) || isBlank(request.newPassword())
                || request.newPassword().length() > MAX_PASSWORD_LENGTH
                || request.newPassword().equals(request.currentPassword())) {
            return ResponseEntity.badRequest().build();
        }

        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        User user = found.get();
        if (!encoder.matches(request.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        user.setPasswordHash(encoder.encode(request.newPassword()));
        users.saveAndFlush(user);
        return ResponseEntity.noContent().build();
    }

    /**
     * Changes a user's username.
     *
     * @param id the id of the user whose username is changing
     * @param request the new username from the request body
     * @return 200 with the updated user, 400 if the username is missing, blank, or too long, 404 if
     *     the user does not exist, or 409 if the username is already taken
     */
    @PutMapping("/{id}/username")
    public ResponseEntity<UserResponse> changeUsername(
            @PathVariable Long id, @RequestBody ChangeUsernameRequest request) {
        if (isBlank(request.username())) {
            return ResponseEntity.badRequest().build();
        }
        String username = request.username().trim();
        if (username.length() > MAX_USERNAME_LENGTH) {
            return ResponseEntity.badRequest().build();
        }

        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        User user = found.get();
        // Changing only the capitalization of your own name is allowed, so skip the check then
        boolean sameNameIgnoringCase = user.getUsername().equalsIgnoreCase(username);
        if (!sameNameIgnoringCase && users.existsByUsernameIgnoreCase(username)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        user.setUsername(username);
        try {
            return ResponseEntity.ok(toResponse(users.saveAndFlush(user)));
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    private static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}