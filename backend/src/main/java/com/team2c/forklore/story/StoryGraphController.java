package com.team2c.forklore.story;

import com.team2c.forklore.auth.CurrentUser;
import com.team2c.forklore.edge.StoryEdgeController.EdgeResponse;
import com.team2c.forklore.edge.StoryEdgeService;
import com.team2c.forklore.node.StoryNodeService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint for reading a story's whole graph, under {@code /api/stories/{storyId}/graph}. */
@RestController
@RequestMapping("/api/stories/{storyId}/graph")
public class StoryGraphController {

    /** One chapter in the graph. The chapter text is left out; load it with the node endpoint. */
    public record GraphNode(Long id, String title) {
    }

    /** JSON body returned for a story's graph: every chapter and every choice between them. */
    public record GraphResponse(List<GraphNode> nodes, List<EdgeResponse> edges) {
    }

    private final StoryNodeService storyNodeService;
    private final StoryEdgeService storyEdgeService;
    private final CurrentUser currentUser;

    /**
     * Creates the controller. Spring supplies all arguments automatically.
     *
     * @param storyNodeService the service used to list a story's nodes
     * @param storyEdgeService the service used to list a story's edges
     * @param currentUser the service used to find the current user
     */
    public StoryGraphController(StoryNodeService storyNodeService,
            StoryEdgeService storyEdgeService, CurrentUser currentUser) {
        this.storyNodeService = storyNodeService;
        this.storyEdgeService = storyEdgeService;
        this.currentUser = currentUser;
    }

    /**
     * Loads every chapter and choice in a story so the graph can be drawn.
     *
     * @param storyId the story's id
     * @param jwt the logged-in user, if any
     * @return 200 with the nodes and edges, either possibly empty, or 404 if the story does not
     *     exist
     * @throws ResponseStatusException with 403 if the user cannot read a private story
     */
    @GetMapping
    public ResponseEntity<GraphResponse> getGraph(@PathVariable Long storyId,
            @AuthenticationPrincipal Jwt jwt) {
        Long userId = currentUser.requireId(jwt);
        return storyNodeService.listForStory(storyId, userId)
                .flatMap(nodes -> storyEdgeService.listForStory(storyId, userId)
                        .map(edges -> new GraphResponse(
                                nodes.stream()
                                        .map(node -> new GraphNode(node.getId(), node.getTitle()))
                                        .toList(),
                                edges.stream().map(EdgeResponse::of).toList())))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
