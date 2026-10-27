package com.team2c.forklore.collaborator;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Locale;

/** Maps collaborator role enum constants to the lowercase values used by the database schema. */
@Converter
public class CollaboratorRoleConverter implements AttributeConverter<CollaboratorRole, String> {

    /** Converts a CollaboratorRole enum constant to the lowercase string used by the database. */
    @Override
    public String convertToDatabaseColumn(CollaboratorRole role) {
        return role == null ? null : role.name().toLowerCase(Locale.ROOT);
    }

    /** Converts the lowercase string used by the database to a CollaboratorRole enum constant. */
    @Override
    public CollaboratorRole convertToEntityAttribute(String role) {
        return role == null ? null : CollaboratorRole.valueOf(role.toUpperCase(Locale.ROOT));
    }
}
