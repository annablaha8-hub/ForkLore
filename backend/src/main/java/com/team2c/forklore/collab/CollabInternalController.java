package com.team2c.forklore.collab;

import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeDocService;
import com.team2c.forklore.node.StoryNodeRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.NoSuchElementException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Lets the collaboration server read and save chapters. Every endpoint needs the shared secret in
 * the {@code X-Internal-Secret} header; a missing or wrong secret is a 403.
 */
@RestController
@RequestMapping("/internal/collab")
public class CollabInternalController {

    /** JSON body returned to the collaboration server. */
    public record ChapterText(String content) {
    }

    /** JSON body holding a chapter's Yjs state as Base64. */
    public record StoredState(String state) {
    }

    /** JSON body the collaboration server sends to save a chapter. */
    public record Snapshot(String state, String content) {
    }

    /** JSON body saying whether the Markdown fitted in {@code story_nodes.content}. */
    public record SnapshotResult(boolean contentSaved) {
    }

    private final StoryNodeRepository storyNodes;
    private final StoryNodeDocService docService;
    private final String secret;

    /**
     * Creates the controller. Spring supplies the arguments automatically.
     *
     * @param storyNodes the repository for chapters
     * @param docService the service that stores chapter states
     * @param secret the shared secret, empty when the collaboration server is not configured
     */
    public CollabInternalController(StoryNodeRepository storyNodes,
            StoryNodeDocService docService,
            @Value("${forklore.collab.secret:}") String secret) {
        this.storyNodes = storyNodes;
        this.docService = docService;
        this.secret = secret;
    }

    /** @return 200 with the saved Markdown, 403 without the shared secret, 404 if unknown */
    @GetMapping("/stories/{storyId}/nodes/{nodeId}/content")
    @Transactional(readOnly = true)
    public ChapterText content(@PathVariable Long storyId, @PathVariable Long nodeId,
            @RequestHeader(value = "X-Internal-Secret", required = false) String provided) {
        requireSecret(provided);
        StoryNode node = storyNodes.findByIdAndStoryId(nodeId, storyId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter not found"));
        return new ChapterText(node.getContent());
    }

    /** @return 200 with the stored Yjs state (Base64), 403 without the secret, 404 if none yet */
    @GetMapping("/stories/{storyId}/nodes/{nodeId}/ydoc")
    public StoredState state(@PathVariable Long storyId, @PathVariable Long nodeId,
            @RequestHeader(value = "X-Internal-Secret", required = false) String provided) {
        requireSecret(provided);
        return docService.loadState(storyId, nodeId)
                .map(bytes -> new StoredState(Base64.getEncoder().encodeToString(bytes)))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No saved state"));
    }

    /**
     * Saves a chapter's Yjs state and, when it fits, its Markdown.
     *
     * @return 200 saying whether the Markdown fitted, 400 for a missing field or bad Base64, 403
     *     without the secret, 404 if the chapter is not in the story
     */
    @PutMapping("/stories/{storyId}/nodes/{nodeId}/snapshot")
    public SnapshotResult snapshot(@PathVariable Long storyId, @PathVariable Long nodeId,
            @RequestBody Snapshot body,
            @RequestHeader(value = "X-Internal-Secret", required = false) String provided) {
        requireSecret(provided);
        if (body.state() == null || body.content() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "state and content are required");
        }
        byte[] state;
        try {
            state = Base64.getDecoder().decode(body.state());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "state is not valid Base64");
        }
        try {
            return new SnapshotResult(
                    docService.saveSnapshot(storyId, nodeId, state, body.content()));
        } catch (NoSuchElementException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter not found");
        }
    }

    /** Rejects a request whose secret is missing or wrong, in constant time. */
    private void requireSecret(String provided) {
        if (secret.isBlank() || provided == null || !MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8),
                provided.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Internal use only");
        }
    }
}