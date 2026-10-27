package com.team2c.forklore.story;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Locale;

/** Maps story status enum constants to the lowercase values used by the database schema. */
@Converter
public class StoryStatusConverter implements AttributeConverter<StoryStatus, String> {

    /** Converts a StoryStatus enum constant to the lowercase string used by the database. */
    @Override
    public String convertToDatabaseColumn(StoryStatus status) {
        return status == null ? null : status.name().toLowerCase(Locale.ROOT);
    }

    /** Converts the lowercase string used by the database to a StoryStatus enum constant. */
    @Override
    public StoryStatus convertToEntityAttribute(String status) {
        return status == null ? null : StoryStatus.valueOf(status.toUpperCase(Locale.ROOT));
    }
}
