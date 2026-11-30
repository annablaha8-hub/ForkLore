package com.team2c.forklore.bookmark;

import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.StoryAuthorizationService;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Reads, moves and removes a reader's bookmark in a story. Anyone who may read the story may bookmark it. */
@Service
public class BookmarkService {

    private final BookmarkRepository bookmarks;
    private final StoryNodeRepository storyNodes;
    private final StoryAuthorizationService authorization;

    /**
     * Creates a new bookmark service.
     *
     * @param bookmarks the repository for managing bookmarks
     * @param storyNodes the repository used to check that a chapter belongs to the story
     * @param authorization the service for checking story permissions
     */
    public BookmarkService(BookmarkRepository bookmarks, StoryNodeRepository storyNodes,
            StoryAuthorizationService authorization) {
        this.bookmarks = bookmarks;
        this.storyNodes = storyNodes;
        this.authorization = authorization;
    }

    /**
     * Finds the user's bookmark in a story.
     *
     * @param storyId the story's id
     * @param userId the authenticated user's id
     * @return the bookmark, or empty if the user has not bookmarked the story
     * @throws ResponseStatusException with 404 if the story does not exist, or 403 if the user
     *     may not read it
     */
    @Transactional(readOnly = true)
    public Optional<Bookmark> find(Long storyId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        return bookmarks.findByUserIdAndStoryId(userId, storyId);
    }

    /**
     * Puts the user's bookmark in a story on the given line, replacing any earlier bookmark.
     *
     * @param storyId the story's id
     * @param userId the authenticated user's id
     * @param nodeId the chapter the line is in; must belong to the story
     * @param blockIndex the block within the chapter's text; must not be negative
     * @param charOffset the character within the block where the line starts; must not be negative
     * @return the saved bookmark
     * @throws ResponseStatusException with 400 if the place is invalid, 404 if the story does not
     *     exist, or 403 if the user may not read it
     */
    @Transactional
    public Bookmark save(Long storyId, Long userId, Long nodeId, Integer blockIndex,
            Integer charOffset) {
        authorization.requireReadAccess(storyId, userId);
        if (nodeId == null || blockIndex == null || charOffset == null
                || blockIndex < 0 || charOffset < 0
                || storyNodes.findByIdAndStoryId(nodeId, storyId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A bookmark needs a chapter from this story and a place that is not negative");
        }
        Bookmark bookmark = bookmarks.findByUserIdAndStoryId(userId, storyId)
                .orElseGet(() -> new Bookmark(userId, storyId));
        bookmark.moveTo(nodeId, blockIndex, charOffset);
        return bookmarks.saveAndFlush(bookmark);
    }

    /**
     * Removes the user's bookmark in a story. Does nothing if there is none.
     *
     * @param storyId the story's id
     * @param userId the authenticated user's id
     * @throws ResponseStatusException with 404 if the story does not exist, or 403 if the user
     *     may not read it
     */
    @Transactional
    public void delete(Long storyId, Long userId) {
        authorization.requireReadAccess(storyId, userId);
        bookmarks.findByUserIdAndStoryId(userId, storyId).ifPresent(bookmarks::delete);
    }
}
