package com.team2c.forklore.collab;

import com.team2c.forklore.collaborator.CollaboratorRole;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.RestClient;

/** Tells the collaboration server when someone's access to a story changes. */
@Component
public class CollabNotifier {

    private static final Logger LOG = LoggerFactory.getLogger(CollabNotifier.class);

    /** @param role the new role, or null if the user was removed from the story */
    public record AccessChanged(Long storyId, Long userId, CollaboratorRole role) {
    }

    private final RestClient client = RestClient.create();
    private final String url;
    private final String secret;

    public CollabNotifier(@Value("${forklore.collab.url:}") String url,
            @Value("${forklore.collab.secret:}") String secret) {
        this.url = url;
        this.secret = secret;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onAccessChanged(AccessChanged event) {
        if (url.isBlank()) {
            return; // Collaboration server not configured (tests, local runs without it).
        }
        try {
            client.post().uri(url + "/internal/access-changed")
                    .header("x-internal-secret", secret)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("storyId", event.storyId(), "userId", event.userId(),
                            "role", event.role() == null ? "NONE" : event.role().name()))
                    .retrieve().toBodilessEntity();
        } catch (RuntimeException e) {
            LOG.warn("Could not notify the collaboration server", e);
        }
    }
}