package com.team2c.forklore.collaborator;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Tests the CollaboratorRoleConverter class. */
class CollaboratorRoleConverterTest {

    private final CollaboratorRoleConverter converter = new CollaboratorRoleConverter();

    @Test
    /** Tests that the converter correctly maps CollaboratorRole enum constants to and from 
     * lowercase database values. 
     */
    void mapsCollaboratorRoleToAndFromLowercaseDatabaseValues() {
        assertEquals("viewer", converter.convertToDatabaseColumn(CollaboratorRole.VIEWER));
        assertEquals(CollaboratorRole.EDITOR, converter.convertToEntityAttribute("editor"));
    }
}
