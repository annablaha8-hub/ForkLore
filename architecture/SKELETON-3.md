# Sprint 3 Skeleton

## SKELETON:
The goal of this walking skeleton is to deliver a vertical slice of our application, focused around the collaboration and story reader features.

We will implement a collaboration feature and a story reader feature. 

The collaboration feature allows multiple users who are granted permissions (permissions include: editor, viewer) to work on the same story. The author (the original creator of the story) can add collaborators for a given story. We will use a versioning and locking system to allow for edits without conflicts (for now). Locking means, for a given node, once a collaborator starts editing it, no other collaborators can edit it. 

The Story Reader feature is a viewer that is, of course, read-only. The experience will look like reading a page in a book, and at the end of the chapter, the user will be presented with choices as buttons. Clicking on one of the choices will jump them to the corresponding branching chapter. The viewer should have pages (meaning we should automatically break the author's text into even pages for the author), so that readers will not lose their place. A book mark feature could be handy as well.

The features should work across all layers of the architecture. All parts, including frontend (?), should be containerized withing Docker. 

### EXAMPLE FLOW:

### GOAL
