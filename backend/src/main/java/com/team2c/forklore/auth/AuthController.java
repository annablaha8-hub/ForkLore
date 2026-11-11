package com.team2c.forklore.auth;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for authentication. The React login screen calls these under {@code /api/auth}.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /** JSON body sent by the client when logging in. */
    public record LoginRequest(String username, String password) {
    }

    /** JSON body returned after a successful login. Never contains the password or its hash. */
    public record LoginResponse(Long id, String username, String accessToken) {
    }

    private final AuthService authService;
    private final JwtService jwtService;

    /**
     * Creates the controller. Spring supplies both arguments automatically.
     *
     * @param authService the service used to check account credentials
     * @param jwtService the service used to issue an access token after successful login
     */
    public AuthController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    /**
     * Checks a username and password against the database.
     *
     * <p>The same 401 response is used whether the username or the password is wrong, so the
     * response does not reveal which usernames exist.
     *
     * @param request the username and password from the request body
     * @return 200 with the user's id and username if the credentials match, 400 if either field
     *     is missing, or 401 if the credentials do not match
     */
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest request) {
        if (request.username() == null || request.password() == null) {
            return ResponseEntity.badRequest().build();
        }

        return authService.authenticate(request.username(), request.password())
                .map(user -> ResponseEntity.ok(new LoginResponse(user.getId(), user.getUsername(),
                        jwtService.generateToken(user.getId()))))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
    }
}