package com.team2c.forklore.collab;

import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Lets the collaboration server read a chapter's saved text to seed a new document. */
@RestController
@RequestMapping("/internal/collab")
public class CollabInternalController {

    /** JSON body returned to the collaboration server. */
    public record ChapterText(String content) {
    }

    private final StoryNodeRepository storyNodes;
    private final String secret;

    public CollabInternalController(StoryNodeRepository storyNodes,
            @Value("${forklore.collab.secret:}") String secret) {
        this.storyNodes = storyNodes;
        this.secret = secret;
    }

    /** @return 200 with the saved Markdown, 403 without the shared secret, 404 if unknown */
    @GetMapping("/stories/{storyId}/nodes/{nodeId}/content")
    @Transactional(readOnly = true)
    public ChapterText content(@PathVariable Long storyId, @PathVariable Long nodeId,
            @RequestHeader(value = "X-Internal-Secret", required = false) String provided) {
        if (secret.isBlank() || provided == null || !MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8), provided.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Internal use only");
        }
        StoryNode node = storyNodes.findByIdAndStoryId(nodeId, storyId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter not found"));
        return new ChapterText(node.getContent());
    }
}