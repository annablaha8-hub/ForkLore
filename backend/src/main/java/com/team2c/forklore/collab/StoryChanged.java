package com.team2c.forklore.collab;

/**
 * A change to a story's chapter graph. {@code type} is one of node-created, node-updated,
 * node-deleted, edge-created, edge-updated, edge-deleted.
 */
public record StoryChanged(Long storyId, String type) {
}