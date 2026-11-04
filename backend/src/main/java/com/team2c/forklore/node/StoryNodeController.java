package com.team2c.forklore.node;

import com.team2c.forklore.collaborator.StoryAccess;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeController.EdgeResponse;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for reading and editing story nodes, under {@code /api/stories/{storyId}/nodes}. */
@RestController
@RequestMapping("/api/stories/{storyId}/nodes")
public class StoryNodeController {

    /**
     * Largest chapter text, in UTF-8 bytes, that the {@code content} TEXT column can hold. Counted
     * in bytes because accented letters and emoji take more than one byte each.
     */
    static final int MAX_CONTENT_BYTES = 65_535;

    /**
     * JSON body sent by the client when creating a chapter.
     *
     * @param authorId the user writing the chapter
     * @param title required chapter title
     * @param content chapter text; an empty string is allowed, null is not
     * @param fromNodeId omitted only for the opening chapter; otherwise the chapter being branched from
     * @param label choice text for the new branch, ignored when {@code fromNodeId} is omitted
     */
    public record CreateNodeRequest(Long authorId, String title, String content, Long fromNodeId,
            String label) {
    }

    /**
     * JSON body sent by the client when the editor saves a node.
     *
     * @param actorId the user saving the node
     * @param title the updated chapter title
     * @param content the updated chapter text
     */
    public record UpdateNodeRequest(Long actorId, String title, String content) { }

    /** JSON body returned for a node. */
    public record NodeResponse(Long id, Long storyId, Long authorId, String title, String content,
            LocalDateTime createdAt, LocalDateTime updatedAt) {

        /** Copies a saved chapter into the JSON shape returned to the client. */
        static NodeResponse of(StoryNode node) {
            return new NodeResponse(node.getId(), node.getStoryId(), node.getAuthorId(),
                    node.getTitle(), node.getContent(), node.getCreatedAt(), node.getUpdatedAt());
        }
    }

    /**
     * JSON body returned after creating a node. {@code edge} is null when this was the story's
     * first chapter.
     */
    public record CreateNodeResponse(NodeResponse node, EdgeResponse edge) {
    }

    private final StoryNodeRepository storyNodes;
    private final StoryEdgeRepository edges;
    private final StoryRepository stories;
    private final UserRepository users;
    private final StoryAccess access;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param storyNodes the repository used to read and write nodes
     * @param edges the repository used to create the branch edge
     * @param stories the repository used to check that the story exists and set the start node
     * @param users the repository used to check that the author exists
     */
    public StoryNodeController(StoryNodeRepository storyNodes, StoryEdgeRepository edges,
            StoryRepository stories, UserRepository users, StoryAccess access) {
        this.storyNodes = storyNodes;
        this.edges = edges;
        this.stories = stories;
        this.users = users;
        this.access = access;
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
     * <p>With no {@code fromNodeId}, the node becomes the story's start chapter (only allowed when
     * the story has none yet). With a {@code fromNodeId}, the node is created and an edge is
     * added from that parent, which is what the graph "branch" button uses.
     *
     * @param storyId the story to add the node to
     * @param request the author, title, content, optional parent node and choice label
     * @return 201 with the node and optional edge, 400 if the request is invalid (including content
     *     over {@value #MAX_CONTENT_BYTES} bytes), or 404 if the story does not exist
     */
    @PostMapping
    @Transactional
    public ResponseEntity<CreateNodeResponse> createStoryNode(@PathVariable Long storyId,
            @RequestBody CreateNodeRequest request) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        if (request.authorId() == null || !isValid(request.title(), request.content())
                || !users.existsById(request.authorId())) {
            return ResponseEntity.badRequest().build();
        }
        access.requireEdit(story, request.authorId());

        // If the node is the story's first chapter, set the start node and create the node
        if (request.fromNodeId() == null) {
            if (story.getStartNodeId() != null || !storyNodes.findByStoryId(storyId).isEmpty()) {
                return ResponseEntity.badRequest().build();
            }
            StoryNode saved = storyNodes.save(
                    new StoryNode(storyId, request.authorId(), request.title(), request.content()));
            story.setStartNodeId(saved.getId());
            stories.saveAndFlush(story);
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(new CreateNodeResponse(NodeResponse.of(saved), null));
        }

        if (storyNodes.findByIdAndStoryId(request.fromNodeId(), storyId).isEmpty()) {
            return ResponseEntity.badRequest().build();
        }

        // A later chapter is saved together with the choice that reaches it.
        StoryNode saved = storyNodes.save(
                new StoryNode(storyId, request.authorId(), request.title(), request.content()));
        // First choice leaving this chapter is 0, because the lookup returns -1 when there are none.
        int displayOrder = edges.findMaxDisplayOrder(storyId, request.fromNodeId()) + 1;
        StoryEdge edge = edges.save(new StoryEdge(storyId, request.fromNodeId(), saved.getId(),
                request.label(), displayOrder));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CreateNodeResponse(NodeResponse.of(saved), EdgeResponse.of(edge)));
    }

    /**
     * Saves the editor's changes to a node's title and content.
     *
     * @param storyId the story the node must belong to
     * @param nodeId the node's id
     * @param request the new title and content
     * @return 200 with the updated node, 400 if a field is missing, the title is blank, or the content
     *     is over {@value #MAX_CONTENT_BYTES} bytes, or 404 if the story does not exist or the
     *     node is not in it
     */
    @PutMapping("/{nodeId}")
    public ResponseEntity<NodeResponse> updateStoryNode(@PathVariable Long storyId,
            @PathVariable Long nodeId, @RequestBody UpdateNodeRequest request) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        access.requireEdit(story, request.actorId());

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

    /**
     * Deletes a node and its edges.
     *
     * @param storyId the story the node must belong to
     * @param nodeId the node's id
     * @return 204 if the node and its incoming edges were deleted, 400 if the node is the start
     *     node or still has children, or 404 if the story does not exist or the node is not in it
     */
    @DeleteMapping("/{nodeId}")
    @Transactional
    public ResponseEntity<Void> deleteStoryNode(@PathVariable Long storyId,
            @PathVariable Long nodeId, @RequestParam(required = false) Long actorId) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        access.requireEdit(story, actorId);

        StoryNode node = storyNodes.findByIdAndStoryId(nodeId, storyId).orElse(null);
        if (node == null) {
            return ResponseEntity.notFound().build();
        }

        // Start node cannot be deleted. 
        // TODO: In a later sprint, we might want to allow deleting 
        // (but immediately replacing it with a new empty start node).
        if (nodeId.equals(story.getStartNodeId())) {
            return ResponseEntity.badRequest().build();
        }

        // Leaf-only: cannot delete a node that still has branches.
        if (edges.existsByStoryIdAndFromNodeId(storyId, nodeId)) {
            return ResponseEntity.badRequest().build();
        }

        edges.deleteAll(edges.findByStoryIdAndToNodeId(storyId, nodeId));
        storyNodes.delete(node);
        return ResponseEntity.noContent().build();
    }

    /**
     * A chapter needs a non-blank title. The body may be empty, since a chapter can be created
     * before any text is written, but it may not be missing or longer than
     * {@link #MAX_CONTENT_BYTES} bytes.
     */
    private static boolean isValid(String title, String content) {
        return title != null && !title.isBlank() && content != null
                && content.getBytes(StandardCharsets.UTF_8).length <= MAX_CONTENT_BYTES;
    }
}
