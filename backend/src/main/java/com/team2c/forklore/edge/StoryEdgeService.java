package com.team2c.forklore.edge;

import com.team2c.forklore.collab.StoryChanged;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryAuthorizationService;
import com.team2c.forklore.story.StoryRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Performs choice creation, editing, and deletion operations. */
@Service
public class StoryEdgeService {

    /** Longest choice text the {@code story_edges.label} column can hold. */
    static final int MAX_LABEL_LENGTH = 250;

    /*
     * The status of an edge operation.
     */
    public enum Status {
        SUCCESS,
        INVALID,
        NOT_FOUND
    }

    /** Publishes application events when a story's chapter graph changes. */
    private final ApplicationEventPublisher events;

    /**
     * The result of an edge operation.
     * @param status the outcome of the operation
     * @param edge the edge that was created or updated, or null if the operation failed
     */
    public record EdgeResult(Status status, StoryEdge edge) {
    }

    private final StoryEdgeRepository edges;
    private final StoryRepository stories;
    private final StoryNodeRepository storyNodes;
    private final StoryAuthorizationService authorization;

    /**
     * Creates a new story edge service.
     *
     * @param edges the repository for managing story edges
     * @param stories the repository for managing stories
     * @param storyNodes the repository for managing story nodes
     * @param authorization the service for checking story permissions
     */
    public StoryEdgeService(StoryEdgeRepository edges, StoryRepository stories,
            StoryNodeRepository storyNodes, StoryAuthorizationService authorization,
            ApplicationEventPublisher events) {
        this.edges = edges;
        this.stories = stories;
        this.storyNodes = storyNodes;
        this.authorization = authorization;
        this.events = events;
    }

    /**
     * Lists all edges in a story.
     *
     * @param storyId the story's id
     * @param userId the authenticated user's id
     * @return the list of edges, or empty if the story does not exist
     */
    @Transactional(readOnly = true)
    public Optional<List<StoryEdge>> listForStory(Long storyId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return Optional.empty();
        }
        return Optional.of(edges.findByStoryId(storyId));
    }

    /**
     * Creates a new story edge.
     *
     * @param storyId the story's id
     * @param fromNodeId the id of the node the edge starts from
     * @param toNodeId the id of the node the edge ends at
     * @param label the label for the edge
     * @param userId the authenticated user's id
     * @return the result of the operation
     */
    @Transactional
    public EdgeResult create(Long storyId, Long userId, Long fromNodeId, Long toNodeId, String label) {
        authorization.requireEditAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return new EdgeResult(Status.NOT_FOUND, null);
        }
        if (fromNodeId == null || toNodeId == null || fromNodeId.equals(toNodeId)
                || storyNodes.findByIdAndStoryId(fromNodeId, storyId).isEmpty()
                || storyNodes.findByIdAndStoryId(toNodeId, storyId).isEmpty()) {
            return new EdgeResult(Status.INVALID, null);
        }

        int displayOrder = edges.findMaxDisplayOrder(storyId, fromNodeId) + 1;
        StoryEdge saved = edges.save(
                new StoryEdge(storyId, fromNodeId, toNodeId, label, displayOrder));

        events.publishEvent(new StoryChanged(storyId, "edge-created"));

        return new EdgeResult(Status.SUCCESS, saved);
    }

    /**
     * Updates an existing story edge.
     *
     * @param storyId the story's id
     * @param edgeId the edge's id
     * @param requestedLabel the new label for the edge
     * @param userId the authenticated user's id
     * @return the result of the operation
     */
    @Transactional
    public EdgeResult update(Long storyId, Long edgeId, Long userId, String requestedLabel) {
        authorization.requireEditAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return new EdgeResult(Status.NOT_FOUND, null);
        }
        String label = requestedLabel == null || requestedLabel.isBlank()
                ? null : requestedLabel.strip();
        if (label != null && label.length() > MAX_LABEL_LENGTH) {
            return new EdgeResult(Status.INVALID, null);
        }
        return edges.findByIdAndStoryId(edgeId, storyId)
                .map(edge -> {
                    edge.relabel(label);
                    StoryEdge saved = edges.saveAndFlush(edge);

                    events.publishEvent(new StoryChanged(storyId, "edge-updated"));

                    return new EdgeResult(Status.SUCCESS, saved);
                })
                .orElseGet(() -> new EdgeResult(Status.NOT_FOUND, null));
    }

    /**
     * Deletes a story edge.
     *
     * @param storyId the story's id
     * @param edgeId the edge's id
     * @param userId the authenticated user's id
     * @return the result of the operation
     */
    @Transactional
    public Status delete(Long storyId, Long edgeId, Long userId) {
        authorization.requireEditAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return Status.NOT_FOUND;
        }
        StoryEdge edge = edges.findByIdAndStoryId(edgeId, storyId).orElse(null);
        if (edge == null) {
            return Status.NOT_FOUND;
        }

        Story story = stories.findById(storyId).orElseThrow();
        boolean destinationIsStart = edge.getToNodeId().equals(story.getStartNodeId());
        int incoming = edges.findByStoryIdAndToNodeId(storyId, edge.getToNodeId()).size();
        if (!destinationIsStart && incoming < 2) {
            return Status.INVALID;
        }
        edges.delete(edge);
        
        events.publishEvent(new StoryChanged(storyId, "edge-deleted"));

        return Status.SUCCESS;
    }
}
