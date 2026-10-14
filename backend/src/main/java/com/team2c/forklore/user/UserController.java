package com.team2c.forklore.user;

import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for users, under {@code /api/users}. */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final int MAX_USERNAME_LENGTH = 50;
    private static final int MAX_EMAIL_LENGTH = 255;

    /** JSON shape returned for each user. Never contains the password hash. */
    public record UserResponse(Long id, String username, String email) {
    }

    /** JSON body sent by the client to create a user. The password is plain text here only. */
    public record CreateUserRequest(String username, String email, String password) {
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
        if (username.length() > MAX_USERNAME_LENGTH || email.length() > MAX_EMAIL_LENGTH) {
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

    private static UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}