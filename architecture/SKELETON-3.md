# Sprint 3 Skeleton

## SKELETON:
The goal of this walking skeleton is to deliver a vertical slice of our application, focused around the collaboration, story reader features, and security to tie the whole project together.

We will implement a collaboration feature and a story reader feature. 

The collaboration feature allows multiple users who are granted permissions (permissions include: editor, viewer) to work on the same story. The author (the original creator of the story) can add collaborators for a given story. Collaboration will be done in real-time. Comments can be added by commentors, which will be visible to all authors of the story.

The Story Reader feature is a viewer that is, of course, read-only. The experience will look like reading a page in a book, and at the end of the chapter, the user will be presented with choices as buttons. Clicking on one of the choices will jump them to the corresponding branching chapter. The viewer should have pages (meaning we should automatically break the author's text into even pages for the author), so that readers will not lose their place. 

The user should also have real authentication with tokens, and session saves. 

The final product should be hosted publicly too, to GitLab pages with a CS VM backend and database.

Extra feature if we have time: Story Discovery
This feature will allow users to discover stories made public by other authors. They can filter by tags (genre, rating, etc) and can search by author or title.

### EXAMPLE FLOW:
Collaborators load a story and use a WebSocket to see each other's edits in real time. Typing appears immediately for the person editing, while the backend syncs changes to other collaborators.

```mermaid
sequenceDiagram

    actor Alice
    actor Bob
    participant ReactA as Alice's Client
    participant ReactB as Bob's Client
    participant API as Spring Boot Backend (WebSocket)
    participant DB as MySQL Database

    Alice->>ReactA: Open story
    ReactA->>API: GET /api/stories/{storyId}
    API->>DB: Load story
    DB-->>API: Story
    API-->>ReactA: Story
    ReactA-->>Alice: Display story

    Bob->>ReactB: Open the same story
    ReactB->>API: GET /api/stories/{storyId}
    API-->>ReactB: Story
    ReactB-->>Bob: Display story
    ReactA->>API: Connect to story updates via WebSocket
    ReactB->>API: Connect to story updates via WebSocket

    Alice->>ReactA: Type in a node
    ReactA-->>Alice: Show edit immediately
    ReactA->>API: Send edit over WebSocket
    API->>DB: Save edit
    API-->>ReactA: Broadcast updated story
    API-->>ReactB: Broadcast updated story
    ReactB-->>Bob: Show Alice's edit
```

Edits appear immediately for the person typing and are synced to collaborators over WebSocket.

### GOAL

This skeleton will be complete once all of these features are added and work across all layers of the architecture. 
