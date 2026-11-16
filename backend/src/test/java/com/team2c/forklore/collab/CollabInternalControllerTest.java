package com.team2c.forklore.collab;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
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

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private StoryNodeRepository storyNodes;

    private Story story;
    private StoryNode node;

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
}