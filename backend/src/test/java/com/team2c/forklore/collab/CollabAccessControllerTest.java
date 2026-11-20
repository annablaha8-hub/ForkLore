package com.team2c.forklore.collab;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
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
 * Tests {@code GET /api/stories/{storyId}/nodes/{nodeId}/collab-access} through the full stack on
 * in-memory H2. This is the endpoint the collaboration server calls to decide whether a
 * connection may open and whether it may edit. Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CollabAccessControllerTest {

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

    @Autowired
    private CollaboratorRepository collaborators;

    private User owner;
    private User editor;
    private User commenter;
    private User viewer;
    private User stranger;
    private Story story;
    private StoryNode node;
    private StoryNode otherStoryNode;

    /**
     * Alice owns "Lighthouse" with one chapter. Eddie is an editor, Carl a commenter and Vera a
     * viewer. Sam has no relationship to the story. A second story owned by Alice holds a chapter
     * that must not be reachable through the first story's URL.
     */
    @BeforeEach
    void seed() {
        owner = users.save(new User("alice", "alice@example.com", "hash"));
        editor = users.save(new User("eddie", "eddie@example.com", "hash"));
        commenter = users.save(new User("carl", "carl@example.com", "hash"));
        viewer = users.save(new User("vera", "vera@example.com", "hash"));
        stranger = users.save(new User("sam", "sam@example.com", "hash"));

        story = stories.save(new Story(owner.getId(), "Lighthouse", null));
        node = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), owner.getId(), "Arrival", "You arrive."));
        story.setStartNodeId(node.getId());
        story = stories.saveAndFlush(story);

        Story otherStory = stories.save(new Story(owner.getId(), "Other story", null));
        otherStoryNode = storyNodes.saveAndFlush(
                new StoryNode(otherStory.getId(), owner.getId(), "Elsewhere", "Text."));

        collaborators.save(new Collaborator(story.getId(), editor.getId(), CollaboratorRole.EDITOR));
        collaborators.save(
                new Collaborator(story.getId(), commenter.getId(), CollaboratorRole.COMMENTER));
        collaborators.saveAndFlush(
                new Collaborator(story.getId(), viewer.getId(), CollaboratorRole.VIEWER));
    }

    /** The owner may connect and edit. */
    @Test
    void ownerCanEdit() throws Exception {
        accessAs(owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(owner.getId()))
                .andExpect(jsonPath("$.role").value("OWNER"))
                .andExpect(jsonPath("$.canEdit").value(true));
    }

    /** An editor may connect and edit. */
    @Test
    void editorCanEdit() throws Exception {
        accessAs(editor)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(editor.getId()))
                .andExpect(jsonPath("$.role").value("EDITOR"))
                .andExpect(jsonPath("$.canEdit").value(true));
    }

    /** A commenter may connect but only to view. */
    @Test
    void commenterCannotEdit() throws Exception {
        accessAs(commenter)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("COMMENTER"))
                .andExpect(jsonPath("$.canEdit").value(false));
    }

    /** A viewer may connect but only to view. */
    @Test
    void viewerCannotEdit() throws Exception {
        accessAs(viewer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("VIEWER"))
                .andExpect(jsonPath("$.canEdit").value(false));
    }

    /** A user with no role in the story is refused. */
    @Test
    void strangerIsForbidden() throws Exception {
        accessAs(stranger).andExpect(status().isForbidden());
    }

    /** A public story is readable by anyone, but collaboration still needs membership. */
    @Test
    void strangerIsForbiddenEvenWhenStoryIsPublic() throws Exception {
        Story publicStory = stories.save(
                new Story(owner.getId(), "Public", null, StoryVisibility.PUBLIC));
        StoryNode publicNode = storyNodes.saveAndFlush(
                new StoryNode(publicStory.getId(), owner.getId(), "Opening", "Text."));

        mockMvc.perform(get(url(publicStory.getId(), publicNode.getId()))
                        .with(TestJwt.asUser(stranger.getId())))
                .andExpect(status().isForbidden());
    }

    /** A chapter that belongs to another story cannot be reached through this story's URL. */
    @Test
    void nodeFromAnotherStoryIsNotFound() throws Exception {
        mockMvc.perform(get(url(story.getId(), otherStoryNode.getId()))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNotFound());
    }

    /** An unknown chapter id returns 404. */
    @Test
    void missingNodeIsNotFound() throws Exception {
        mockMvc.perform(get(url(story.getId(), MISSING_ID))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNotFound());
    }

    /** An unknown story id returns 404. */
    @Test
    void missingStoryIsNotFound() throws Exception {
        mockMvc.perform(get(url(MISSING_ID, node.getId()))
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isNotFound());
    }

    /** A request with no bearer token is rejected before reaching the controller. */
    @Test
    void unauthenticatedRequestIsRejected() throws Exception {
        mockMvc.perform(get(url(story.getId(), node.getId())))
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

    /** The collab-access URL for a chapter. */
    private String url(long storyId, long nodeId) {
        return "/api/stories/%d/nodes/%d/collab-access".formatted(storyId, nodeId);
    }

    /** Asks for access to the seeded chapter, authenticated as {@code user}. */
    private ResultActions accessAs(User user) throws Exception {
        return mockMvc.perform(get(url(story.getId(), node.getId()))
                .with(TestJwt.asUser(user.getId())));
    }
}