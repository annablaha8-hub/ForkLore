package com.team2c.forklore.user;

import java.util.List;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Performs account creation and profile/password updates. */
@Service
public class UserService {

    private static final int MAX_USERNAME_LENGTH = 50;
    private static final int MAX_EMAIL_LENGTH = 255;
    private static final int MAX_PASSWORD_LENGTH = 72;

    /**
     * Represents the possible outcomes of a user creation attempt.
     * Created: the user was created successfully.
     * Invalid: the request was missing a required field or exceeded a length limit.
     * Conflict: the username or email is already in use.
     */
    public enum CreateStatus {
        CREATED,
        INVALID,
        CONFLICT
    }

    /**
     * Represents the result of a user creation attempt.
     *
     * @param status the outcome of the attempt
     * @param user the created user, or null if the attempt failed
     */
    public record CreateResult(CreateStatus status, User user) {
    }

    /**
     * Represents the possible outcomes of a password change attempt.
     * Updated: the password was changed successfully.
     * Invalid: the request was missing a required field or exceeded a length limit.
     * Not Found: the user with the specified ID was not found.
     * Unauthorized: the current password provided does not match the stored password.
     */
    public enum PasswordChangeStatus {
        UPDATED,
        INVALID,
        NOT_FOUND,
        UNAUTHORIZED
    }

    /**
     * Represents the possible outcomes of a username change attempt.
     * Updated: the username was changed successfully.
     * Invalid: the request was missing a required field or exceeded a length limit.
     * Not Found: the user with the specified ID was not found.
     * Conflict: the requested username is already in use.
     */
    public enum UsernameChangeStatus {
        UPDATED,
        INVALID,
        NOT_FOUND,
        CONFLICT
    }

    /**
     * Represents the result of a username change attempt.
     *
     * @param status the outcome of the attempt
     * @param user the updated user, or null if the attempt failed
     */
    public record UsernameChangeResult(UsernameChangeStatus status, User user) {
    }

    private final UserRepository users;
    private final PasswordEncoder encoder;

    /**
     * Creates the service. Spring supplies both arguments automatically.
     *
     * @param users the repository used to look up users
     * @param encoder the password encoder used to hash passwords
     */
    public UserService(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    /**
     * Lists all users.
     *
     * @return the list of all users
     */
    @Transactional(readOnly = true)
    public List<User> listAll() {
        return users.findAll();
    }

    /**
     * Creates a new user.
     *
     * @param username the username for the new user
     * @param email the email for the new user
     * @param password the password for the new user
     * @return the result of the creation attempt
     */
    @Transactional
    public CreateResult create(String username, String email, String password) {
        if (isBlank(username) || isBlank(email) || isBlank(password)) {
            return new CreateResult(CreateStatus.INVALID, null);
        }

        String normalizedUsername = username.trim();
        String normalizedEmail = email.trim();
        if (normalizedUsername.length() > MAX_USERNAME_LENGTH
                || normalizedEmail.length() > MAX_EMAIL_LENGTH
                || password.length() > MAX_PASSWORD_LENGTH) {
            return new CreateResult(CreateStatus.INVALID, null);
        }
        if (users.existsByUsernameIgnoreCase(normalizedUsername)
                || users.existsByEmailIgnoreCase(normalizedEmail)) {
            return new CreateResult(CreateStatus.CONFLICT, null);
        }

        String passwordHash = encoder.encode(password);
        User saved = users.saveAndFlush(
                new User(normalizedUsername, normalizedEmail, passwordHash));
        return new CreateResult(CreateStatus.CREATED, saved);
    }

    /**
     * Changes the password for a user.
     *
     * @param id the ID of the user
     * @param currentPassword the user's current password
     * @param newPassword the new password
     * @return the result of the password change attempt
     */
    @Transactional
    public PasswordChangeStatus changePassword(
            Long id, String currentPassword, String newPassword) {
        if (isBlank(currentPassword) || isBlank(newPassword)
                || newPassword.length() > MAX_PASSWORD_LENGTH
                || newPassword.equals(currentPassword)) {
            return PasswordChangeStatus.INVALID;
        }

        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return PasswordChangeStatus.NOT_FOUND;
        }

        User user = found.get();
        if (!encoder.matches(currentPassword, user.getPasswordHash())) {
            return PasswordChangeStatus.UNAUTHORIZED;
        }

        user.setPasswordHash(encoder.encode(newPassword));
        users.saveAndFlush(user);
        return PasswordChangeStatus.UPDATED;
    }

    /**
     * Changes the username for a user.
     *
     * @param id the ID of the user
     * @param requestedUsername the new username
     * @return the result of the username change attempt
     */
    @Transactional
    public UsernameChangeResult changeUsername(Long id, String requestedUsername) {
        if (isBlank(requestedUsername)) {
            return new UsernameChangeResult(UsernameChangeStatus.INVALID, null);
        }
        String username = requestedUsername.trim();
        if (username.length() > MAX_USERNAME_LENGTH) {
            return new UsernameChangeResult(UsernameChangeStatus.INVALID, null);
        }

        Optional<User> found = users.findById(id);
        if (found.isEmpty()) {
            return new UsernameChangeResult(UsernameChangeStatus.NOT_FOUND, null);
        }

        User user = found.get();
        boolean sameNameIgnoringCase = user.getUsername().equalsIgnoreCase(username);
        if (!sameNameIgnoringCase && users.existsByUsernameIgnoreCase(username)) {
            return new UsernameChangeResult(UsernameChangeStatus.CONFLICT, null);
        }

        user.setUsername(username);
        return new UsernameChangeResult(UsernameChangeStatus.UPDATED,
                users.saveAndFlush(user));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
