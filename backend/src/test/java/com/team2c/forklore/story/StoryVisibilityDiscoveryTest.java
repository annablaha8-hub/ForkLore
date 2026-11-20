package com.team2c.forklore.story;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import org.springframework.transaction.annotation.Transactional;

/**
 * Tests that changing a story's visibility or status through the API changes whether it shows
 * up on the discovery page ({@code GET /api/stories}). Each test's data is rolled back.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StoryVisibilityDiscoveryTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private StoryRepository stories;

    private User owner;

    @BeforeEach
    void seed() {
        owner = users.save(new User("owner", "owner@example.com", "hash"));
    }

    /** Saves a story with the given visibility and status. */
    private Story save(String title, StoryVisibility visibility, StoryStatus status) {
        Story story = new Story(owner.getId(), title, "about " + title, visibility);
        story.edit(title, "about " + title, status);
        return stories.saveAndFlush(story);
    }

    /** Sends the owner's edit of a story, with the given status and visibility. */
    private ResultActions edit(Story story, StoryStatus status, StoryVisibility visibility)
            throws Exception {
        return mockMvc.perform(put("/api/users/{u}/stories/{s}", owner.getId(), story.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"%s\",\"status\":\"%s\",\"visibility\":\"%s\"}"
                        .formatted(story.getTitle(), status, visibility))
                .with(TestJwt.asUser(owner.getId())));
    }

    private ResultActions discover() throws Exception {
        return mockMvc.perform(get("/api/stories").with(TestJwt.asUser(owner.getId())));
    }

    /** Making a published public story private removes it from discovery. */
    @Test
    void makingStoryPrivateRemovesItFromDiscovery() throws Exception {
        Story story = save("Visible", StoryVisibility.PUBLIC, StoryStatus.PUBLISHED);
        discover().andExpect(jsonPath("$.totalElements").value(1));

        edit(story, StoryStatus.PUBLISHED, StoryVisibility.PRIVATE).andExpect(status().isOk());

        discover().andExpect(jsonPath("$.totalElements").value(0));
    }

    /** Making a published private story public adds it to discovery. */
    @Test
    void makingPublishedStoryPublicShowsItInDiscovery() throws Exception {
        Story story = save("Hidden", StoryVisibility.PRIVATE, StoryStatus.PUBLISHED);
        discover().andExpect(jsonPath("$.totalElements").value(0));

        edit(story, StoryStatus.PUBLISHED, StoryVisibility.PUBLIC).andExpect(status().isOk());

        discover().andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].title").value("Hidden"));
    }

    /** A public story is only discoverable once it is published, not as a draft or archived. */
    @Test
    void publicStoryIsOnlyDiscoverableWhenPublished() throws Exception {
        Story story = save("Draft first", StoryVisibility.PRIVATE, StoryStatus.DRAFT);

        edit(story, StoryStatus.DRAFT, StoryVisibility.PUBLIC).andExpect(status().isOk());
        discover().andExpect(jsonPath("$.totalElements").value(0));

        edit(story, StoryStatus.PUBLISHED, StoryVisibility.PUBLIC).andExpect(status().isOk());
        discover().andExpect(jsonPath("$.totalElements").value(1));

        edit(story, StoryStatus.ARCHIVED, StoryVisibility.PUBLIC).andExpect(status().isOk());
        discover().andExpect(jsonPath("$.totalElements").value(0));
    }

    /** Unlisted stories never appear in discovery, even when published. */
    @Test
    void unlistedStoryIsNotDiscoverable() throws Exception {
        Story story = save("Unlisted", StoryVisibility.PUBLIC, StoryStatus.PUBLISHED);

        edit(story, StoryStatus.PUBLISHED, StoryVisibility.UNLISTED).andExpect(status().isOk());

        discover().andExpect(jsonPath("$.totalElements").value(0));
    }

    /** A story created as public stays out of discovery until it is published. */
    @Test
    void storyCreatedAsPublicAppearsOnceItIsPublished() throws Exception {
        mockMvc.perform(post("/api/users/{u}/stories", owner.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Fresh\",\"visibility\":\"PUBLIC\"}")
                        .with(TestJwt.asUser(owner.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.visibility").value("PUBLIC"));
        discover().andExpect(jsonPath("$.totalElements").value(0));

        Story created = stories.findByOwnerId(owner.getId()).get(0);
        assertEquals(StoryVisibility.PUBLIC, created.getVisibility());
        edit(created, StoryStatus.PUBLISHED, StoryVisibility.PUBLIC).andExpect(status().isOk());

        discover().andExpect(jsonPath("$.totalElements").value(1));
    }
}