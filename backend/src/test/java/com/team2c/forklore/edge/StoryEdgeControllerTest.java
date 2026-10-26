package com.team2c.forklore.edge;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests the story edge endpoints through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StoryEdgeControllerTest {

    private static final long MISSING_ID = 999_999L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private StoryEdgeRepository edges;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private UserRepository users;

    private Story story;
    private Story otherStory;
    private StoryNode opening;
    private StoryNode tower;
    private StoryNode cellar;

    @BeforeEach
    void seed() {
        User author = users.save(new User("alice", "alice@example.com", "hash"));
        story = stories.save(new Story(author.getId(), "Lighthouse", null));
        otherStory = stories.save(new Story(author.getId(), "Other story", null));
        opening = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(), "Arrival", "You arrive."));
        tower = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(), "Tower", "Stairs creak."));
        cellar = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(), "Cellar", "It is dark."));
        story.setStartNodeId(opening.getId());
        story = stories.saveAndFlush(story);
    }

    /** Listing edges returns every connection in the story. */
    @Test
    void listsEdges() throws Exception {
        edges.save(new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 0));

        mockMvc.perform(get(edgesUrl(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].label").value("Climb"));
    }

    /** Listing edges for a missing story returns 404. */
    @Test
    void listReturns404ForMissingStory() throws Exception {
        mockMvc.perform(get(edgesUrl(MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    /** Linking two existing nodes creates an edge with the next display order. */
    @Test
    void createsEdge() throws Exception {
        mockMvc.perform(post(edgesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(opening.getId(), tower.getId(), "Climb the stairs")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fromNodeId").value(opening.getId()))
                .andExpect(jsonPath("$.toNodeId").value(tower.getId()))
                .andExpect(jsonPath("$.label").value("Climb the stairs"))
                .andExpect(jsonPath("$.displayOrder").value(0));

        mockMvc.perform(post(edgesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(opening.getId(), cellar.getId(), "Check the cellar")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.displayOrder").value(1));
    }

    /** An edge cannot connect a node to itself. */
    @Test
    void createRejectsSelfLoop() throws Exception {
        mockMvc.perform(post(edgesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(opening.getId(), opening.getId(), "Loop")))
                .andExpect(status().isBadRequest());
    }

    /** An edge cannot use a node from another story. */
    @Test
    void createRejectsUnknownNode() throws Exception {
        mockMvc.perform(post(edgesUrl(story.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson(opening.getId(), MISSING_ID, "Go")))
                .andExpect(status().isBadRequest());
    }

    /** An edge can be removed when the destination still has another way in. */
    @Test
    void deletesEdgeWhenDestinationKeepsAnotherParent() throws Exception {
        StoryEdge climb = edges.saveAndFlush(
                new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 0));
        edges.saveAndFlush(new StoryEdge(story.getId(), cellar.getId(), tower.getId(), "Back up", 0));

        mockMvc.perform(delete(edgeUrl(story.getId(), climb.getId())))
                .andExpect(status().isNoContent());

        assertEquals(1, edges.findByStoryId(story.getId()).size());
        assertEquals(3, storyNodes.findByStoryId(story.getId()).size());
    }

    /** Deleting the only edge into a node would leave that node unreachable. */
    @Test
    void deleteRejectsOnlyIncomingEdge() throws Exception {
        StoryEdge edge = edges.saveAndFlush(
                new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 0));

        mockMvc.perform(delete(edgeUrl(story.getId(), edge.getId())))
                .andExpect(status().isBadRequest());

        assertEquals(1, edges.findByStoryId(story.getId()).size());
    }

    /** Deleting an edge that does not exist returns 404. */
    @Test
    void deleteReturns404ForMissingEdge() throws Exception {
        mockMvc.perform(delete(edgeUrl(story.getId(), MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    /** An edge cannot be deleted through another story's URL. */
    @Test
    void deleteReturns404ForWrongStory() throws Exception {
        StoryEdge edge = edges.saveAndFlush(
                new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 0));

        mockMvc.perform(delete(edgeUrl(otherStory.getId(), edge.getId())))
                .andExpect(status().isNotFound());

        assertEquals(1, edges.findByStoryId(story.getId()).size());
    }

    // Helper methods
    private String edgesUrl(long storyId) {
        return "/api/stories/%d/edges".formatted(storyId);
    }

    private String edgeUrl(long storyId, long edgeId) {
        return "/api/stories/%d/edges/%d".formatted(storyId, edgeId);
    }

    private String createJson(long fromNodeId, long toNodeId, String label) {
        return "{\"fromNodeId\":%d,\"toNodeId\":%d,\"label\":\"%s\"}"
                .formatted(fromNodeId, toNodeId, label);
    }
}
