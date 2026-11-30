package com.team2c.forklore.node;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Stores and loads the collaborative state of a chapter and keeps its Markdown copy current. */
@Service
public class StoryNodeDocService {

    private final StoryNodeDocRepository docs;
    private final StoryNodeRepository storyNodes;

    /**
     * Creates the service. Spring supplies both arguments automatically.
     *
     * @param docs the repository for stored chapter states
     * @param storyNodes the repository for chapters
     */
    public StoryNodeDocService(StoryNodeDocRepository docs, StoryNodeRepository storyNodes) {
        this.docs = docs;
        this.storyNodes = storyNodes;
    }

    /**
     * Loads the stored state of a chapter.
     *
     * @param storyId the story the chapter must belong to
     * @param nodeId the chapter's id
     * @return the state, or empty if the editor has never saved this chapter
     */
    @Transactional(readOnly = true)
    public Optional<byte[]> loadState(Long storyId, Long nodeId) {
        return storyNodes.findByIdAndStoryId(nodeId, storyId)
                .flatMap(node -> docs.findById(nodeId).map(StoryNodeDoc::getState));
    }

    /**
     * Saves the state, and the Markdown into {@code story_nodes.content} when it fits.
     *
     * @param storyId the story the chapter must belong to
     * @param nodeId the chapter's id
     * @param state the binary Yjs state
     * @param markdown the Markdown snapshot of the same document
     * @return true if the Markdown was saved, false if it exceeded the size limit (the state is
     *     still saved)
     * @throws java.util.NoSuchElementException if the chapter is not in the story
     */
    @Transactional
    public boolean saveSnapshot(Long storyId, Long nodeId, byte[] state, String markdown) {
        StoryNode node = storyNodes.findByIdAndStoryId(nodeId, storyId).orElseThrow();
        StoryNodeDoc doc = docs.findById(nodeId)
                .orElseGet(() -> new StoryNodeDoc(nodeId, storyId, state));
        doc.setState(state);
        docs.save(doc);
        if (markdown.getBytes(StandardCharsets.UTF_8).length > StoryNodeService.MAX_CONTENT_BYTES) {
            return false;
        }
        node.edit(node.getTitle(), markdown);
        storyNodes.save(node);
        return true;
    }
}