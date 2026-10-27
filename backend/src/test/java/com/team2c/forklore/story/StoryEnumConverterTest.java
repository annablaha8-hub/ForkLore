package com.team2c.forklore.story;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class StoryEnumConverterTest {

    private final StoryStatusConverter statusConverter = new StoryStatusConverter();
    private final StoryVisibilityConverter visibilityConverter = new StoryVisibilityConverter();

    @Test
    void mapsStoryStatusToAndFromLowercaseDatabaseValues() {
        assertEquals("draft", statusConverter.convertToDatabaseColumn(StoryStatus.DRAFT));
        assertEquals(StoryStatus.PUBLISHED, statusConverter.convertToEntityAttribute("published"));
    }

    @Test
    void mapsStoryVisibilityToAndFromLowercaseDatabaseValues() {
        assertEquals("private",
                visibilityConverter.convertToDatabaseColumn(StoryVisibility.PRIVATE));
        assertEquals(StoryVisibility.UNLISTED,
                visibilityConverter.convertToEntityAttribute("unlisted"));
    }
}
