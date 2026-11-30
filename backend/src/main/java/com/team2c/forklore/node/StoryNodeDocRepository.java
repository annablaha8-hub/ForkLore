package com.team2c.forklore.node;

import org.springframework.data.jpa.repository.JpaRepository;

/** Repository for the stored collaborative state of chapters. */
public interface StoryNodeDocRepository extends JpaRepository<StoryNodeDoc, Long> {

    /**
     * Deletes the state of every chapter in a story.
     *
     * @param storyId the story's id
     */
    void deleteByStoryId(Long storyId);
}