package com.team2c.forklore.edge;

import com.team2c.forklore.collaborator.StoryAccess;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for story edges, under {@code /api/stories/{storyId}/edges}. */
@RestController
@RequestMapping("/api/stories/{storyId}/edges")
public class StoryEdgeController {

    /** Longest choice text the {@code story_edges.label} column can hold. */
    static final int MAX_LABEL_LENGTH = 250;

    /**
     * JSON body sent when linking two chapters that already exist.
     *
     * @param actorId the user making the choice, or null when there is no actor
     * @param fromNodeId the chapter the reader is leaving
     * @param toNodeId the chapter the reader arrives at
     * @param label the choice text, or null when there is none
     */
    public record CreateEdgeRequest(Long actorId, Long fromNodeId, Long toNodeId, String label) { }

    /**
     * JSON body sent when the author edits a choice's text.
     *
     * @param actorId the user editing the choice, or null when there is no actor
     * @param label the new choice text; blank or omitted clears it
     */
    public record UpdateEdgeRequest(Long actorId, String label) {
    }

    /** JSON body returned for one choice. */
    public record EdgeResponse(Long id, Long storyId, Long fromNodeId, Long toNodeId, String label,
            int displayOrder) {

        /** Copies a saved edge into the JSON shape returned to the client. */
        public static EdgeResponse of(StoryEdge edge) {
            return new EdgeResponse(edge.getId(), edge.getStoryId(), edge.getFromNodeId(),
                    edge.getToNodeId(), edge.getLabel(), edge.getDisplayOrder());
        }
    }

    private final StoryEdgeRepository edges;
    private final StoryRepository stories;
    private final StoryNodeRepository storyNodes;
    private final StoryAccess access;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param edges the repository used to read and write edges
     * @param stories the repository used to check that the story exists
     * @param storyNodes the repository used to check that both nodes belong to the story
     */
    public StoryEdgeController(StoryEdgeRepository edges, StoryRepository stories,
            StoryNodeRepository storyNodes, StoryAccess access) {
        this.edges = edges;
        this.stories = stories;
        this.storyNodes = storyNodes;
        this.access = access;
    }

    /**
     * Lists every edge in a story, for drawing the graph.
     *
     * @param storyId the story's id
     * @return 200 with the edges, possibly empty, or 404 if the story does not exist
     */
    @GetMapping
    public ResponseEntity<List<EdgeResponse>> listEdges(@PathVariable Long storyId) {
        if (!stories.existsById(storyId)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(edges.findByStoryId(storyId).stream().map(EdgeResponse::of).toList());
    }

    /**
     * Creates a choice between two chapters that already exist.
     *
     * <p>The new choice is placed after the choices that already leave the same chapter.
     * A request that names the same chapter twice, or a chapter from another story, is rejected.
     *
     * @param storyId the story both chapters must belong to
     * @param request the chapter being left, the chapter being arrived at, and the choice text
     * @return 201 with the choice, 400 if the request is invalid, 403 if the user is not allowed 
     *     to edit the story, or 404 if the story does not exist
     */
    @PostMapping
    public ResponseEntity<EdgeResponse> createEdge(@PathVariable Long storyId,
            @RequestBody CreateEdgeRequest request) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        access.requireEdit(story, request.actorId());

        // Missing chapter, a choice that returns to the same chapter, or a chapter from another story.
        if (request.fromNodeId() == null || request.toNodeId() == null
                || request.fromNodeId().equals(request.toNodeId())
                || storyNodes.findByIdAndStoryId(request.fromNodeId(), storyId).isEmpty()
                || storyNodes.findByIdAndStoryId(request.toNodeId(), storyId).isEmpty()) {
            return ResponseEntity.badRequest().build();
        }

        // First choice leaving this chapter is 0, because the lookup returns -1 when there are none.
        int displayOrder = edges.findMaxDisplayOrder(storyId, request.fromNodeId()) + 1;
        StoryEdge saved = edges.save(new StoryEdge(storyId, request.fromNodeId(), request.toNodeId(),
                request.label(), displayOrder));
        return ResponseEntity.status(HttpStatus.CREATED).body(EdgeResponse.of(saved));
    }

    /**
     * Changes the choice text of an edge. The chapters it connects and its place among the
     * choices leaving the same chapter are left as they are.
     *
     * @param storyId the story the edge must belong to
     * @param edgeId the edge's id
     * @param request the new choice text; blank or omitted clears it
     * @return 200 with the updated choice, 400 if the text is longer than
     *     {@value #MAX_LABEL_LENGTH} characters, 403 if the user is not allowed
     *     to edit the story, or 404 if the story or edge does not exist
     */
    @PutMapping("/{edgeId}")
    public ResponseEntity<EdgeResponse> updateEdge(@PathVariable Long storyId,
            @PathVariable Long edgeId, @RequestBody UpdateEdgeRequest request) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        access.requireEdit(story, request.actorId());
        String label = request.label() == null || request.label().isBlank()
                ? null : request.label().strip();
        if (label != null && label.length() > MAX_LABEL_LENGTH) {
            return ResponseEntity.badRequest().build();
        }
        return edges.findByIdAndStoryId(edgeId, storyId)
                .map(edge -> {
                    edge.relabel(label);
                    return ResponseEntity.ok(EdgeResponse.of(edges.saveAndFlush(edge)));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    /**
     * Deletes an edge. The two nodes are left in place.
     *
     * <p>The destination must already have another incoming edge, so deleting this one cannot
     * leave it unreachable. The start node is the exception: it stays reachable with no incoming
     * edges.
     *
     * @param storyId the story the edge must belong to
     * @param edgeId the edge's id
     * @return 204 if deleted, 400 if the destination would be left with no incoming edge, 403 
     *     if the user is not allowed to edit the story, or 404 if the story or edge does not exist
     */
    @DeleteMapping("/{edgeId}")
    public ResponseEntity<Void> deleteEdge(@PathVariable Long storyId, @PathVariable Long edgeId,
            @RequestParam(required = false) Long actorId) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return ResponseEntity.notFound().build();
        }
        access.requireEdit(story, actorId);
        StoryEdge edge = edges.findByIdAndStoryId(edgeId, storyId).orElse(null);
        if (edge == null) {
            return ResponseEntity.notFound().build();
        }

        // Check if the destination would be left with no incoming edge.
        // The start node is the exception: it stays reachable with no incoming edges.
        boolean destinationIsStart = edge.getToNodeId().equals(story.getStartNodeId());
        int incoming = edges.findByStoryIdAndToNodeId(storyId, edge.getToNodeId()).size();
        if (!destinationIsStart && incoming < 2) {
            return ResponseEntity.badRequest().build();
        }
        edges.delete(edge);
        return ResponseEntity.noContent().build();
    }
}
