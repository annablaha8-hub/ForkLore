package com.team2c.forklore.node;

import com.team2c.forklore.comment.CommentRepository;
import com.team2c.forklore.bookmark.BookmarkRepository;
import com.team2c.forklore.collab.StoryChanged;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryAuthorizationService;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Performs chapter creation, editing, and deletion operations. */
@Service
public class StoryNodeService {

    /** Longest content the {@code story_nodes.content} column can hold. */
    static final int MAX_CONTENT_BYTES = 65_535;

    /*
     * The status of a node operation.
     */
    public enum Status {
        SUCCESS,
        INVALID,
        NOT_FOUND
    }

    /**
     * The result of a node operation.
     * @param status the outcome of the operation
     * @param node the node that was created or updated, or null if the operation failed
     * @param edge the edge that was created, or null if no edge was created
     */
    public record CreateResult(Status status, StoryNode node, StoryEdge edge) {
    }

    /**
     * The result of a node update operation.
     * @param status the outcome of the operation
     * @param node the node that was updated, or null if the operation failed
     */
    public record UpdateResult(Status status, StoryNode node) {
    }

    private final StoryNodeRepository storyNodes;
    private final StoryNodeDocRepository docs;
    private final StoryEdgeRepository edges;
    private final StoryRepository stories;
    private final UserRepository users;
    private final StoryAuthorizationService authorization;
    private final CommentRepository comments;
    private final ApplicationEventPublisher events;
    private final BookmarkRepository bookmarks;

    /**
     * Creates a new story node service.
     *
     * @param storyNodes the repository for managing story nodes
     * @param docs the repository for the stored collaborative state of chapters
     * @param edges the repository for managing story edges
     * @param stories the repository for managing stories
     * @param users the repository for managing users
     * @param authorization the service for checking story permissions
     * @param events publishes graph changes so collaborators can be told
     * @param bookmarks the repository used to delete readers' bookmarks in a deleted node
    * @param comments the repository used to delete a chapter's comments
    */
    public StoryNodeService(StoryNodeRepository storyNodes, StoryNodeDocRepository docs,
            StoryEdgeRepository edges, StoryRepository stories, UserRepository users,
            StoryAuthorizationService authorization, ApplicationEventPublisher events,
            BookmarkRepository bookmarks, CommentRepository comments) {
        this.storyNodes = storyNodes;
        this.docs = docs;
        this.edges = edges;
        this.stories = stories;
        this.users = users;
        this.authorization = authorization;
        this.events = events;
        this.bookmarks = bookmarks;
        this.comments = comments;
    }

    /**
     * Lists all nodes in a story.
     *
     * @param storyId the story's id
     * @param userId the authenticated user's id
     * @return the list of nodes, or empty if the story does not exist
     */
    @Transactional(readOnly = true)
    public Optional<List<StoryNode>> listForStory(Long storyId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return Optional.empty();
        }
        return Optional.of(storyNodes.findByStoryId(storyId));
    }

    /**
     * Finds a node by its ID and the story it belongs to.
     *
     * @param storyId the story's id
     * @param nodeId the node's id
     * @param userId the authenticated user's id
     * @return the node, or empty if not found
     */
    @Transactional(readOnly = true)
    public Optional<StoryNode> findByIdAndStoryId(Long storyId, Long nodeId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        return storyNodes.findByIdAndStoryId(nodeId, storyId);
    }

    /**
     * Creates a new story node.
     *
     * @param storyId the story's id
     * @param authorId the author's id
     * @param title the node's title
     * @param content the node's content
     * @param fromNodeId the id of the node the edge starts from, or null if creating the start node
     * @param label the label for the edge, or null if not creating an edge
     * @return the result of the operation
     */
    @Transactional
    public CreateResult create(Long storyId, Long authorId, String title, String content,
            Long fromNodeId, String label) {
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return new CreateResult(Status.NOT_FOUND, null, null);
        }
        authorization.requireEditAccess(storyId, authorId);
        if (authorId == null || !isValid(title, content) || !users.existsById(authorId)) {
            return new CreateResult(Status.INVALID, null, null);
        }

        if (fromNodeId == null) {
            if (story.getStartNodeId() != null || !storyNodes.findByStoryId(storyId).isEmpty()) {
                return new CreateResult(Status.INVALID, null, null);
            }
            StoryNode saved = storyNodes.save(new StoryNode(storyId, authorId, title, content));
            story.setStartNodeId(saved.getId());
            stories.saveAndFlush(story);
            events.publishEvent(new StoryChanged(storyId, "node-created"));
            return new CreateResult(Status.SUCCESS, saved, null);
        }

        if (storyNodes.findByIdAndStoryId(fromNodeId, storyId).isEmpty()) {
            return new CreateResult(Status.INVALID, null, null);
        }

        StoryNode saved = storyNodes.save(new StoryNode(storyId, authorId, title, content));
        int displayOrder = edges.findMaxDisplayOrder(storyId, fromNodeId) + 1;
        StoryEdge edge = edges.save(
                new StoryEdge(storyId, fromNodeId, saved.getId(), label, displayOrder));
        events.publishEvent(new StoryChanged(storyId, "node-created"));
        return new CreateResult(Status.SUCCESS, saved, edge);
    }

    /**
     * Updates an existing story node.
     *
     * @param storyId the story's id
     * @param nodeId the node's id
     * @param userId the authenticated user's id
     * @param title the new title for the node
     * @param content the new content for the node
     *
     * @return the result of the operation
     */
    @Transactional
    public UpdateResult update(Long storyId, Long nodeId, Long userId, String title, String content) {
        authorization.requireEditAccess(storyId, userId);
        if (!stories.existsById(storyId)) {
            return new UpdateResult(Status.NOT_FOUND, null);
        }
        if (!isValid(title, content)) {
            return new UpdateResult(Status.INVALID, null);
        }
        return storyNodes.findByIdAndStoryId(nodeId, storyId)
                .map(node -> {
                    node.edit(title, content);
                    UpdateResult result = new UpdateResult(Status.SUCCESS,
                            storyNodes.saveAndFlush(node));
                    events.publishEvent(new StoryChanged(storyId, "node-updated"));
                    return result;
                })
                .orElseGet(() -> new UpdateResult(Status.NOT_FOUND, null));
    }

    /**
     * Deletes a story node, its incoming edges, its stored collaborative state, 
     * comments, and readers' bookmarks in it.
     *
     * @param storyId the story's id
     * @param nodeId the node's id
     * @param userId the authenticated user's id
     * @return the status of the operation
     */
    @Transactional
    public Status delete(Long storyId, Long nodeId, Long userId) {
        authorization.requireEditAccess(storyId, userId);
        Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return Status.NOT_FOUND;
        }

        StoryNode node = storyNodes.findByIdAndStoryId(nodeId, storyId).orElse(null);
        if (node == null) {
            return Status.NOT_FOUND;
        }
        if (nodeId.equals(story.getStartNodeId())
                || edges.existsByStoryIdAndFromNodeId(storyId, nodeId)) {
            return Status.INVALID;
        }

        edges.deleteAll(edges.findByStoryIdAndToNodeId(storyId, nodeId));
        comments.deleteAll(comments.findByNodeId(nodeId));
        if (docs.existsById(nodeId)) {
            docs.deleteById(nodeId);
        }
        bookmarks.deleteAll(bookmarks.findByNodeId(nodeId));
        storyNodes.delete(node);
        events.publishEvent(new StoryChanged(storyId, "node-deleted"));
        return Status.SUCCESS;
    }

    /**
     * Checks if a node's title and content are valid.
     *
     * @param title the node's title
     * @param content the node's content
     * @return true if the node is valid, false otherwise
     */
    private static boolean isValid(String title, String content) {
        return title != null && !title.isBlank() && content != null
                && content.getBytes(StandardCharsets.UTF_8).length <= MAX_CONTENT_BYTES;
    }
}