package com.team2c.forklore.bookmark;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.story.StoryVisibility;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Tests the bookmark endpoints through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@Transactional
class BookmarkControllerTest {

    private static final long MISSING_ID = 999_999L;

    @Autowired
    private WebApplicationContext applicationContext;

    private MockMvc mockMvc;

    @Autowired
    private BookmarkRepository bookmarks;

    @Autowired
    private StoryEdgeRepository edges;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private UserRepository users;

    private User owner;
    private User reader;
    private Story story;
    private Story privateStory;
    private StoryNode opening;
    private StoryNode tower;
    private StoryNode otherStoryNode;

    @BeforeEach
    void seed() {
        owner = users.save(new User("alice", "alice@example.com", "hash"));
        reader = users.save(new User("reader", "reader@example.com", "hash"));
        story = stories.save(new Story(owner.getId(), "Lighthouse", null, StoryVisibility.PUBLIC));
        privateStory = stories.save(new Story(owner.getId(), "Diary", null));
        opening = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), owner.getId(), "Arrival", "You arrive."));
        tower = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), owner.getId(), "Tower", "Stairs creak."));
        otherStoryNode = storyNodes.saveAndFlush(
                new StoryNode(privateStory.getId(), owner.getId(), "Entry", "Dear diary."));
        edges.saveAndFlush(new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 1));
        story.setStartNodeId(opening.getId());
        story = stories.saveAndFlush(story);
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext)
                .apply(springSecurity())
                .defaultRequest(get("/").with(TestJwt.asUser(reader.getId())))
                .build();
    }

    @Test
    void noBookmarkReturns204() throws Exception {
        mockMvc.perform(get(bookmarkUrl(story.getId())))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));
    }

    @Test
    void readerOfPublicStorySavesAndReadsBookmark() throws Exception {
        saveBookmark(story.getId(), tower.getId(), 2, 140)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.storyId").value(story.getId()))
                .andExpect(jsonPath("$.nodeId").value(tower.getId()))
                .andExpect(jsonPath("$.blockIndex").value(2))
                .andExpect(jsonPath("$.charOffset").value(140));

        mockMvc.perform(get(bookmarkUrl(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodeId").value(tower.getId()))
                .andExpect(jsonPath("$.blockIndex").value(2))
                .andExpect(jsonPath("$.charOffset").value(140));
    }

    /** Saving again moves the one bookmark instead of adding another. */
    @Test
    void savingAgainMovesTheBookmark() throws Exception {
        saveBookmark(story.getId(), opening.getId(), 0, 0).andExpect(status().isOk());
        saveBookmark(story.getId(), tower.getId(), 1, 5).andExpect(status().isOk());

        assertEquals(1, bookmarks.findByStoryId(story.getId()).size());
        Bookmark saved = bookmarks.findByUserIdAndStoryId(reader.getId(), story.getId()).orElseThrow();
        assertEquals(tower.getId(), saved.getNodeId());
        assertEquals(1, saved.getBlockIndex());
        assertEquals(5, saved.getCharOffset());
    }

    @Test
    void eachUserHasTheirOwnBookmark() throws Exception {
        saveBookmark(story.getId(), tower.getId(), 1, 5).andExpect(status().isOk());

        mockMvc.perform(get(bookmarkUrl(story.getId())).with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNoContent());
    }

    @Test
    void rejectsChapterFromAnotherStory() throws Exception {
        saveBookmark(story.getId(), otherStoryNode.getId(), 0, 0)
                .andExpect(status().isBadRequest());
        assertTrue(bookmarks.findByStoryId(story.getId()).isEmpty());
    }

    @Test
    void rejectsMissingOrNegativePlace() throws Exception {
        saveBookmark(story.getId(), tower.getId(), -1, 0).andExpect(status().isBadRequest());
        saveBookmark(story.getId(), tower.getId(), 0, -3).andExpect(status().isBadRequest());
        mockMvc.perform(put(bookmarkUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nodeId\":%d}".formatted(tower.getId())))
                .andExpect(status().isBadRequest());
        assertTrue(bookmarks.findByStoryId(story.getId()).isEmpty());
    }

    @Test
    void nonMemberCannotBookmarkPrivateStory() throws Exception {
        saveBookmark(privateStory.getId(), otherStoryNode.getId(), 0, 0)
                .andExpect(status().isForbidden());
        mockMvc.perform(get(bookmarkUrl(privateStory.getId()))).andExpect(status().isForbidden());
    }

    @Test
    void missingStoryReturns404() throws Exception {
        mockMvc.perform(get(bookmarkUrl(MISSING_ID))).andExpect(status().isNotFound());
        saveBookmark(MISSING_ID, tower.getId(), 0, 0).andExpect(status().isNotFound());
        mockMvc.perform(delete(bookmarkUrl(MISSING_ID))).andExpect(status().isNotFound());
    }

    @Test
    void deletesBookmark() throws Exception {
        saveBookmark(story.getId(), tower.getId(), 1, 5).andExpect(status().isOk());

        mockMvc.perform(delete(bookmarkUrl(story.getId()))).andExpect(status().isNoContent());
        mockMvc.perform(delete(bookmarkUrl(story.getId()))).andExpect(status().isNoContent());
        mockMvc.perform(get(bookmarkUrl(story.getId()))).andExpect(status().isNoContent());
    }

    @Test
    void deletingChapterRemovesBookmarksInIt() throws Exception {
        saveBookmark(story.getId(), tower.getId(), 1, 5).andExpect(status().isOk());

        mockMvc.perform(delete("/api/stories/%d/nodes/%d".formatted(story.getId(), tower.getId()))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNoContent());

        assertTrue(bookmarks.findByStoryId(story.getId()).isEmpty());
    }

    @Test
    void deletingStoryRemovesItsBookmarks() throws Exception {
        saveBookmark(story.getId(), tower.getId(), 1, 5).andExpect(status().isOk());

        mockMvc.perform(delete("/api/users/%d/stories/%d".formatted(owner.getId(), story.getId()))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNoContent());

        assertTrue(bookmarks.findByStoryId(story.getId()).isEmpty());
    }

    private String bookmarkUrl(long storyId) {
        return "/api/stories/%d/bookmark".formatted(storyId);
    }

    private ResultActions saveBookmark(long storyId, long nodeId, int blockIndex, int charOffset)
            throws Exception {
        return mockMvc.perform(put(bookmarkUrl(storyId))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"nodeId\":%d,\"blockIndex\":%d,\"charOffset\":%d}"
                        .formatted(nodeId, blockIndex, charOffset)));
    }
}
