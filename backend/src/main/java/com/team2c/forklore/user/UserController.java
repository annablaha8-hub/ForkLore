package com.team2c.forklore.user;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for users, under {@code /api/users}. */
@RestController
@RequestMapping("/api/users")
public class UserController {

    /** JSON shape returned for each user. Never contains the password hash. */
    public record UserResponse(Long id, String username, String email) {
    }

    private final UserRepository users;

    /**
     * Creates the controller. Spring supplies the argument automatically.
     *
     * @param users the repository used to read users
     */
    public UserController(UserRepository users) {
        this.users = users;
    }

    /**
     * Lists every user.
     *
     * @return all users, possibly empty
     */
    @GetMapping
    public List<UserResponse> listAll() {
        return users.findAll().stream()
                .map(u -> new UserResponse(u.getId(), u.getUsername(), u.getEmail()))
                .toList();
    }
}
