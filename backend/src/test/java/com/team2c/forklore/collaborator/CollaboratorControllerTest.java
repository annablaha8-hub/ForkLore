package com.team2c.forklore.collaborator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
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
 * Tests the collaborator endpoints under {@code /api/stories/{storyId}/collaborators} through
 * the full stack on in-memory H2. Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@WithMockUser
@Transactional
class CollaboratorControllerTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository users;
    @Autowired private StoryRepository stories;
    @Autowired private CollaboratorRepository collaborators;

    private User alice;   // owner
    private User bob;     // editor
    private User carol;   // viewer
    private User dave;    // not part of the story
    private Story story;

    /**
     * Alice owns "Lighthouse". Bob is an editor and Carol is a viewer. Dave exists as a user but
     * has no relationship to the story.
     */
    @BeforeEach
    void seed() {
        alice = users.save(new User("alice", "alice@example.com", "hash"));
        bob = users.save(new User("bob", "bob@example.com", "hash"));
        carol = users.save(new User("carol", "carol@example.com", "hash"));
        dave = users.save(new User("dave", "dave@example.com", "hash"));
        story = stories.save(new Story(alice.getId(), "Lighthouse", null));
        collaborators.save(new Collaborator(story.getId(), bob.getId(), CollaboratorRole.EDITOR));
        collaborators.save(new Collaborator(story.getId(), carol.getId(), CollaboratorRole.VIEWER));
        stories.flush();
    }

    // ---- POST: add a collaborator ----

    /** The owner can add a user by username, and the new role is returned and saved. */
    @Test
    void ownerAddsCommenter() throws Exception {
        add(alice, "dave", "COMMENTER")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("COMMENTER"));
        assertTrue(collaborators.findById(new CollaboratorId(story.getId(), dave.getId())).isPresent());
    }

    /** An editor is not allowed to add collaborators, so the request returns 403. */
    @Test
    void nonOwnerCannotAdd() throws Exception {
        add(bob, "dave", "VIEWER").andExpect(status().isForbidden());
    }

    @Test
    void bodyActorIdCannotOverrideAuthenticatedUser() throws Exception {
        mockMvc.perform(post(url()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actorId\":%d,\"username\":\"dave\",\"role\":\"VIEWER\"}"
                                .formatted(alice.getId()))
                        .with(TestJwt.asUser(bob.getId())))
                .andExpect(status().isForbidden());
    }

    /**
     * Invalid additions are rejected: OWNER cannot be granted this way or an unknown role name
     * (400), a user who is already a collaborator or is the owner (409), and a username that
     * does not exist (404).
     */
    @Test
    void addRejectsOwnerRoleDuplicatesAndUnknownUsers() throws Exception {
        add(alice, "dave", "OWNER").andExpect(status().isBadRequest());
        add(alice, "bob", "VIEWER").andExpect(status().isConflict());
        add(alice, "alice", "VIEWER").andExpect(status().isConflict());
        add(alice, "nobody", "VIEWER").andExpect(status().isNotFound());
        add(alice, "dave", "NOPE").andExpect(status().isBadRequest());
    }

    // ---- PUT: change a role or transfer ownership ----

    /** The owner can change a collaborator's role, and the new role is stored. */
    @Test
    void ownerChangesRole() throws Exception {
        changeRole(alice, carol, "COMMENTER").andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("COMMENTER"));
        assertEquals(CollaboratorRole.COMMENTER,
                collaborators.findById(new CollaboratorId(story.getId(), carol.getId()))
                        .orElseThrow().getRole());
    }

    /** An editor cannot change anyone's role, so the request returns 403. */
    @Test
    void editorCannotChangeRoles() throws Exception {
        changeRole(bob, carol, "EDITOR").andExpect(status().isForbidden());
    }

    /** The owner's own role cannot be lowered through this endpoint; it returns 400. */
    @Test
    void ownerRoleCannotBeChangedDirectly() throws Exception {
        changeRole(alice, alice, "VIEWER").andExpect(status().isBadRequest());
    }

    /**
     * Changing a collaborator to OWNER transfers the story. The story's owner id points at the
     * new owner, the old owner becomes an editor, and the new owner's collaborator row is
     * removed because ownership is stored on the story.
     */
    @Test
    void transferMakesTargetOwnerAndDemotesOldOwnerToEditor() throws Exception {
        changeRole(alice, bob, "OWNER").andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("OWNER"));

        assertEquals(bob.getId(), stories.findById(story.getId()).orElseThrow().getOwnerId());
        assertEquals(CollaboratorRole.EDITOR,
                collaborators.findById(new CollaboratorId(story.getId(), alice.getId()))
                        .orElseThrow().getRole());
        assertTrue(collaborators.findById(new CollaboratorId(story.getId(), bob.getId())).isEmpty());
    }

    /** Ownership can only go to an existing collaborator, not to a user outside the story. */
    @Test
    void transferToNonCollaboratorIsRejected() throws Exception {
        changeRole(alice, dave, "OWNER").andExpect(status().isNotFound());
    }

    // ---- DELETE: remove a collaborator ----

    /**
     * A collaborator can remove themselves (leave the story). The owner cannot be removed: the
     * owner trying to leave gets 400, and anyone else trying to remove the owner gets 403 because
     * only the owner may remove other people.
     */
    @Test
    void collaboratorCanLeaveButOwnerCannot() throws Exception {
        remove(carol, carol).andExpect(status().isNoContent());
        remove(alice, alice).andExpect(status().isBadRequest());
        remove(bob, alice).andExpect(status().isForbidden());
    }

    /** A collaborator who is not the owner cannot remove another collaborator (403). */
    @Test
    void collaboratorCannotRemoveSomeoneElse() throws Exception {
        remove(bob, carol).andExpect(status().isForbidden());
    }

    // ---- GET: list collaborators ----

    /**
     * Any member of the story, including a viewer, can list the collaborators. The owner is
     * listed first with the role OWNER. Someone who is not part of the story gets 403.
     */
    @Test
    void listShowsOwnerFirstAndRequiresMembership() throws Exception {
        mockMvc.perform(get(url()).with(TestJwt.asUser(carol.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].username").value("alice"))
                .andExpect(jsonPath("$[0].role").value("OWNER"));
        mockMvc.perform(get(url()).with(TestJwt.asUser(dave.getId())))
                .andExpect(status().isForbidden());
    }

    // ---- helper methods ----

    /** The collaborators URL of the seeded story. */
    private String url() {
        return "/api/stories/%d/collaborators".formatted(story.getId());
    }

    /** Sends a POST that adds {@code username} with {@code role}, acting as {@code actor}. */
    private ResultActions add(User actor, String username, String role) throws Exception {
        return mockMvc.perform(post(url()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"%s\",\"role\":\"%s\"}".formatted(username, role))
                .with(TestJwt.asUser(actor.getId())));
    }

    /** Sends a PUT that gives {@code target} a new role, acting as {@code actor}. */
    private ResultActions changeRole(User actor, User target, String role) throws Exception {
        return mockMvc.perform(put(url() + "/" + target.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"%s\"}".formatted(role))
                .with(TestJwt.asUser(actor.getId())));
    }

    /** Sends a DELETE that removes {@code target}, acting as {@code actor}. */
    private ResultActions remove(User actor, User target) throws Exception {
        return mockMvc.perform(delete(url() + "/" + target.getId())
                .with(TestJwt.asUser(actor.getId())));
    }
}