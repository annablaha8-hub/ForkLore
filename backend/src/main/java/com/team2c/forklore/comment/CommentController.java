package com.team2c.forklore.comment;

import com.team2c.forklore.auth.CurrentUser;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for comments on a chapter, under
 * {@code /api/stories/{storyId}/nodes/{nodeId}/comments}.
 */
@RestController
@RequestMapping("/api/stories/{storyId}/nodes/{nodeId}/comments")
public class CommentController {

    /** Longest comment the {@code comments.body} column can hold. */
    static final int MAX_BODY_LENGTH = CommentService.MAX_BODY_LENGTH;

    /**
     * JSON body sent when leaving a comment.
     *
     * @param body the comment text
     * @param fromOffset start of the highlighted range, or null for a chapter-level comment
     * @param toOffset end of the highlighted range, or null for a chapter-level comment
     * @param quotedText the selected text, or null
     */
    public record CreateCommentRequest(String body, Integer fromOffset, Integer toOffset,
            String quotedText) {
    }

    /** JSON body returned for one comment. */
    public record CommentResponse(Long id, Long storyId, Long nodeId, Long authorId,
            String authorUsername, String body, Integer fromOffset, Integer toOffset,
            String quotedText, boolean resolved, LocalDateTime createdAt) {

        /** Copies a comment and its author into the JSON shape returned to the client. */
        public static CommentResponse of(CommentService.CommentView view) {
            Comment comment = view.comment();
            return new CommentResponse(comment.getId(), comment.getStoryId(), comment.getNodeId(),
                    comment.getAuthorId(), view.authorUsername(), comment.getBody(),
                    comment.getFromOffset(), comment.getToOffset(), comment.getQuotedText(),
                    comment.isResolved(), comment.getCreatedAt());
        }
    }

    private final CommentService commentService;
    private final CurrentUser currentUser;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param commentService the service used to manage comments
     * @param currentUser the service used to get the authenticated user's id
     */
    public CommentController(CommentService commentService, CurrentUser currentUser) {
        this.commentService = commentService;
        this.currentUser = currentUser;
    }

    /**
     * Lists the unresolved comments on a chapter.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param jwt the authenticated user's JWT
     * @return 200 with the comments, 403 if the user cannot read the story, or 404 if the story or
     *     chapter does not exist
     */
    @GetMapping
    public ResponseEntity<List<CommentResponse>> listComments(@PathVariable Long storyId,
            @PathVariable Long nodeId, @AuthenticationPrincipal Jwt jwt) {
        List<CommentResponse> body = commentService
                .listOpen(storyId, nodeId, currentUser.requireId(jwt)).stream()
                .map(CommentResponse::of)
                .toList();
        return ResponseEntity.ok(body);
    }

    /**
     * Leaves a comment on a chapter.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param request the comment text and optional highlighted range
     * @param jwt the authenticated user's JWT
     * @return 201 with the comment, 400 if the text or range is invalid, 403 if the user cannot
     *     comment, or 404 if the story or chapter does not exist
     */
    @PostMapping
    public ResponseEntity<CommentResponse> createComment(@PathVariable Long storyId,
            @PathVariable Long nodeId, @RequestBody CreateCommentRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        CommentService.CommentView saved = commentService.create(storyId, nodeId,
                currentUser.requireId(jwt), request.body(), request.fromOffset(),
                request.toOffset(), request.quotedText());
        return ResponseEntity.status(HttpStatus.CREATED).body(CommentResponse.of(saved));
    }

    /**
     * Resolves a comment so it no longer appears in the editor.
     *
     * @param storyId the story's id
     * @param nodeId the chapter's id
     * @param commentId the comment's id
     * @param jwt the authenticated user's JWT
     * @return 200 with the resolved comment, 403 if the user cannot edit the story, or 404 if the
     *     story, chapter or comment does not exist
     */
    @PutMapping("/{commentId}/resolve")
    public ResponseEntity<CommentResponse> resolveComment(@PathVariable Long storyId,
            @PathVariable Long nodeId, @PathVariable Long commentId,
            @AuthenticationPrincipal Jwt jwt) {
        CommentService.CommentView resolved = commentService.resolve(storyId, nodeId, commentId,
                currentUser.requireId(jwt));
        return ResponseEntity.ok(CommentResponse.of(resolved));
    }
}
