package com.team2c.forklore.node;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests the story node endpoints through the full stack:
 * HTTP request -> controller -> repository -> Hibernate -> database.
 * These are the same requests the React story editor sends.
 *
 * <p>The tests run on the in-memory H2 database configured in
 * {@code src/test/resources/application.properties}.
 */
@SpringBootTest
@AutoConfigureMockMvc
// Each test's data is rolled back, so tests do not affect one another.
@Transactional
class StoryNodeControllerTest {

    /** An id that no story or user is given during these tests. */
    private static final long MISSING_ID = 999_999L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private UserRepository users;

    private User author;
    private Story story;
    private Story otherStory;
    private StoryNode existing;

    /**
     * Alice owns two stories. The first holds one node, "Opening"; the second has no nodes and is
     * used to check that a node cannot be reached through the wrong story.
     */
    @BeforeEach
    void seed() {
        author = users.save(new User("alice", "alice@example.com", "hash"));
        story = stories.save(new Story(author.getId(), "Alice story", null));
        otherStory = stories.save(new Story(author.getId(), "Other story", null));
        existing = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(), "Opening", "Once upon a time"));
    }

    /** Listing a story's nodes returns the nodes in that story. */
    @Test
    void listsNodesInStory() throws Exception {
        mockMvc.perform(get(nodesUrl(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Opening"));
    }

    /** Listing a story with no nodes returns an empty list, not an error. */
    @Test
    void listsNothingForStoryWithoutNodes() throws Exception {
        mockMvc.perform(get(nodesUrl(otherStory.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Listing the nodes of a story that does not exist returns 404. */
    @Test
    void listReturns404ForMissingStory() throws Exception {
        mockMvc.perform(get(nodesUrl(MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    /** Loading an existing node returns its text for the editor. */
    @Test
    void getsNode() throws Exception {
        mockMvc.perform(get(nodeUrl(story.getId(), existing.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(existing.getId()))
                .andExpect(jsonPath("$.storyId").value(story.getId()))
                .andExpect(jsonPath("$.title").value("Opening"))
                .andExpect(jsonPath("$.content").value("Once upon a time"));
    }

    /** A node cannot be loaded through a story it does not belong to. */
    @Test
    void getReturns404ForWrongStory() throws Exception {
        mockMvc.perform(get(nodeUrl(otherStory.getId(), existing.getId())))
                .andExpect(status().isNotFound());
    }

    /** Loading a node id that does not exist returns 404. */
    @Test
    void getReturns404ForMissingNode() throws Exception {
        mockMvc.perform(get(nodeUrl(story.getId(), MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    /** Creating a node returns 201 and stores it in the story from the URL. */
    @Test
    void createsNode() throws Exception {
        mockMvc.perform(post(nodesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(author.getId(), "Chapter 2", "The plot thickens")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.storyId").value(story.getId()))
                .andExpect(jsonPath("$.authorId").value(author.getId()))
                .andExpect(jsonPath("$.title").value("Chapter 2"))
                .andExpect(jsonPath("$.createdAt").exists());

        assertEquals(2, storyNodes.findByStoryId(story.getId()).size());
    }

    /** A node may be created before any text is written. */
    @Test
    void createsNodeWithEmptyContent() throws Exception {
        mockMvc.perform(post(nodesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(author.getId(), "Draft", "")))
                .andExpect(status().isCreated());
    }

    /** A blank title is rejected. */
    @Test
    void createRejectsBlankTitle() throws Exception {
        mockMvc.perform(post(nodesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(author.getId(), "   ", "Some text")))
                .andExpect(status().isBadRequest());
    }

    /** A request without an author id is rejected. */
    @Test
    void createRejectsMissingAuthor() throws Exception {
        mockMvc.perform(post(nodesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Chapter 2\",\"content\":\"Text\"}"))
                .andExpect(status().isBadRequest());
    }

    /** An author id that belongs to no user is rejected instead of failing in the database. */
    @Test
    void createRejectsUnknownAuthor() throws Exception {
        mockMvc.perform(post(nodesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(MISSING_ID, "Chapter 2", "Text")))
                .andExpect(status().isBadRequest());

        assertEquals(1, storyNodes.findByStoryId(story.getId()).size());
    }

    /** Creating a node in a story that does not exist returns 404 and saves nothing. */
    @Test
    void createReturns404ForMissingStory() throws Exception {
        mockMvc.perform(post(nodesUrl(MISSING_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(author.getId(), "Chapter 2", "Text")))
                .andExpect(status().isNotFound());

        assertEquals(0, storyNodes.findByStoryId(MISSING_ID).size());
    }

    /** Saving from the editor replaces the node's title and content. */
    @Test
    void updatesNode() throws Exception {
        mockMvc.perform(put(nodeUrl(story.getId(), existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("Opening (revised)", "It was a dark and stormy night")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Opening (revised)"))
                .andExpect(jsonPath("$.content").value("It was a dark and stormy night"));

        StoryNode reloaded = storyNodes.findById(existing.getId()).orElseThrow();
        assertEquals("It was a dark and stormy night", reloaded.getContent());
    }

    /** Saving with a blank title is rejected and leaves the node unchanged. */
    @Test
    void updateRejectsBlankTitle() throws Exception {
        mockMvc.perform(put(nodeUrl(story.getId(), existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("", "New text")))
                .andExpect(status().isBadRequest());

        assertEquals("Once upon a time",
                storyNodes.findById(existing.getId()).orElseThrow().getContent());
    }

    /** A node cannot be edited through a story it does not belong to. */
    @Test
    void updateReturns404ForWrongStory() throws Exception {
        mockMvc.perform(put(nodeUrl(otherStory.getId(), existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("Hijacked", "Hijacked")))
                .andExpect(status().isNotFound());
    }

    /** Editing a node in a story that does not exist returns 404. */
    @Test
    void updateReturns404ForMissingStory() throws Exception {
        mockMvc.perform(put(nodeUrl(MISSING_ID, existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("Title", "Text")))
                .andExpect(status().isNotFound());
    }

    private String nodesUrl(long storyId) {
        return "/api/stories/%d/nodes".formatted(storyId);
    }

    private String nodeUrl(long storyId, long nodeId) {
        return "/api/stories/%d/nodes/%d".formatted(storyId, nodeId);
    }

    /** Builds the JSON body that the create endpoint expects. */
    private String createJson(long authorId, String title, String content) {
        return "{\"authorId\":%d,\"title\":\"%s\",\"content\":\"%s\"}"
                .formatted(authorId, title, content);
    }

    /** Builds the JSON body that the update endpoint expects. */
    private String updateJson(String title, String content) {
        return "{\"title\":\"%s\",\"content\":\"%s\"}".formatted(title, content);
    }
}
