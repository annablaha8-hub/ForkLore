package com.team2c.forklore.collaborator;

/**
 * What a user may do with a story. COMMENTER, EDITOR and VIEWER are stored as text in the
 * {@code role} column. OWNER is never stored: ownership lives in {@code stories.owner_id}, and
 * OWNER here is only used to report the owner and to request an ownership transfer.
 */
public enum CollaboratorRole {
    OWNER,
    EDITOR,
    COMMENTER,
    VIEWER;

    /** Owners and editors may change chapters and story details. */
    public boolean canEdit() {
        return this == OWNER || this == EDITOR;
    }

    /** Everyone except viewers may comment. */
    public boolean canComment() {
        return this != VIEWER;
    }

    /** Only the owner may add, change or remove collaborators. */
    public boolean canManageCollaborators() {
        return this == OWNER;
    }
}