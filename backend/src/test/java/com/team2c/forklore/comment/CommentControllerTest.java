package com.team2c.forklore.comment;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

/**
 * Tests the comment endpoints through the full stack on in-memory H2.
 * Each test's data is rolled back.
 */
@SpringBootTest
@Transactional
class CommentControllerTest {

    private static final long MISSING_ID = 999_999L;

    @Autowired
    private WebApplicationContext applicationContext;

    private MockMvc mockMvc;

    @Autowired
    private CommentRepository comments;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private UserRepository users;

    @Autowired
    private CollaboratorRepository collaborators;

    private User owner;
    private User commenter;
    private User editor;
    private User viewer;
    private User stranger;
    private Story story;
    private StoryNode opening;

    @BeforeEach
    void seed() {
        owner = users.save(new User("alice", "alice@example.com", "hash"));
        commenter = users.save(new User("commenter", "commenter@example.com", "hash"));
        editor = users.save(new User("editor", "editor@example.com", "hash"));
        viewer = users.save(new User("viewer", "viewer@example.com", "hash"));
        stranger = users.save(new User("stranger", "stranger@example.com", "hash"));
        story = stories.save(new Story(owner.getId(), "Lighthouse", null, StoryVisibility.PRIVATE));
        opening = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), owner.getId(), "Arrival", "You arrive at the gate."));
        story.setStartNodeId(opening.getId());
        story = stories.saveAndFlush(story);
        collaborators.save(new Collaborator(story.getId(), commenter.getId(), CollaboratorRole.COMMENTER));
        collaborators.save(new Collaborator(story.getId(), editor.getId(), CollaboratorRole.EDITOR));
        collaborators.save(new Collaborator(story.getId(), viewer.getId(), CollaboratorRole.VIEWER));
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext)
                .apply(springSecurity())
                .defaultRequest(get("/").with(TestJwt.asUser(commenter.getId())))
                .build();
    }

    @Test
    void commenterCreatesAndListsARangedComment() throws Exception {
        createComment(commenter, "Tighten this opening.", 1, 10, "You arrive")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.body").value("Tighten this opening."))
                .andExpect(jsonPath("$.authorUsername").value("commenter"))
                .andExpect(jsonPath("$.fromOffset").value(1))
                .andExpect(jsonPath("$.toOffset").value(10))
                .andExpect(jsonPath("$.quotedText").value("You arrive"))
                .andExpect(jsonPath("$.resolved").value(false));

        mockMvc.perform(get(commentsUrl()).with(TestJwt.asUser(editor.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].body").value("Tighten this opening."));
    }

    @Test
    void allowsAChapterLevelCommentWithNoRange() throws Exception {
        createComment(commenter, "Overall this chapter works.", null, null, null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fromOffset").value(nullValue()))
                .andExpect(jsonPath("$.toOffset").value(nullValue()));
    }

    @Test
    void ownerAndEditorCanAlsoComment() throws Exception {
        createComment(owner, "From the owner.", null, null, null).andExpect(status().isCreated());
        createComment(editor, "From the editor.", 2, 5, "arr").andExpect(status().isCreated());
        assertEquals(2, comments.findByStoryId(story.getId()).size());
    }

    @Test
    void viewerCannotComment() throws Exception {
        createComment(viewer, "Nope.", null, null, null).andExpect(status().isForbidden());
        assertTrue(comments.findByStoryId(story.getId()).isEmpty());
    }

    @Test
    void strangerCannotListOrCommentOnPrivateStory() throws Exception {
        mockMvc.perform(get(commentsUrl()).with(TestJwt.asUser(stranger.getId())))
                .andExpect(status().isForbidden());
        createComment(stranger, "Nope.", null, null, null).andExpect(status().isForbidden());
    }

    @Test
    void rejectsBlankOrOversizedBodiesAndBadRanges() throws Exception {
        createComment(commenter, "   ", null, null, null).andExpect(status().isBadRequest());
        createComment(commenter, "x".repeat(2001), null, null, null).andExpect(status().isBadRequest());
        createComment(commenter, "Bad range", 5, 5, "x").andExpect(status().isBadRequest());
        createComment(commenter, "Bad range", 5, null, "x").andExpect(status().isBadRequest());
    }

    @Test
    void editorResolvesAComment() throws Exception {
        createComment(commenter, "Fix this.", 1, 4, "You").andExpect(status().isCreated());
        Long commentId = comments.findByStoryId(story.getId()).get(0).getId();

        mockMvc.perform(put(resolveUrl(commentId)).with(TestJwt.asUser(editor.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resolved").value(true));

        mockMvc.perform(get(commentsUrl()).with(TestJwt.asUser(editor.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void commenterCannotResolve() throws Exception {
        createComment(commenter, "Fix this.", null, null, null).andExpect(status().isCreated());
        Long commentId = comments.findByStoryId(story.getId()).get(0).getId();

        mockMvc.perform(put(resolveUrl(commentId)).with(TestJwt.asUser(commenter.getId())))
                .andExpect(status().isForbidden());
        assertEquals(false, comments.findById(commentId).orElseThrow().isResolved());
    }

    @Test
    void missingStoryChapterOrCommentReturns404() throws Exception {
        mockMvc.perform(get(commentsUrl(MISSING_ID, opening.getId())))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(commentsUrl(story.getId(), MISSING_ID)))
                .andExpect(status().isNotFound());
        mockMvc.perform(put(resolveUrl(MISSING_ID)).with(TestJwt.asUser(editor.getId())))
                .andExpect(status().isNotFound());
    }

    private String commentsUrl() {
        return commentsUrl(story.getId(), opening.getId());
    }

    private String commentsUrl(long storyId, long nodeId) {
        return "/api/stories/%d/nodes/%d/comments".formatted(storyId, nodeId);
    }

    private String resolveUrl(long commentId) {
        return commentsUrl() + "/" + commentId + "/resolve";
    }

    private ResultActions createComment(User actor, String body, Integer from, Integer to,
            String quotedText) throws Exception {
        String fromJson = from == null ? "null" : from.toString();
        String toJson = to == null ? "null" : to.toString();
        String quoteJson = quotedText == null ? "null" : "\"" + quotedText + "\"";
        return mockMvc.perform(post(commentsUrl())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"" + body + "\",\"fromOffset\":" + fromJson
                        + ",\"toOffset\":" + toJson + ",\"quotedText\":" + quoteJson + "}")
                .with(TestJwt.asUser(actor.getId())));
    }
}
