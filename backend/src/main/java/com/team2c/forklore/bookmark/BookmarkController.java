package com.team2c.forklore.bookmark;

import com.team2c.forklore.auth.CurrentUser;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for the authenticated user's bookmark in a story, under
 * {@code /api/stories/{storyId}/bookmark}.
 */
@RestController
@RequestMapping("/api/stories/{storyId}/bookmark")
public class BookmarkController {

    /**
     * JSON body sent to put the bookmark on a line.
     *
     * @param nodeId the chapter the line is in
     * @param blockIndex the block within the chapter's text, counted from 0
     * @param charOffset the character within the block where the line starts, counted from 0
     */
    public record SaveBookmarkRequest(Long nodeId, Integer blockIndex, Integer charOffset) {
    }

    /** JSON body returned for a bookmark. */
    public record BookmarkResponse(Long storyId, Long nodeId, int blockIndex, int charOffset) {

        /** Copies a saved bookmark into the JSON shape returned to the client. */
        public static BookmarkResponse of(Bookmark bookmark) {
            return new BookmarkResponse(bookmark.getStoryId(), bookmark.getNodeId(),
                    bookmark.getBlockIndex(), bookmark.getCharOffset());
        }
    }

    private final BookmarkService bookmarkService;
    private final CurrentUser currentUser;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param bookmarkService the service used to manage bookmarks
     * @param currentUser the service used to get the authenticated user's id
     */
    public BookmarkController(BookmarkService bookmarkService, CurrentUser currentUser) {
        this.bookmarkService = bookmarkService;
        this.currentUser = currentUser;
    }

    /**
     * Returns the user's bookmark in the story.
     *
     * @param storyId the story's id
     * @param jwt the authenticated user's JWT
     * @return 200 with the bookmark, 204 if the user has not bookmarked the story, 403 if the user
     *     cannot read the story, or 404 if the story does not exist
     */
    @GetMapping
    public ResponseEntity<BookmarkResponse> getBookmark(@PathVariable Long storyId,
            @AuthenticationPrincipal Jwt jwt) {
        return bookmarkService.find(storyId, currentUser.requireId(jwt))
                .map(bookmark -> ResponseEntity.ok(BookmarkResponse.of(bookmark)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    /**
     * Puts the user's bookmark in the story on a line, replacing any earlier bookmark.
     *
     * @param storyId the story's id
     * @param request the chapter, block and character of the line
     * @param jwt the authenticated user's JWT
     * @return 200 with the bookmark, 400 if the chapter is not in the story or a number is
     *     missing or negative, 403 if the user cannot read the story, or 404 if the story does
     *     not exist
     */
    @PutMapping
    public ResponseEntity<BookmarkResponse> saveBookmark(@PathVariable Long storyId,
            @RequestBody SaveBookmarkRequest request, @AuthenticationPrincipal Jwt jwt) {
        Bookmark saved = bookmarkService.save(storyId, currentUser.requireId(jwt),
                request.nodeId(), request.blockIndex(), request.charOffset());
        return ResponseEntity.ok(BookmarkResponse.of(saved));
    }

    /**
     * Removes the user's bookmark in the story.
     *
     * @param storyId the story's id
     * @param jwt the authenticated user's JWT
     * @return 204 whether or not there was a bookmark, 403 if the user cannot read the story, or
     *     404 if the story does not exist
     */
    @DeleteMapping
    public ResponseEntity<Void> deleteBookmark(@PathVariable Long storyId,
            @AuthenticationPrincipal Jwt jwt) {
        bookmarkService.delete(storyId, currentUser.requireId(jwt));
        return ResponseEntity.noContent().build();
    }
}
