package com.team2c.forklore.story;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeDoc;
import com.team2c.forklore.node.StoryNodeDocRepository;
import com.team2c.forklore.node.StoryNodeRepository;
import com.team2c.forklore.TestJwt;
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
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests listing, creating, editing and deleting stories under {@code /api/users/{userId}/stories} through
 * the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@WithMockUser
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

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryEdgeRepository edges;

    @Autowired 
    private StoryNodeDocRepository docs;

    private User alice;
    private User bob;
    private User carol;
    private Story aliceStory;
    private Story bobStory;

    /**
     * Alice owns "Alice story" and edits "Bob story"; Bob owns "Bob story" and views
     * "Alice story"; Carol has no stories.
     */
    @BeforeEach
    void seed() {
        alice = users.save(new User("alice", "alice@example.com", "hash"));
        bob = users.save(new User("bob", "bob@example.com", "hash"));
        carol = users.save(new User("carol", "carol@example.com", "hash"));

        aliceStory = stories.save(new Story(alice.getId(), "Alice story", null));
        bobStory = stories.save(new Story(bob.getId(), "Bob story", "desc"));

        collaborators.save(new Collaborator(bobStory.getId(), alice.getId(), CollaboratorRole.EDITOR));
        collaborators.save(new Collaborator(aliceStory.getId(), bob.getId(), CollaboratorRole.VIEWER));
        // Owner who is also listed as a collaborator must still appear only once.
        collaborators.save(new Collaborator(aliceStory.getId(), alice.getId(), CollaboratorRole.EDITOR));
        stories.flush();
    }

    /** Owned and collaborated stories are both returned, each once, with the right role. */
    @Test
    void returnsOwnedAndCollaboratingStoriesWithRoles() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", alice.getId())
                        .with(TestJwt.asUser(alice.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.title=='Alice story')].role").value("owner"))
                .andExpect(jsonPath("$[?(@.title=='Bob story')].role").value("editor"));
    }

    /** A collaborator with the viewer role sees the story marked as viewer. */
    @Test
    void returnsViewerRole() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", bob.getId())
                        .with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.title=='Alice story')].role").value("viewer"))
                .andExpect(jsonPath("$[?(@.title=='Bob story')].role").value("owner"));
    }

    /** A user who is part of no stories gets an empty list. */
    @Test
    void returnsEmptyListForUserWithNoStories() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", carol.getId())
                        .with(TestJwt.asUser(carol.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** An unknown user id returns 404. */
    @Test
    void returns404ForUnknownUser() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", 999999)
                        .with(TestJwt.asUser(999999L)))
                .andExpect(status().isNotFound());
    }

    @Test
    void routeUserIdMustMatchAuthenticatedUser() throws Exception {
        mockMvc.perform(get("/api/users/{id}/stories", bob.getId())
                        .with(TestJwt.asUser(alice.getId())))
                .andExpect(status().isForbidden());
    }

    /** Creates a story for a user with a JSON body and returns the request builder result. */
    private ResultActions createStory(Object userId, String json)
            throws Exception {
        return mockMvc.perform(post("/api/users/{id}/stories", userId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .with(TestJwt.asUser(Long.valueOf(userId.toString()))));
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

        mockMvc.perform(get("/api/users/{id}/stories", carol.getId())
                        .with(TestJwt.asUser(carol.getId())))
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

    /** Sends a delete request for a story, authenticated as the user named in the route. */
    private ResultActions deleteStory(Object userId, Object storyId) throws Exception {
        return mockMvc.perform(delete("/api/users/{userId}/stories/{storyId}", userId, storyId)
                .with(TestJwt.asUser(Long.valueOf(userId.toString()))));
    }

    /** The owner deletes a story, and its chapters, choices and collaborators go with it. */
    @Test
    void ownerDeletesStoryAndEverythingInIt() throws Exception {
        StoryNode opening = storyNodes.save(
                new StoryNode(aliceStory.getId(), alice.getId(), "Opening", ""));
        StoryNode tower = storyNodes.save(
                new StoryNode(aliceStory.getId(), alice.getId(), "Tower", ""));
        edges.save(new StoryEdge(aliceStory.getId(), opening.getId(), tower.getId(), "Climb", 0));
        aliceStory.setStartNodeId(opening.getId());
        stories.saveAndFlush(aliceStory);

        deleteStory(alice.getId(), aliceStory.getId()).andExpect(status().isNoContent());

        assertFalse(stories.existsById(aliceStory.getId()));
        assertTrue(storyNodes.findByStoryId(aliceStory.getId()).isEmpty());
        assertTrue(edges.findByStoryId(aliceStory.getId()).isEmpty());
        assertTrue(collaborators.findByIdStoryId(aliceStory.getId()).isEmpty());
    }

    /** Deleting one story leaves the user's other stories, and other stories' rows, in place. */
    @Test
    void deleteLeavesOtherStoriesAlone() throws Exception {
        deleteStory(alice.getId(), aliceStory.getId()).andExpect(status().isNoContent());

        assertTrue(stories.existsById(bobStory.getId()));
        assertEquals(1, collaborators.findByIdStoryId(bobStory.getId()).size());
        mockMvc.perform(get("/api/users/{id}/stories", alice.getId())
                        .with(TestJwt.asUser(alice.getId())))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Bob story"));
    }

    /** A token for another user cannot delete through the owner's route. */
    @Test
    void deleteRouteUserMustMatchAuthenticatedUser() throws Exception {
        mockMvc.perform(delete("/api/users/{userId}/stories/{storyId}", alice.getId(), aliceStory.getId())
                        .with(TestJwt.asUser(carol.getId())))
                .andExpect(status().isForbidden());

        assertTrue(stories.existsById(aliceStory.getId()));
    }

    /** A story with no chapters yet can be deleted. */
    @Test
    void deletesEmptyStory() throws Exception {
        Story empty = stories.saveAndFlush(new Story(carol.getId(), "Empty", null));

        deleteStory(carol.getId(), empty.getId()).andExpect(status().isNoContent());

        assertFalse(stories.existsById(empty.getId()));
    }

    /** An editor collaborator is not the owner, so the story is kept and 403 is returned. */
    @Test
    void collaboratorCannotDeleteStory() throws Exception {
        deleteStory(alice.getId(), bobStory.getId()).andExpect(status().isForbidden());

        assertTrue(stories.existsById(bobStory.getId()));
    }

    /** A user with no link to the story also gets 403. */
    @Test
    void strangerCannotDeleteStory() throws Exception {
        deleteStory(carol.getId(), aliceStory.getId()).andExpect(status().isForbidden());

        assertTrue(stories.existsById(aliceStory.getId()));
    }

    /** An unknown story or unknown user returns 404. */
    @Test
    void deleteReturns404ForUnknownStoryOrUser() throws Exception {
        deleteStory(alice.getId(), 999999).andExpect(status().isNotFound());
        deleteStory(999999, aliceStory.getId()).andExpect(status().isNotFound());
    }

    private ResultActions updateStory(Object userId, Object storyId, String json) throws Exception {
        return mockMvc.perform(put("/api/users/{u}/stories/{s}", userId, storyId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .with(TestJwt.asUser(Long.valueOf(userId.toString()))));
    }

    private Long storyIdByTitle(String title) {
        return stories.findAll().stream().filter(s -> s.getTitle().equals(title))
                .findFirst().orElseThrow().getId();
    }

    /** The owner can change the title, description and status. */
    @Test
    void ownerEditsTitleDescriptionAndStatus() throws Exception {
        Long id = storyIdByTitle("Alice story");

        updateStory(alice.getId(), id,
                "{\"title\":\"  Renamed  \",\"description\":\"new\",\"status\":\"PUBLISHED\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.description").value("new"))
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.role").value("owner"));

        assertEquals("Renamed", stories.findById(id).orElseThrow().getTitle());
    }

    /** An editor collaborator can edit too. */
    @Test
    void editorCanEdit() throws Exception {
        updateStory(alice.getId(), storyIdByTitle("Bob story"),
                "{\"title\":\"By alice\",\"status\":\"DRAFT\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("editor"));
    }

    /** A viewer cannot edit. */
    @Test
    void viewerCannotEdit() throws Exception {
        updateStory(bob.getId(), storyIdByTitle("Alice story"),
                "{\"title\":\"Hijack\",\"status\":\"DRAFT\"}")
                .andExpect(status().isForbidden());
    }

    /** A user with no relationship to the story cannot edit. */
    @Test
    void strangerCannotEdit() throws Exception {
        updateStory(carol.getId(), storyIdByTitle("Alice story"),
                "{\"title\":\"Hijack\",\"status\":\"DRAFT\"}")
                .andExpect(status().isForbidden());
    }

    /** Blank titles, missing or unknown statuses and too-long titles return 400. */
    @Test
    void rejectsInvalidEdits() throws Exception {
        Long id = storyIdByTitle("Alice story");
        updateStory(alice.getId(), id, "{\"title\":\"  \",\"status\":\"DRAFT\"}")
                .andExpect(status().isBadRequest());
        updateStory(alice.getId(), id, "{\"title\":\"Ok\"}").andExpect(status().isBadRequest());
        updateStory(alice.getId(), id, "{\"title\":\"Ok\",\"status\":\"NOPE\"}")
                .andExpect(status().isBadRequest());
        updateStory(alice.getId(), id,
                "{\"title\":\"" + "a".repeat(1001) + "\",\"status\":\"DRAFT\"}")
                .andExpect(status().isBadRequest());
    }

    /** Unknown user or story returns 404. */
    @Test
    void editReturns404ForUnknownUserOrStory() throws Exception {
        updateStory(999999, storyIdByTitle("Alice story"), "{\"title\":\"x\",\"status\":\"DRAFT\"}")
                .andExpect(status().isNotFound());
        updateStory(alice.getId(), 999999, "{\"title\":\"x\",\"status\":\"DRAFT\"}")
                .andExpect(status().isNotFound());
    }

    /** The owner can switch a story between private and public, and it is stored. */
    @Test
    void ownerChangesVisibility() throws Exception {
        Long id = storyIdByTitle("Alice story");

        updateStory(alice.getId(), id,
                "{\"title\":\"Alice story\",\"status\":\"DRAFT\",\"visibility\":\"PUBLIC\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.visibility").value("PUBLIC"));
        assertEquals(StoryVisibility.PUBLIC, stories.findById(id).orElseThrow().getVisibility());

        updateStory(alice.getId(), id,
                "{\"title\":\"Alice story\",\"status\":\"DRAFT\",\"visibility\":\"PRIVATE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.visibility").value("PRIVATE"));
        assertEquals(StoryVisibility.PRIVATE, stories.findById(id).orElseThrow().getVisibility());
    }

    /** Leaving visibility out of the request keeps the current value. */
    @Test
    void visibilityIsKeptWhenOmitted() throws Exception {
        Story open = stories.saveAndFlush(
                new Story(carol.getId(), "Open", null, StoryVisibility.PUBLIC));

        updateStory(carol.getId(), open.getId(), "{\"title\":\"Open 2\",\"status\":\"DRAFT\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.visibility").value("PUBLIC"));
    }

    /** An editor who is not the owner cannot change visibility, and nothing is saved. */
    @Test
    void editorCannotChangeVisibility() throws Exception {
        Long id = storyIdByTitle("Bob story");

        updateStory(alice.getId(), id,
                "{\"title\":\"Renamed\",\"status\":\"DRAFT\",\"visibility\":\"PUBLIC\"}")
                .andExpect(status().isForbidden());

        Story reloaded = stories.findById(id).orElseThrow();
        assertEquals(StoryVisibility.PRIVATE, reloaded.getVisibility());
        assertEquals("Bob story", reloaded.getTitle());
    }

    /** An editor may still edit when the visibility they send is the current one. */
    @Test
    void editorCanEditWhenVisibilityIsUnchanged() throws Exception {
        updateStory(alice.getId(), storyIdByTitle("Bob story"),
                "{\"title\":\"By alice\",\"status\":\"DRAFT\",\"visibility\":\"PRIVATE\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("editor"));
    }

    /** A visibility that does not exist is a 400. */
    @Test
    void rejectsUnknownVisibility() throws Exception {
        updateStory(alice.getId(), storyIdByTitle("Alice story"),
                "{\"title\":\"Ok\",\"status\":\"DRAFT\",\"visibility\":\"NOPE\"}")
                .andExpect(status().isBadRequest());
    }

    /** Deleting a story deletes the editor state of all its chapters, and only theirs. */
    @Test
    void deleteRemovesStoredChapterState() throws Exception {
        StoryNode opening = storyNodes.save(
                new StoryNode(aliceStory.getId(), alice.getId(), "Opening", ""));
        StoryNode bobNode = storyNodes.save(
                new StoryNode(bobStory.getId(), bob.getId(), "Opening", ""));
        docs.saveAndFlush(new StoryNodeDoc(opening.getId(), aliceStory.getId(), new byte[] {1}));
        docs.saveAndFlush(new StoryNodeDoc(bobNode.getId(), bobStory.getId(), new byte[] {2}));

        deleteStory(alice.getId(), aliceStory.getId()).andExpect(status().isNoContent());

        assertTrue(docs.findById(opening.getId()).isEmpty());
        assertTrue(docs.findById(bobNode.getId()).isPresent());
    }

}

