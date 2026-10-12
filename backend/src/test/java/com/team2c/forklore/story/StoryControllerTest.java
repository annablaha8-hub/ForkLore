package com.team2c.forklore.story;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests {@code GET} and {@code POST /api/users/{userId}/stories} through the full stack on in-memory H2.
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

    /** Creates a story for a user with a JSON body and returns the request builder result. */
    private ResultActions createStory(Object userId, String json)
            throws Exception {
        return mockMvc.perform(post("/api/users/{id}/stories", userId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    /** A valid request creates a private draft owned by the user and saves it. */
    @Test
    void createsDraftPrivateStoryOwnedByUser() throws Exception {
        long before = stories.count();

        createStory(carol.getId(), "{\"title\":\"  New tale  \",\"description\":\"d\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.title").value("New tale"))
                .andExpect(jsonPath("$.description").value("d"))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.visibility").value("PRIVATE"))
                .andExpect(jsonPath("$.ownerId").value(carol.getId()))
                .andExpect(jsonPath("$.role").value("owner"));

        assertEquals(before + 1, stories.count());
    }

    /** A visibility in the request is stored instead of the private default. */
    @Test
    void createsStoryWithRequestedVisibility() throws Exception {
        createStory(carol.getId(), "{\"title\":\"Open\",\"visibility\":\"PUBLIC\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.visibility").value("PUBLIC"));
    }

    /** The created story shows up in the owner's story list. */
    @Test
    void createdStoryAppearsInUserStoryList() throws Exception {
        createStory(carol.getId(), "{\"title\":\"Listed\"}").andExpect(status().isCreated());

        mockMvc.perform(get("/api/users/{id}/stories", carol.getId()))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Listed"))
                .andExpect(jsonPath("$[0].role").value("owner"));
    }

    /** A missing, empty or whitespace-only title is rejected with 400. */
    @Test
    void rejectsMissingOrBlankTitle() throws Exception {
        createStory(carol.getId(), "{}").andExpect(status().isBadRequest());
        createStory(carol.getId(), "{\"title\":\"\"}").andExpect(status().isBadRequest());
        createStory(carol.getId(), "{\"title\":\"   \"}").andExpect(status().isBadRequest());
    }

    /** A title longer than the 1000-character column is rejected with 400. */
    @Test
    void rejectsTooLongTitle() throws Exception {
        createStory(carol.getId(), "{\"title\":\"" + "a".repeat(1001) + "\"}")
                .andExpect(status().isBadRequest());
    }

    /** Creating a story for an unknown user returns 404. */
    @Test
    void createReturns404ForUnknownUser() throws Exception {
        createStory(999999, "{\"title\":\"Orphan\"}").andExpect(status().isNotFound());
    }
}
