
package com.team2c.forklore.collab;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.story.Story;
import com.team2c.forklore.story.StoryRepository;
import com.team2c.forklore.story.StoryVisibility;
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
 * Tests GET /api/stories/{storyId}/collab-access through the full stack on
 * in-memory H2. This is the endpoint the collaboration server calls to decide
 * whether a user may join a story's presence channel and whether they may edit.
 * Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StoryCollabAccessControllerTest {

    /** An id that no story is given during these tests. */
    private static final long MISSING_ID = 999_999L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private CollaboratorRepository collaborators;

    private User owner;
    private User editor;
    private User commenter;
    private User viewer;
    private User stranger;
    private Story story;

    /**
     * Alice owns "Lighthouse". Eddie is an editor, Carl a commenter and Vera
     * a viewer. Sam has no relationship to the story.
     */
    @BeforeEach
    void seed() {
        owner = users.save(new User("alice", "alice@example.com", "hash"));
        editor = users.save(new User("eddie", "eddie@example.com", "hash"));
        commenter = users.save(new User("carl", "carl@example.com", "hash"));
        viewer = users.save(new User("vera", "vera@example.com", "hash"));
        stranger = users.save(new User("sam", "sam@example.com", "hash"));

        story = stories.saveAndFlush(
                new Story(owner.getId(), "Lighthouse", null));

        collaborators.save(
                new Collaborator(story.getId(), editor.getId(), CollaboratorRole.EDITOR));
        collaborators.save(
                new Collaborator(story.getId(), commenter.getId(), CollaboratorRole.COMMENTER));
        collaborators.saveAndFlush(
                new Collaborator(story.getId(), viewer.getId(), CollaboratorRole.VIEWER));
    }

    /** The owner may join and edit. */
    @Test
    void ownerCanEdit() throws Exception {
        accessAs(owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(owner.getId()))
                .andExpect(jsonPath("$.role").value("OWNER"))
                .andExpect(jsonPath("$.canEdit").value(true));
    }

    /** An editor may join and edit. */
    @Test
    void editorCanEdit() throws Exception {
        accessAs(editor)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(editor.getId()))
                .andExpect(jsonPath("$.role").value("EDITOR"))
                .andExpect(jsonPath("$.canEdit").value(true));
    }

    /** A commenter may join but cannot edit. */
    @Test
    void commenterCannotEdit() throws Exception {
        accessAs(commenter)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(commenter.getId()))
                .andExpect(jsonPath("$.role").value("COMMENTER"))
                .andExpect(jsonPath("$.canEdit").value(false));
    }

    /** A viewer may join but cannot edit. */
    @Test
    void viewerCannotEdit() throws Exception {
        accessAs(viewer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(viewer.getId()))
                .andExpect(jsonPath("$.role").value("VIEWER"))
                .andExpect(jsonPath("$.canEdit").value(false));
    }

    /** A user with no role in the story is refused. */
    @Test
    void strangerIsForbidden() throws Exception {
        accessAs(stranger).andExpect(status().isForbidden());
    }

    /** Public visibility does not grant access to the collaboration channel. */
    @Test
    void strangerIsForbiddenEvenWhenStoryIsPublic() throws Exception {
        Story publicStory = stories.saveAndFlush(
                new Story(owner.getId(), "Public", null, StoryVisibility.PUBLIC));

        mockMvc.perform(get(url(publicStory.getId()))
                        .with(TestJwt.asUser(stranger.getId())))
                .andExpect(status().isForbidden());
    }

    /** An unknown story id returns 404. */
    @Test
    void missingStoryIsNotFound() throws Exception {
        mockMvc.perform(get(url(MISSING_ID))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNotFound());
    }

    /** A request with no bearer token is rejected before reaching the controller. */
    @Test
    void unauthenticatedRequestIsRejected() throws Exception {
        mockMvc.perform(get(url(story.getId())))
                .andExpect(status().isUnauthorized());
    }

    /** Once a collaborator is removed, the same check refuses them. */
    @Test
    void removedCollaboratorIsForbidden() throws Exception {
        accessAs(editor).andExpect(status().isOk());

        collaborators.deleteAll(collaborators.findByIdStoryId(story.getId()).stream()
                .filter(c -> c.getId().getUserId().equals(editor.getId()))
                .toList());
        collaborators.flush();

        accessAs(editor).andExpect(status().isForbidden());
    }

    // ---- helper methods ----

    /** The collab-access URL for a story. */
    private String url(long storyId) {
        return "/api/stories/%d/collab-access".formatted(storyId);
    }

    /** Requests story-level access, authenticated as the given user. */
    private ResultActions accessAs(User user) throws Exception {
        return mockMvc.perform(get(url(story.getId()))
                .with(TestJwt.asUser(user.getId())));
    }
}
