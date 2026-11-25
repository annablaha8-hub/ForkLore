
package com.team2c.forklore.collab;

import com.team2c.forklore.TestJwt;
import com.team2c.forklore.collaborator.Collaborator;
import com.team2c.forklore.collaborator.CollaboratorRepository;
import com.team2c.forklore.collaborator.CollaboratorRole;
import com.team2c.forklore.edge.StoryEdge;
import com.team2c.forklore.edge.StoryEdgeRepository;
import com.team2c.forklore.node.StoryNode;
import com.team2c.forklore.node.StoryNodeRepository;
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
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@RecordApplicationEvents
class StoryChangedEventTest {

    private static final long MISSING_ID = 999_999L;

    @Autowired
    private WebApplicationContext applicationContext;

    @Autowired
    private ApplicationEvents events;

    @Autowired
    private StoryNodeRepository storyNodes;

    @Autowired
    private StoryEdgeRepository edges;

    @Autowired
    private StoryRepository stories;

    @Autowired
    private UserRepository users;

    @Autowired
    private CollaboratorRepository collaborators;

    private MockMvc mockMvc;

    private User author;
    private User viewer;
    private Story story;
    private StoryNode existing;

    @BeforeEach
    void seed() {
        author = users.save(new User("alice", "alice@example.com", "hash"));
        viewer = users.save(new User("viewer", "viewer@example.com", "hash"));

        story = stories.save(new Story(author.getId(), "Alice story", null));

        existing = storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(),
                        "Opening", "Once upon a time"));

        story.setStartNodeId(existing.getId());
        story = stories.saveAndFlush(story);

        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext)
                .apply(springSecurity())
                .defaultRequest(get("/").with(TestJwt.asUser(author.getId())))
                .build();
    }

    @Test
    void creatingAChapterPublishesNodeCreated() throws Exception {
        createNode(story.getId(),
                createNodeJson("Chapter 2", "Text", existing.getId(), "Go"))
                .andExpect(status().isCreated());

        assertEquals(List.of("node-created"), types(story.getId()));
    }

    @Test
    void updatingANodePublishesNodeUpdated() throws Exception {
        mockMvc.perform(put(nodeUrl(existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateNodeJson("Opening revised", "New text")))
                .andExpect(status().isOk());

        assertEquals(List.of("node-updated"), types(story.getId()));
    }

    @Test
    void deletingANodePublishesNodeDeleted() throws Exception {
        StoryNode leaf = createLeafWithIncomingEdge();

        mockMvc.perform(delete(nodeUrl(leaf.getId())))
                .andExpect(status().isNoContent());

        assertEquals(List.of("node-deleted"), types(story.getId()));
    }

    @Test
    void creatingAnEdgePublishesEdgeCreated() throws Exception {
        StoryNode destination = createNodeEntity("Chapter 2");

        createEdge(existing.getId(), destination.getId(), "Go")
                .andExpect(status().isCreated());

        assertEquals(List.of("edge-created"), types(story.getId()));
    }

    @Test
    void relabelingAnEdgePublishesEdgeUpdated() throws Exception {
        StoryNode destination = createNodeEntity("Chapter 2");
        StoryEdge edge = edges.saveAndFlush(
                new StoryEdge(story.getId(), existing.getId(),
                        destination.getId(), "Old label", 0));

        mockMvc.perform(put(edgeUrl(edge.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"label\":\"New label\"}"))
                .andExpect(status().isOk());

        assertEquals(List.of("edge-updated"), types(story.getId()));
    }

    @Test
    void deletingAnEdgePublishesEdgeDeleted() throws Exception {
        StoryNode secondParent = createNodeEntity("Second parent");
        StoryNode destination = createNodeEntity("Destination");

        StoryEdge firstEdge = edges.saveAndFlush(
                new StoryEdge(story.getId(), existing.getId(),
                        destination.getId(), "First route", 0));

        edges.saveAndFlush(
                new StoryEdge(story.getId(), secondParent.getId(),
                        destination.getId(), "Second route", 0));

        mockMvc.perform(delete(edgeUrl(firstEdge.getId())))
                .andExpect(status().isNoContent());

        assertEquals(List.of("edge-deleted"), types(story.getId()));
    }

    @Test
    void rejectedRequestsPublishNoEvents() throws Exception {
        collaborators.saveAndFlush(
                new Collaborator(story.getId(), viewer.getId(), CollaboratorRole.VIEWER));

        // A viewer is not allowed to update a node.
        mockMvc.perform(put(nodeUrl(existing.getId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateNodeJson("Hijacked", "New text"))
                        .with(TestJwt.asUser(viewer.getId())))
                .andExpect(status().isForbidden());

        assertTrue(types(story.getId()).isEmpty());

        // A blank node title is invalid.
        createNode(story.getId(),
                createNodeJson("   ", "Text", existing.getId(), null))
                .andExpect(status().isBadRequest());

        assertTrue(types(story.getId()).isEmpty());
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private List<String> types(Long storyId) {
        return events.stream(StoryChanged.class)
                .filter(event -> event.storyId().equals(storyId))
                .map(StoryChanged::type)
                .toList();
    }

    private String nodeUrl(long nodeId) {
        return "/api/stories/%d/nodes/%d".formatted(story.getId(), nodeId);
    }

    private String edgeUrl(long edgeId) {
        return "/api/stories/%d/edges/%d".formatted(story.getId(), edgeId);
    }

    private String nodesUrl() {
        return "/api/stories/%d/nodes".formatted(story.getId());
    }

    private String edgesUrl() {
        return "/api/stories/%d/edges".formatted(story.getId());
    }

    private ResultActions createNode(long storyId, String json) throws Exception {
        return mockMvc.perform(post("/api/stories/%d/nodes".formatted(storyId))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .with(TestJwt.asUser(author.getId())));
    }

    private String createNodeJson(String title, String content,
            Long fromNodeId, String label) {
        StringBuilder json = new StringBuilder()
                .append("{\"authorId\":").append(author.getId())
                .append(",\"title\":\"").append(title)
                .append("\",\"content\":\"").append(content).append('"');

        if (fromNodeId != null) {
            json.append(",\"fromNodeId\":").append(fromNodeId);
        }
        if (label != null) {
            json.append(",\"label\":\"").append(label).append('"');
        }

        return json.append('}').toString();
    }

    private String updateNodeJson(String title, String content) {
        return "{\"actorId\":%d,\"title\":\"%s\",\"content\":\"%s\"}"
                .formatted(author.getId(), title, content);
    }

    private ResultActions createEdge(long fromNodeId, long toNodeId,
            String label) throws Exception {
        return mockMvc.perform(post(edgesUrl())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                            "fromNodeId": %d,
                            "toNodeId": %d,
                            "label": "%s"
                        }
                        """.formatted(fromNodeId, toNodeId, label))
                .with(TestJwt.asUser(author.getId())));
    }

    private StoryNode createNodeEntity(String title) {
        return storyNodes.saveAndFlush(
                new StoryNode(story.getId(), author.getId(), title, "Text"));
    }

    private StoryNode createLeafWithIncomingEdge() {
        StoryNode leaf = createNodeEntity("Ending");

        edges.saveAndFlush(
                new StoryEdge(story.getId(), existing.getId(),
                        leaf.getId(), "Finish", 0));

        return leaf;
    }
}
