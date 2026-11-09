# Sprint 2 Skeleton

## SKELETON:
The goal of this walking skeleton is to deliver a vertical slice of our application, focused around the story branching aspect of the client's request.

We will implement a "story graph" feature, where we can click on a story we have created, see a graph of the story's chapter nodes and edges, and click on a node to edit the contents. Around that, we have some more satellite features like edit and deleting nodes and editing a story's metadata. We also will implement account creation, CI/CD integration, and supporting backend and database work on the VM.

The features should work across all layers of the architecture, namely:
- Frontend: User should be able to click on stories, see a visual graph, dialogs associated with edit, delete, and creation,  
- Backend: Should handle user requests and database results.
- Database: All changes to data should persist in the database.

All containerized within Docker. 

## NOTES ON DESIGN DECISIONS:

Node and Edge Behavior:
We wanted to prevent orphan children, so we have the following constraints implemented.
- Can only delete nodes.
- Cannot delete edges from nodes with less than 2 edges coming into it (cannot disconnect the graph with edge deletion)
- Nodes will be listed left to right by displayOrder. They will be under their parent.

CI/CD:
- As per REQ-7, we have integrated a CI/CD pipeline into our workflows.
- This runs for every MR push, with linting, unit testing, and building.

VM: 
- Backend and Database are on the VM. This 

### EXAMPLE FLOW:
Example flow of a user adding a chapter that branches from an existing chapter in their story.

```mermaid
sequenceDiagram

    actor User
    participant React as React Frontend
    participant API as Spring Boot Backend
    participant DB as MySQL Database

    User->>React: Open a story and select "Add a branch"
    React->>API: GET /api/stories/{storyId}/nodes and /edges
    API->>DB: Load story chapters and choices
    DB-->>API: Chapters and choices
    API-->>React: 200 OK + graph data
    React-->>User: Display the story graph and add-chapter form
    User->>React: Enter chapter title, content, and choice label
    User->>React: Click "Add chapter"

    React->>API: POST /api/stories/{storyId}/nodes
    Note over React,API: JSON includes authorId, title, content, fromNodeId, and label

    API->>DB: INSERT chapter node and connecting choice
    DB-->>API: Stored node and edge

    API-->>React: 201 Created + node and edge JSON
    React-->>User: Display the new chapter and branch in the story graph
```

### GOAL
The Walking Skeleton is complete when a user can complete the following tasks, and their changes are persisted in the DB, returning errors for invalid input or when requests cannot be made.

- Create an account with valid email, unique username, and matching passwords (Matching refers to when you type your password, you need to confirm the password by typing it again and it should match).
- Click on a story, return the nodes and edges associated with that story in a graph interface form.
- Clicking on a node opens a text editor.
- Add a start node and nodes from the parent that branch out.
- Can delete a leaf node and an edge where the node has >= 2 edges into it.
- Can edit the story's title, status, and description.
- Logging out and back in retains the changes.

Successfully completing this flow proves that our core technology stack is integrated.