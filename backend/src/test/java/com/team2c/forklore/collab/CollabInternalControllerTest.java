package com.team2c.forklore.collab;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeDocRepository;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.Base64;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests {@code GET /internal/collab/stories/{storyId}/nodes/{nodeId}/content} through the full
 * stack on in-memory H2. The collaboration server calls this endpoint with the shared secret and
 * no user token, so the security filter chain must let it through and the controller must be the
 * one to reject a missing or wrong secret (403, never 401). Each test's data is rolled back.
 */
@SpringBootTest(properties = "forklore.collab.secret=test-collab-secret")
@AutoConfigureMockMvc
@Transactional
class CollabInternalControllerTest {

    private static final String SECRET = "test-collab-secret";

    /** An id that no story or node is given during these tests. */
    private static final long MISSING_ID = 999_999L;

    // Maximum number of bytes allowed when saving chapter Markdown content.
    // Matches the content size limit enforced by StoryNodeService.
    private static final int MAX_CONTENT_BYTES = 65_535;
    
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private StoryNodeRepository storyNodes;

    // Repository used to access the persisted Yjs document states during tests.
    @Autowired
    private StoryNodeDocRepository docs;

    private Story story;
    private StoryNode node;

    /**
     * Encodes a byte array into a Base64 string.
     * Used to simulate the serialized Yjs state sent by the collaboration server.
     *
     * @param bytes the binary Yjs state
     * @return the Base64-encoded representation of the state
     */
    private static String b64(byte... bytes) {
        return Base64.getEncoder().encodeToString(bytes);
    }

    /**
     * Sends a PUT request to save a chapter's Yjs state and Markdown content.
     *
     * <p>Includes the internal shared-secret header when provided. Passing null
     * simulates a request without authentication.
     *
     * @param storyId the ID of the story containing the chapter
     * @param nodeId the ID of the chapter
     * @param state the Base64-encoded Yjs document state
     * @param markdown the chapter's Markdown content
     * @param secret the shared internal authentication secret, or null
     * @return the result of the MockMvc request
     */
    private ResultActions snapshot(long storyId, long nodeId, String state, String markdown,
            String secret) throws Exception {
        var request = put("/internal/collab/stories/{s}/nodes/{n}/snapshot", storyId, nodeId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"state\":\"%s\",\"content\":\"%s\"}".formatted(state, markdown));

        // Add the authentication header only when a secret is provided.
        if (secret != null) {
            request.header("X-Internal-Secret", secret);
        }

        return mockMvc.perform(request);
    }

    /**
    * Sends a GET request to retrieve a chapter's saved Yjs document state.
    *
    * <p>Includes the internal shared-secret header when provided.
    *
    * @param storyId the ID of the story containing the chapter
    * @param nodeId the ID of the chapter
    * @param secret the shared internal authentication secret, or null
    * @return the result of the MockMvc request
    */
    private ResultActions state(long storyId, long nodeId, String secret) throws Exception {
        var request = get("/internal/collab/stories/{s}/nodes/{n}/ydoc", storyId, nodeId);

        // Add the authentication header only when a secret is provided.
        if (secret != null) {
            request.header("X-Internal-Secret", secret);
        }

        return mockMvc.perform(request);
    }

    /** Alice owns "Lighthouse", which has one chapter. */
    @BeforeEach
    void seed() {
        User owner = users.save(new User("alice", "alice@example.com", "hash"));
        story = stories.save(new Story(owner.getId(), "Lighthouse", null));
        node = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), owner.getId(), "Arrival", "You arrive."));
    }

    /** With the shared secret and no user token, the chapter's saved text is returned. */
    @Test
    void returnsContentWithSharedSecretAndNoUserToken() throws Exception {
        content(story.getId(), node.getId(), SECRET)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("You arrive."));
    }

    /** A missing secret is rejected by the controller (403), not by the security filter (401). */
    @Test
    void rejectsRequestWithoutSecretWithForbidden() throws Exception {
        content(story.getId(), node.getId(), null)
                .andExpect(status().isForbidden());
    }

    /** A wrong secret is rejected with 403. */
    @Test
    void rejectsWrongSecretWithForbidden() throws Exception {
        content(story.getId(), node.getId(), "not-the-secret")
                .andExpect(status().isForbidden());
    }

    /** An unknown chapter is a 404, once the secret has been accepted. */
    @Test
    void returnsNotFoundForUnknownChapter() throws Exception {
        content(story.getId(), MISSING_ID, SECRET)
                .andExpect(status().isNotFound());
    }

    /** A chapter is not reachable through another story's URL. */
    @Test
    void returnsNotFoundWhenChapterBelongsToAnotherStory() throws Exception {
        content(MISSING_ID, node.getId(), SECRET)
                .andExpect(status().isNotFound());
    }

    private ResultActions content(long storyId, long nodeId, String secret) throws Exception {
        var request = get("/internal/collab/stories/{storyId}/nodes/{nodeId}/content",
                storyId, nodeId);
        if (secret != null) {
            request.header("X-Internal-Secret", secret);
        }
        return mockMvc.perform(request);
    }

    /**
     * Tests that saving a snapshot persists both the binary Yjs state and
     * the Markdown content in the chapter.
     */
    @Test
    void savesStateAndMarkdown() throws Exception {
        // Send a snapshot containing both the serialized state and chapter text.
        snapshot(story.getId(), node.getId(), b64((byte) 1, (byte) 2, (byte) 3), "# Hi", SECRET)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contentSaved").value(true));

        // Verify that the Markdown replaced the chapter's existing content.
        assertEquals("# Hi", storyNodes.findById(node.getId()).orElseThrow().getContent());

        // Verify that the binary Yjs state was correctly persisted.
        assertArrayEquals(new byte[] {1, 2, 3},
                docs.findById(node.getId()).orElseThrow().getState());
    }

    /**
     * Tests that a previously saved Yjs state can be retrieved through the
     * internal collaboration endpoint and returned as Base64.
     */
    @Test
    void loadsStoredState() throws Exception {
        // Save an initial state so that the GET endpoint has data to retrieve.
        snapshot(story.getId(), node.getId(), b64((byte) 9, (byte) 8), "text", SECRET)
                .andExpect(status().isOk());

        // Retrieve the saved state and verify its Base64 representation.
        state(story.getId(), node.getId(), SECRET)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value(b64((byte) 9, (byte) 8)));
    }

    /**
     * Tests that requesting a chapter's Yjs state returns 404 when no state
     * has been saved for that chapter yet.
     */
    @Test
    void returns404WhenNoStateYet() throws Exception {
        state(story.getId(), node.getId(), SECRET).andExpect(status().isNotFound());
    }

    /**
     * Tests that Markdown exceeding the maximum allowed size is not saved,
     * while the Yjs state is still persisted successfully.
     *
     * <p>The chapter's existing Markdown content should remain unchanged.
     */
    @Test
    void keepsStateButNotContentWhenOverLimit() throws Exception {
        // Send Markdown that exceeds the maximum size by one byte.
        snapshot(story.getId(), node.getId(), b64((byte) 5), "a".repeat(MAX_CONTENT_BYTES + 1),
                SECRET)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contentSaved").value(false));

        // Verify that the original chapter content was not overwritten.
        assertEquals("You arrive.", storyNodes.findById(node.getId()).orElseThrow().getContent());

        // Verify that the Yjs state was still saved despite the Markdown size limit.
        assertArrayEquals(new byte[] {5}, docs.findById(node.getId()).orElseThrow().getState());
    }

    /**
     * Tests that Markdown whose size is exactly the maximum allowed number
     * of bytes is successfully saved.
     */
    @Test
    void acceptsContentAtLimit() throws Exception {
        // Send Markdown containing exactly 65,535 ASCII bytes.
        snapshot(story.getId(), node.getId(), b64((byte) 5), "a".repeat(MAX_CONTENT_BYTES),
                SECRET)
                .andExpect(jsonPath("$.contentSaved").value(true));
    }

    /**
     * Tests that the content size limit is measured in UTF-8 bytes rather
     * than Java characters.
     *
     * <p>Each "é" character occupies two bytes in UTF-8, so 40,000 characters
     * exceed the 65,535-byte limit.
     */
    @Test
    void countsBytesNotCharacters() throws Exception {
        snapshot(story.getId(), node.getId(), b64((byte) 5), "é".repeat(40_000), SECRET)
                .andExpect(jsonPath("$.contentSaved").value(false));
    }

    /**
     * Tests that both internal collaboration endpoints require the correct
     * shared secret in the X-Internal-Secret request header.
     */
    @Test
    void rejectsMissingOrWrongSecret() throws Exception {
        // GET request without a secret must be rejected.
        state(story.getId(), node.getId(), null).andExpect(status().isForbidden());

        // GET request with an incorrect secret must be rejected.
        state(story.getId(), node.getId(), "nope").andExpect(status().isForbidden());

        // PUT request without a secret must be rejected.
        snapshot(story.getId(), node.getId(), b64((byte) 1), "x", null)
                .andExpect(status().isForbidden());

        // PUT request with an incorrect secret must be rejected.
        snapshot(story.getId(), node.getId(), b64((byte) 1), "x", "nope")
                .andExpect(status().isForbidden());
    }

    /**
     * Tests that invalid Base64 input and snapshot requests missing required
     * fields are rejected with HTTP 400 (Bad Request).
     */
    @Test
    void rejectsInvalidInput() throws Exception {
        // Invalid Base64 cannot be decoded into a binary Yjs state.
        snapshot(story.getId(), node.getId(), "***", "x", SECRET)
                .andExpect(status().isBadRequest());

        // An empty JSON body is missing the required state and content fields.
        mockMvc.perform(put("/internal/collab/stories/{s}/nodes/{n}/snapshot",
                        story.getId(), node.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}")
                        .header("X-Internal-Secret", SECRET))
                .andExpect(status().isBadRequest());
    }

    /**
     * Tests that requests referencing a nonexistent chapter or a chapter
     * belonging to a different story return HTTP 404.
     */
    @Test
    void unknownChapterIsNotFound() throws Exception {
        // The chapter ID does not exist in the specified story.
        snapshot(story.getId(), MISSING_ID, b64((byte) 1), "x", SECRET)
                .andExpect(status().isNotFound());

        // The chapter exists, but does not belong to the specified story.
        snapshot(MISSING_ID, node.getId(), b64((byte) 1), "x", SECRET)
                .andExpect(status().isNotFound());

        // Retrieving state through an invalid story/chapter combination also returns 404.
        state(MISSING_ID, node.getId(), SECRET).andExpect(status().isNotFound());
    }

    /**
     * Tests that saving multiple snapshots for the same chapter updates
     * the existing database record rather than creating duplicate records.
     */
    @Test
    void savingTwiceReplacesState() throws Exception {
        // Save the first version of the chapter's state and content.
        snapshot(story.getId(), node.getId(), b64((byte) 1), "one", SECRET)
                .andExpect(status().isOk());

        // Save a second version, replacing the previous state and content.
        snapshot(story.getId(), node.getId(), b64((byte) 2), "two", SECRET)
                .andExpect(status().isOk());

        // Verify that only one document record exists for the chapter.
        assertEquals(1, docs.count());

        // Verify that the stored state contains the second snapshot.
        assertArrayEquals(new byte[] {2}, docs.findById(node.getId()).orElseThrow().getState());

        // Verify that the chapter content also reflects the second snapshot.
        assertEquals("two", storyNodes.findById(node.getId()).orElseThrow().getContent());
    }
}