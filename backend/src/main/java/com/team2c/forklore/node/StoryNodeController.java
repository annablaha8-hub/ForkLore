package com.team2c.forklore.node;

import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.UserRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for reading and editing story nodes, under {@code /api/stories/{storyId}/nodes}. */
@RestController
@RequestMapping("/api/stories/{storyId}/nodes")
public class StoryNodeController {

    /** JSON body sent by the client when creating a node. */
    public record CreateNodeRequest(Long authorId, String title, String content) {
    }

    /** JSON body sent by the client when the editor saves a node. */
    public record UpdateNodeRequest(String title, String content) {
    }

    /** JSON body returned for a node. */
    public record NodeResponse(Long id, Long storyId, Long authorId, String title, String content,
            LocalDateTime createdAt, LocalDateTime updatedAt) {

        static NodeResponse of(StoryNode node) {
            return new NodeResponse(node.getId(), node.getStoryId(), node.getAuthorId(),
                    node.getTitle(), node.getContent(), node.getCreatedAt(), node.getUpdatedAt());
        }
    }

    private final StoryNodeRepository storyNodes;
    private final StoryRepository stories;
    private final UserRepository users;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param storyNodes the repository used to read and write nodes
     * @param stories the repository used to check that the story exists
     * @param users the repository used to check that the author exists
     */
    public StoryNodeController(StoryNodeRepository storyNodes, StoryRepository stories,
            UserRepository users) {
        this.storyNodes = storyNodes;
        this.stories = stories;
        this.users = users;
    }

    /**
     * Lists every node in a story.
     *
     * @param storyId the story's id
     * @return 200 with the story's nodes, possibly empty, or 404 if the story does not exist
     */
    @GetMapping
    public ResponseEntity<List<NodeResponse>> getStoryNodes(@PathVariable Long storyId) {
        if (!stories.existsById(storyId)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(
                storyNodes.findByStoryId(storyId).stream().map(NodeResponse::of).toList());
    }

    /**
     * Loads one node so the editor can display it.
     *
     * @param storyId the story the node must belong to
     * @param nodeId the node's id
     * @return 200 with the node, or 404 if the story does not exist or the node is not in it
     */
    @GetMapping("/{nodeId}")
    public ResponseEntity<NodeResponse> getStoryNode(@PathVariable Long storyId,
            @PathVariable Long nodeId) {
        if (!stories.existsById(storyId)) {
            return ResponseEntity.notFound().build();
        }
        return storyNodes.findByIdAndStoryId(nodeId, storyId)
                .map(node -> ResponseEntity.ok(NodeResponse.of(node)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    /**
     * Creates a new node in a story.
     *
     * @param storyId the story to add the node to
     * @param request the author, title and content
     * @return 201 with the saved node, 400 if a field is missing, the title is blank or the
     *     author does not exist, or 404 if the story does not exist
     */
    @PostMapping
    public ResponseEntity<NodeResponse> createStoryNode(@PathVariable Long storyId,
            @RequestBody CreateNodeRequest request) {
        if (!stories.existsById(storyId)) {
            return ResponseEntity.notFound().build();
        }
        if (request.authorId() == null || !isValid(request.title(), request.content())
                || !users.existsById(request.authorId())) {
            return ResponseEntity.badRequest().build();
        }
        StoryNode saved = storyNodes.save(
                new StoryNode(storyId, request.authorId(), request.title(), request.content()));
        return ResponseEntity.status(HttpStatus.CREATED).body(NodeResponse.of(saved));
    }

    /**
     * Saves the editor's changes to a node's title and content.
     *
     * @param storyId the story the node must belong to
     * @param nodeId the node's id
     * @param request the new title and content
     * @return 200 with the updated node, 400 if a field is missing or the title is blank, or 404
     *     if the story does not exist or the node is not in it
     */
    @PutMapping("/{nodeId}")
    public ResponseEntity<NodeResponse> updateStoryNode(@PathVariable Long storyId,
            @PathVariable Long nodeId, @RequestBody UpdateNodeRequest request) {
        if (!stories.existsById(storyId)) {
            return ResponseEntity.notFound().build();
        }
        if (!isValid(request.title(), request.content())) {
            return ResponseEntity.badRequest().build();
        }
        return storyNodes.findByIdAndStoryId(nodeId, storyId)
                .map(node -> {
                    node.edit(request.title(), request.content());
                    return ResponseEntity.ok(NodeResponse.of(storyNodes.saveAndFlush(node)));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private static boolean isValid(String title, String content) {
        return title != null && !title.isBlank() && content != null;
    }
}