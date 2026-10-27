package com.team2c.forklore.story;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Tests the StoryStatusConverter and StoryVisibilityConverter classes. */
class StoryEnumConverterTest {

    private final StoryStatusConverter statusConverter = new StoryStatusConverter();
    private final StoryVisibilityConverter visibilityConverter = new StoryVisibilityConverter();

    @Test
    /** Tests that the StoryStatusConverter correctly maps StoryStatus enum constants to 
     * and from lowercase database values.
     */
    void mapsStoryStatusToAndFromLowercaseDatabaseValues() {
        assertEquals("draft", statusConverter.convertToDatabaseColumn(StoryStatus.DRAFT));
        assertEquals(StoryStatus.PUBLISHED, statusConverter.convertToEntityAttribute("published"));
    }

    @Test
    /** Tests that the StoryVisibilityConverter correctly maps StoryVisibility enum 
     * constants to and from lowercase database values.
     */
    void mapsStoryVisibilityToAndFromLowercaseDatabaseValues() {
        assertEquals("private",
                visibilityConverter.convertToDatabaseColumn(StoryVisibility.PRIVATE));
        assertEquals(StoryVisibility.UNLISTED,
                visibilityConverter.convertToEntityAttribute("unlisted"));
    }
}
