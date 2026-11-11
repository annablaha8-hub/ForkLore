package com.team2c.forklore.story;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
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
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

/**
 * Tests {@code GET /api/stories/{storyId}} through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@Transactional
class StoryDetailsControllerTest {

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

    /** A story with an opening chapter reports that chapter as its start node. */
    @Test
    void returnsStoryWithStartNode() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Alice story", "A tale"));
        StoryNode opening = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), alice.getId(), "Opening", "Once upon a time"));
        story.setStartNodeId(opening.getId());
        stories.saveAndFlush(story);

        mockMvc.perform(get("/api/stories/%d".formatted(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(story.getId()))
                .andExpect(jsonPath("$.title").value("Alice story"))
                .andExpect(jsonPath("$.description").value("A tale"))
                .andExpect(jsonPath("$.ownerId").value(alice.getId()))
                .andExpect(jsonPath("$.startNodeId").value(opening.getId()));
    }

    /** A story with no chapters yet has a null start node. */
    @Test
    void returnsNullStartNodeForEmptyStory() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Empty story", null));

        mockMvc.perform(get("/api/stories/%d".formatted(story.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.startNodeId").value(nullValue()));
    }

    /** An unknown story id returns 404. */
    @Test
    void returns404ForMissingStory() throws Exception {
        mockMvc.perform(get("/api/stories/%d".formatted(MISSING_ID)))
                .andExpect(status().isNotFound());
    }

    @Test
    void privateStoryIsAvailableToCollaboratorsButNotStrangers() throws Exception {
        Story story = stories.save(new Story(alice.getId(), "Private", null));

        mockMvc.perform(get("/api/stories/%d".formatted(story.getId()))
                        .with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isForbidden());

        collaborators.save(new Collaborator(story.getId(), bob.getId(), CollaboratorRole.VIEWER));
        mockMvc.perform(get("/api/stories/%d".formatted(story.getId()))
                        .with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isOk());
    }

    @Test
    void publicStoryCanBeReadByNonMember() throws Exception {
        Story story = stories.save(
                new Story(alice.getId(), "Public", null, StoryVisibility.PUBLIC));

        mockMvc.perform(get("/api/stories/%d".formatted(story.getId()))
                        .with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isOk());
    }
}
