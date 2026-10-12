package com.team2c.forklore.node;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

    private static final long STORY_ID = 1L;
    private static final long OTHER_STORY_ID = 2L;
    private static final long AUTHOR_ID = 1L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private StoryNodeRepository storyNodes;

    /** A node saved before every test, in story {@link #STORY_ID}. */
    private StoryNode existing;

    @BeforeEach
    void seedNode() {
        existing = storyNodes.saveAndFlush(
                new StoryNode(STORY_ID, AUTHOR_ID, "Opening", "Once upon a time"));
    }

    /** Listing a story's nodes returns the nodes in that story. */
    @Test
    void listsNodesInStory() throws Exception {
        mockMvc.perform(get(nodesUrl(STORY_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Opening"));
    }

    /** Listing a story with no nodes returns an empty list, not an error. */
    @Test
    void listsNothingForStoryWithoutNodes() throws Exception {
        mockMvc.perform(get(nodesUrl(OTHER_STORY_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Loading an existing node returns its text for the editor. */
    @Test
    void getsNode() throws Exception {
        mockMvc.perform(get(nodeUrl(STORY_ID, existing.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(existing.getId()))
                .andExpect(jsonPath("$.storyId").value(STORY_ID))
                .andExpect(jsonPath("$.title").value("Opening"))
                .andExpect(jsonPath("$.content").value("Once upon a time"));
    }

    /** A node cannot be loaded through a story it does not belong to. */
    @Test
    void getReturns404ForWrongStory() throws Exception {
        mockMvc.perform(get(nodeUrl(OTHER_STORY_ID, existing.getId())))
                .andExpect(status().isNotFound());
    }

    /** Loading a node id that does not exist returns 404. */
    @Test
    void getReturns404ForMissingNode() throws Exception {
        mockMvc.perform(get(nodeUrl(STORY_ID, existing.getId() + 1000)))
                .andExpect(status().isNotFound());
    }

    /** Creating a node returns 201 and stores it in the story from the URL. */
    @Test
    void createsNode() throws Exception {
        mockMvc.perform(post(nodesUrl(STORY_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(AUTHOR_ID, "Chapter 2", "The plot thickens")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.storyId").value(STORY_ID))
                .andExpect(jsonPath("$.authorId").value(AUTHOR_ID))
                .andExpect(jsonPath("$.title").value("Chapter 2"))
                .andExpect(jsonPath("$.createdAt").exists());

        assertEquals(2, storyNodes.findByStoryId(STORY_ID).size());
    }

    /** A node may be created before any text is written. */
    @Test
    void createsNodeWithEmptyContent() throws Exception {
        mockMvc.perform(post(nodesUrl(STORY_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(AUTHOR_ID, "Draft", "")))
                .andExpect(status().isCreated());
    }

    /** A blank title is rejected. */
    @Test
    void createRejectsBlankTitle() throws Exception {
        mockMvc.perform(post(nodesUrl(STORY_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(AUTHOR_ID, "   ", "Some text")))
                .andExpect(status().isBadRequest());
    }

    /** A request without an author id is rejected. */
    @Test
    void createRejectsMissingAuthor() throws Exception {
        mockMvc.perform(post(nodesUrl(STORY_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Chapter 2\",\"content\":\"Text\"}"))
                .andExpect(status().isBadRequest());
    }

    /** Saving from the editor replaces the node's title and content. */
    @Test
    void updatesNode() throws Exception {
        mockMvc.perform(put(nodeUrl(STORY_ID, existing.getId()))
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
        mockMvc.perform(put(nodeUrl(STORY_ID, existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("", "New text")))
                .andExpect(status().isBadRequest());

        assertEquals("Once upon a time",
                storyNodes.findById(existing.getId()).orElseThrow().getContent());
    }

    /** A node cannot be edited through a story it does not belong to. */
    @Test
    void updateReturns404ForWrongStory() throws Exception {
        mockMvc.perform(put(nodeUrl(OTHER_STORY_ID, existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateJson("Hijacked", "Hijacked")))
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
