package com.team2c.forklore.collaborator;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class CollaboratorRoleConverterTest {

    private final CollaboratorRoleConverter converter = new CollaboratorRoleConverter();

    @Test
    void mapsCollaboratorRoleToAndFromLowercaseDatabaseValues() {
        assertEquals("viewer", converter.convertToDatabaseColumn(CollaboratorRole.VIEWER));
        assertEquals(CollaboratorRole.EDITOR, converter.convertToEntityAttribute("editor"));
    }
}
