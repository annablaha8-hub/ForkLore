package com.team2c.forklore.collaborator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collab.CollabNotifier.AccessChanged;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.user.User;
import com.team2c.forklore.user.UserRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests that changing, removing or transferring a collaborator publishes an
 * {@link AccessChanged} event that holds the role before and after, so the collaboration server
 * can tell the affected user what changed.
 *
 * <p>The events are recorded rather than delivered: the test transaction rolls back, so the
 * after-commit listener in {@code CollabNotifier} never runs.
 */
@SpringBootTest
@AutoConfigureMockMvc
@WithMockUser
@Transactional
@RecordApplicationEvents
class CollaboratorAccessEventTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ApplicationEvents events;
    @Autowired private UserRepository users;
    @Autowired private StoryRepository stories;
    @Autowired private CollaboratorRepository collaborators;

    private User alice;   // owner
    private User bob;     // editor
    private User carol;   // viewer
    private Story story;

    /** Alice owns "Lighthouse". Bob is an editor and Carol is a viewer. */
    @BeforeEach
    void seed() {
        alice = users.save(new User("alice", "alice@example.com", "hash"));
        bob = users.save(new User("bob", "bob@example.com", "hash"));
        carol = users.save(new User("carol", "carol@example.com", "hash"));
        story = stories.save(new Story(alice.getId(), "Lighthouse", null));
        collaborators.save(new Collaborator(story.getId(), bob.getId(), CollaboratorRole.EDITOR));
        collaborators.save(new Collaborator(story.getId(), carol.getId(), CollaboratorRole.VIEWER));
        stories.flush();
    }

    /** Changing a role reports the role the user had and the role they now have. */
    @Test
    void changingRoleReportsPreviousAndNewRole() throws Exception {
        changeRole(alice, carol, "COMMENTER").andExpect(status().isOk());

        assertEquals(
                List.of(new AccessChanged(story.getId(), carol.getId(),
                        CollaboratorRole.VIEWER, CollaboratorRole.COMMENTER)),
                accessChanges());
    }

    /** Demoting an editor reports EDITOR as the previous role. */
    @Test
    void demotingEditorReportsEditorAsPreviousRole() throws Exception {
        changeRole(alice, bob, "VIEWER").andExpect(status().isOk());

        assertEquals(
                List.of(new AccessChanged(story.getId(), bob.getId(),
                        CollaboratorRole.EDITOR, CollaboratorRole.VIEWER)),
                accessChanges());
    }

    /** Removing a collaborator reports the role they had and no new role. */
    @Test
    void removingReportsPreviousRoleAndNoNewRole() throws Exception {
        remove(alice, bob).andExpect(status().isNoContent());

        assertEquals(
                List.of(new AccessChanged(story.getId(), bob.getId(),
                        CollaboratorRole.EDITOR, null)),
                accessChanges());
    }

    /** A collaborator who leaves is reported the same way as one who is removed. */
    @Test
    void leavingReportsPreviousRoleAndNoNewRole() throws Exception {
        remove(carol, carol).andExpect(status().isNoContent());

        assertEquals(
                List.of(new AccessChanged(story.getId(), carol.getId(),
                        CollaboratorRole.VIEWER, null)),
                accessChanges());
    }

    /**
     * Transferring ownership changes two people's access, so two events are published: the new
     * owner goes from their old role to OWNER, and the old owner goes from OWNER to EDITOR.
     */
    @Test
    void transferReportsBothTheNewAndTheOldOwner() throws Exception {
        changeRole(alice, bob, "OWNER").andExpect(status().isOk());

        List<AccessChanged> changes = accessChanges();
        assertEquals(2, changes.size());
        assertTrue(changes.contains(new AccessChanged(story.getId(), bob.getId(),
                CollaboratorRole.EDITOR, CollaboratorRole.OWNER)));
        assertTrue(changes.contains(new AccessChanged(story.getId(), alice.getId(),
                CollaboratorRole.OWNER, CollaboratorRole.EDITOR)));
    }

    /** A rejected request changes nobody's access, so nobody is told. */
    @Test
    void rejectedChangePublishesNothing() throws Exception {
        changeRole(bob, carol, "EDITOR").andExpect(status().isForbidden());
        remove(bob, carol).andExpect(status().isForbidden());

        assertTrue(accessChanges().isEmpty());
    }

    // ---- helper methods ----

    /** Every access change published for the seeded story during this test. */
    private List<AccessChanged> accessChanges() {
        return events.stream(AccessChanged.class)
                .filter(event -> event.storyId().equals(story.getId()))
                .toList();
    }

    private String url() {
        return "/api/stories/%d/collaborators".formatted(story.getId());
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