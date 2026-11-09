package com.team2c.forklore.story;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Tests {@code GET /api/stories/{storyId}/graph} through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@Transactional
class StoryGraphControllerTest {

    /** An id that no story is given during these tests. */
    private static final long MISSING_ID = 999_999L;

    @Autowired
    private WebApplicationContext applicationContext;

    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryEdgeRepository edges;

    @Autowired
    private CollaboratorRepository collaborators;

    private User alice;
    private User bob;

    @BeforeEach
    void seed() {
        alice = users.save(new User("alice", "alice@example.com", "hash"));
        bob = users.save(new User("bob", "bob@example.com", "hash"));
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext)
                .apply(springSecurity())
                .defaultRequest(get("/").with(TestJwt.asUser(alice.getId())))
                .build();
    }

    private String graphUrl(long storyId) {
        return "/api/stories/%d/graph".formatted(storyId);
    }

    /** The graph lists every node and edge, and leaves out the chapter text. */
    @Test
    void returnsNodesAndEdgesWithoutContent() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Lighthouse", null));
        StoryNode opening = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), alice.getId(), "Arrival", "You arrive."));
        StoryNode tower = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), alice.getId(), "Tower", "Stairs creak."));
        edges.save(new StoryEdge(story.getId(), opening.getId(), tower.getId(), "Climb", 0));

        mockMvc.perform(get(graphUrl(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes.length()").value(2))
                .andExpect(jsonPath("$.nodes[0].id").value(opening.getId()))
                .andExpect(jsonPath("$.nodes[0].title").value("Arrival"))
                .andExpect(jsonPath("$.nodes[0]", not(hasKey("content"))))
                .andExpect(jsonPath("$.edges.length()").value(1))
                .andExpect(jsonPath("$.edges[0].fromNodeId").value(opening.getId()))
                .andExpect(jsonPath("$.edges[0].toNodeId").value(tower.getId()))
                .andExpect(jsonPath("$.edges[0].label").value("Climb"));
    }

    /** A story with no chapters returns empty lists, not an error. */
    @Test
    void returnsEmptyGraphForEmptyStory() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Empty", null));

        mockMvc.perform(get(graphUrl(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes.length()").value(0))
                .andExpect(jsonPath("$.edges.length()").value(0));
    }

    /** An unknown story id returns 404. */
    @Test
    void returns404ForMissingStory() throws Exception {
        mockMvc.perform(get(graphUrl(MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    @Test
    void privateGraphIsAvailableToCollaboratorsButNotStrangers() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Private", null));

        mockMvc.perform(get(graphUrl(story.getId())).with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isForbidden());

        collaborators.save(new Collaborator(story.getId(), bob.getId(), CollaboratorRole.VIEWER));
        mockMvc.perform(get(graphUrl(story.getId())).with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isOk());
    }

    @Test
    void publicGraphCanBeReadByNonMember() throws Exception {
        Story story = stories.save(
                new Story(alice.getId(), "Public", null, StoryVisibility.PUBLIC));

        mockMvc.perform(get(graphUrl(story.getId())).with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isOk());
    }
}
