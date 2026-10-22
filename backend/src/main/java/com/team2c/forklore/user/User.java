package com.team2c.forklore.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * A registered user of Forklore. Hibernate maps each instance to one row of the {@code users}
 * table, and creates that table from this class when the application starts.
 *
 * <p>The password is never stored directly. Only a hash is kept in {@code passwordHash}.
 */
@Entity
// The table is named "users" because "user" is a reserved word in several databases.
@Table(name = "users")
public class User {

    /** Database-generated primary key. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Login name. Must be unique. */
    @Column(nullable = false, unique = true, length = 50)
    private String username;

    /** Email address. Must be unique. */
    @Column(nullable = false, unique = true, length = 255)
    private String email;

    /** BCrypt hash of the user's password. */
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    /** When the row was first saved. Set automatically and never changed afterward. */
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    /** When the row was last saved. Updated automatically on every change. */
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** Required by JPA so Hibernate can create instances. Not for application code. */
    protected User() {
    }

    /**
     * Creates a new user that has not been saved yet.
     *
     * @param username the unique login name
     * @param email the unique email address
     * @param passwordHash the already-hashed password, never the plain text
     */
    public User(String username, String email, String passwordHash) {
        this.username = username;
        this.email = email;
        this.passwordHash = passwordHash;
    }

    /** Fills in both timestamps just before the user is first inserted. */
    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    /** Refreshes the update timestamp just before an existing user is saved. */
    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    /**
     * Changes the login name. The new name must still be unique.
     *
     * @param username the new username
     */
    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    /**
     * Changes the email address. The new address must still be unique.
     *
     * @param email the new email address
     */
    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    /**
     * Replaces the stored password hash. The password is never stored directly.
     *
     * @param passwordHash the already-hashed new password, never the plain text
     */
    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}