package com.team2c.forklore.user;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for reading and writing {@link User} rows in the database.
 *
 * <p>Spring Data JPA generates the implementation at startup, so no method bodies are needed.
 * Inherited methods such as {@code save}, {@code findById}, {@code findAll} and {@code delete}
 * come from {@link JpaRepository}.
 */
public interface UserRepository extends JpaRepository<User, Long> {
    /**
     * Finds a user by username, which is unique. Used by the login endpoint to look up an account.
     *
     * @param username the username to search for
     * @return the matching user, or empty if no user has that username
     */
    Optional<User> findByUsername(String username);
    
    /**
     * Finds a user by email address, which is unique.
     *
     * @param email the email address to search for
     * @return the matching user, or empty if no user has that email
     */
    Optional<User> findByEmail(String email);
}
