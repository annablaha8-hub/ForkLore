package com.team2c.forklore.comment;

import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.StoryAuthorizationService;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Creates, lists and resolves comments on a chapter. */
@Service
public class CommentService {

    /** Longest comment the {@code comments.body} column can hold. */
    static final int MAX_BODY_LENGTH = 2000;

    /**
     * A comment together with the author's username for the client.
     *
     * @param comment the saved comment
     * @param authorUsername the author's login name
     */
    public record CommentView(Comment comment, String authorUsername) {
    }

    private final CommentRepository comments;
    private final StoryNodeRepository storyNodes;
    private final UserRepository users;
    private final StoryAuthorizationService authorization;

    /**
     * Creates a new comment service.
     *
     * @param comments the repository for managing comments
     * @param storyNodes the repository used to check that a chapter belongs to the story
     * @param users the repository used to look up author usernames
     * @param authorization the service for checking story permissions
     */
    public CommentService(CommentRepository comments, StoryNodeRepository storyNodes,
            UserRepository users, StoryAuthorizationService authorization) {
        this.comments = comments;
        this.storyNodes = storyNodes;
        this.users = users;
        this.authorization = authorization;
    }

    /**
     * Lists the unresolved comments on a chapter.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param userId the authenticated user's id
     * @return the comments, oldest first
     */
    @Transactional(readOnly = true)
    public List<CommentView> listOpen(Long storyId, Long nodeId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        requireNode(storyId, nodeId);
        List<Comment> open = comments
                .findByStoryIdAndNodeIdAndResolvedFalseOrderByCreatedAtAsc(storyId, nodeId);
        return withUsernames(open);
    }

    /**
     * Creates a comment on a chapter.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param userId the authenticated user's id
     * @param body the comment text
     * @param fromOffset start of the highlighted range, or null
     * @param toOffset end of the highlighted range, or null
     * @param quotedText the selected text, or null
     * @return the saved comment with the author's username
     */
    @Transactional
    public CommentView create(Long storyId, Long nodeId, Long userId, String body,
            Integer fromOffset, Integer toOffset, String quotedText) {
        authorization.requireCommentAccess(storyId, userId);
        requireNode(storyId, nodeId);
        String text = body == null ? "" : body.strip();
        if (text.isEmpty() || text.length() > MAX_BODY_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A comment is required and must be at most " + MAX_BODY_LENGTH + " characters");
        }
        boolean hasRange = fromOffset != null || toOffset != null;
        if (hasRange && (fromOffset == null || toOffset == null || fromOffset < 0 || toOffset <= fromOffset)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A highlighted comment needs a valid text range");
        }
        String quote = quotedText == null || quotedText.isBlank() ? null : quotedText.strip();
        if (quote != null && quote.length() > MAX_BODY_LENGTH) {
            quote = quote.substring(0, MAX_BODY_LENGTH);
        }
        Comment saved = comments.save(new Comment(storyId, nodeId, userId, text,
                hasRange ? fromOffset : null, hasRange ? toOffset : null, quote));
        String username = users.findById(userId).map(User::getUsername).orElse("unknown");
        return new CommentView(saved, username);
    }

    /**
     * Resolves a comment so it no longer appears in the editor.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param commentId the comment's id
     * @param userId the authenticated user's id
     * @return the resolved comment with the author's username
     */
    @Transactional
    public CommentView resolve(Long storyId, Long nodeId, Long commentId, Long userId) {
        authorization.requireEditAccess(storyId, userId);
        requireNode(storyId, nodeId);
        Comment comment = comments.findByIdAndStoryIdAndNodeId(commentId, storyId, nodeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Comment not found"));
        comment.resolve();
        Comment saved = comments.saveAndFlush(comment);
        String username = users.findById(saved.getAuthorId()).map(User::getUsername).orElse("unknown");
        return new CommentView(saved, username);
    }

    private void requireNode(Long storyId, Long nodeId) {
        if (storyNodes.findByIdAndStoryId(nodeId, storyId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter not found");
        }
    }

    private List<CommentView> withUsernames(List<Comment> open) {
        if (open.isEmpty()) {
            return List.of();
        }
        Map<Long, User> byId = users.findAllById(
                open.stream().map(Comment::getAuthorId).distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        List<CommentView> views = new ArrayList<>(open.size());
        for (Comment comment : open) {
            User author = byId.get(comment.getAuthorId());
            views.add(new CommentView(comment, author == null ? "unknown" : author.getUsername()));
        }
        return views;
    }
}
