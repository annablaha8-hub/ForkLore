package com.team2c.forklore.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Resolves the authenticated user identity from a validated JWT. */
@Component
public class CurrentUser {

    /**
     * Returns the numeric user ID stored in the token subject.
     *
     * @param jwt the validated JWT of the current request
     * @return the authenticated user's ID
     * @throws ResponseStatusException with 401 when the token has no valid user ID
     */
    public Long requireId(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "A user token is required");
        }
        try {
            // JwtService writes the database user ID as the subject; do not trust a caller-supplied ID.
            long userId = Long.parseLong(jwt.getSubject());
            if (userId <= 0) {
                throw new NumberFormatException("User ID must be positive");
            }
            return userId;
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "The token does not identify a valid user");
        }
    }

    /**
     * Requires a route user ID to match the authenticated caller.
     *
     * @param requestedId the user ID in the route
     * @param jwt the validated JWT of the current request
     * @return the authenticated user's ID
     * @throws ResponseStatusException with 403 when the route names another user
     */
    public Long requireMatchingId(Long requestedId, Jwt jwt) {
        Long authenticatedId = requireId(jwt);
        if (!authenticatedId.equals(requestedId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You cannot act on another user's account");
        }
        return authenticatedId;
    }
}
