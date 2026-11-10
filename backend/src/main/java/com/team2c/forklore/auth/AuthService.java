package com.team2c.forklore.auth;

import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Performs account credential checks for authentication. */
@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;

    /**
     * Creates the service. Spring supplies both arguments automatically.
     *
     * @param users the repository used to look up accounts
     * @param encoder the password encoder used to check passwords
     */
    public AuthService(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    /**
     * Finds an account with matching credentials.
     *
     * @param username the submitted username
     * @param password the submitted plain-text password
     * @return the matching user, or empty when the credentials do not match
     */
    @Transactional(readOnly = true)
    public Optional<User> authenticate(String username, String password) {
        if (username == null || password == null) {
            return Optional.empty();
        }
        return users.findByUsername(username)
                .filter(user -> encoder.matches(password, user.getPasswordHash()));
    }
}
