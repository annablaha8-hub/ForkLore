package com.team2c.forklore.story;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Locale;

/** Maps story visibility enum constants to the lowercase values used by the database schema. */
@Converter
public class StoryVisibilityConverter implements AttributeConverter<StoryVisibility, String> {

    /** Converts a StoryVisibility enum constant to the lowercase string used by the database. */
    @Override
    public String convertToDatabaseColumn(StoryVisibility visibility) {
        return visibility == null ? null : visibility.name().toLowerCase(Locale.ROOT);
    }

    /** Converts the lowercase string used by the database to a StoryVisibility enum constant. */
    @Override
    public StoryVisibility convertToEntityAttribute(String visibility) {
        return visibility == null ? null : StoryVisibility.valueOf(visibility.toUpperCase(Locale.ROOT));
    }
}
