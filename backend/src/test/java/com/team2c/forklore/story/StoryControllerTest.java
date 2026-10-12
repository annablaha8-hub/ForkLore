package com.team2c.forklore.story;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests {@code GET /api/users/{userId}/stories} through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StoryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private CollaboratorRepository collaborators;

    private User alice;
    private User bob;
    private User carol;

    /**
     * Alice owns "Alice story" and edits "Bob story"; Bob owns "Bob story" and views
     * "Alice story"; Carol has no stories.
     */
    @BeforeEach
    void seed() {
        alice = users.save(new User("alice", "alice@example.com", "hash"));
        bob = users.save(new User("bob", "bob@example.com", "hash"));
        carol = users.save(new User("carol", "carol@example.com", "hash"));

        Story aliceStory = stories.save(new Story(alice.getId(), "Alice story", null));
        Story bobStory = stories.save(new Story(bob.getId(), "Bob story", "desc"));

        collaborators.save(new Collaborator(bobStory.getId(), alice.getId(), CollaboratorRole.EDITOR));
        collaborators.save(new Collaborator(aliceStory.getId(), bob.getId(), CollaboratorRole.VIEWER));
        // Owner who is also listed as a collaborator must still appear only once.
        collaborators.save(new Collaborator(aliceStory.getId(), alice.getId(), CollaboratorRole.EDITOR));
        stories.flush();
    }

    /** Owned and collaborated stories are both returned, each once, with the right role. */
    @Test
    void returnsOwnedAndCollaboratingStoriesWithRoles() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", alice.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.title=='Alice story')].role").value("owner"))
                .andExpect(jsonPath("$[?(@.title=='Bob story')].role").value("editor"));
    }

    /** A collaborator with the viewer role sees the story marked as viewer. */
    @Test
    void returnsViewerRole() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", bob.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.title=='Alice story')].role").value("viewer"))
                .andExpect(jsonPath("$[?(@.title=='Bob story')].role").value("owner"));
    }

    /** A user who is part of no stories gets an empty list. */
    @Test
    void returnsEmptyListForUserWithNoStories() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", carol.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** An unknown user id returns 404. */
    @Test
    void returns404ForUnknownUser() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", 999999))
                .andExpect(status().isNotFound());
    }
}
