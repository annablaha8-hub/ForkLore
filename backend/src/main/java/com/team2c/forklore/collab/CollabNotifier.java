package com.team2c.forklore.collab;

import com.team2c.forklore.collaborator.CollaboratorRole;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClient;

/** Tells the collaboration server when someone's access to a story changes. */
@Component
public class CollabNotifier {

    private static final Logger LOG = LoggerFactory.getLogger(CollabNotifier.class);

    /**
     * A change to one user's access to a story.
     *
     * @param previousRole the role before the change
     * @param role the new role, or null if the user was removed from the story
     */
    public record AccessChanged(Long storyId, Long userId, CollaboratorRole previousRole,
            CollaboratorRole role) {
    }

    private final RestClient client;
    private final String url;
    private final String secret;

    public CollabNotifier(@Value("${forklore.collab.url:}") String url,
        @Value("${forklore.collab.secret:}") String secret) {
        this.url = url;
        this.secret = secret;

        SimpleClientHttpRequestFactory requestFactory =
                new SimpleClientHttpRequestFactory();

        // Don't let an unavailable collaboration server hold up the application.
        requestFactory.setConnectTimeout(Duration.ofSeconds(2));
        requestFactory.setReadTimeout(Duration.ofSeconds(2));

        this.client = RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onAccessChanged(AccessChanged event) {
        post("/internal/access-changed", Map.of(
                "storyId", event.storyId(),
                "userId", event.userId(),
                "previousRole", roleName(event.previousRole()),
                "role", roleName(event.role())));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onStoryChanged(StoryChanged event) {
        post("/internal/story-changed", Map.of("storyId", event.storyId(), "type", event.type()));
    }

    /** The name sent to the collaboration server; "NONE" stands for no access at all. */
    private static String roleName(CollaboratorRole role) {
        return role == null ? "NONE" : role.name();
    }

    private void post(String path, Map<String, Object> body) {
        if (url.isBlank()) {
            return; // Collaboration server not configured (tests, local runs without it).
        }
        try {
            client.post().uri(url + path)
                    .header("x-internal-secret", secret)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve().toBodilessEntity();
        } catch (RuntimeException e) {
            LOG.warn("Could not notify the collaboration server", e);
        }
    }
}