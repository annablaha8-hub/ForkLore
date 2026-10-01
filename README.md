# Specification Document

Please fill out this document to reflect your team's project. This is a living document and will need to be updated regularly. You may also remove any section to its own document (e.g. a separate standards and conventions document), however you must keep the header and provide a link to that other document under the header.

Also, be sure to check out the Wiki for information on how to maintain your team's requirements.

## Team 2c

<!--The name of your team.-->

### Project Abstract

<!--A one paragraph summary of what the software will do.-->

Our software will allow writers to create a branching story. This means that the story can branch off into directions allowing the reader to almost choose their own adventure. It will also be collaborative so multiple writers can work on it. 

Please view this file's source to see `<!--comments-->` with guidance on how you might use the different sections of this document. 

### Customer

Writters, authors and anyone who wants to collaborate with others to produce literature.

### Specification

<!--A detailed specification of the system. UML, or other diagrams, such as finite automata, or other appropriate specification formalisms, are encouraged over natural language.-->

<!--Include sections, for example, illustrating the database architecture (with, for example, an ERD).-->


#### Technology Stack

```mermaid
flowchart RL
subgraph Front End
    A(React Java)
end
    
subgraph Back End
    B(Java: SpringBoot)
end
    
subgraph Database
    C[(MySQL)]
end

A <-->|HTTP| B
B <--> C
```


#### Database

```mermaid
---
title: Story Database
---
erDiagram
    USER {
        int id PK
        string username
        string email
        string password_hash
        datetime created_at
    }

    STORY {
        int id PK
        int owner_id FK
        string title
        string description
        datetime created_at
        datetime updated_at
    }

    STORY_NODE {
        int id PK
        int story_id FK
        string title
        file story_file
        datetime created_at
        datetime updated_at
    }

    STORY_EDGE {
        int id PK
        int story_id FK
        int from_node_id FK
        int to_node_id FK
        string label
    }

    COLLABORATOR {
        int story_id PK, FK
        int user_id PK, FK
        string role
        datetime joined_at
    }



    USER ||--o{ STORY : owns
    STORY ||--o{ STORY_NODE : contains
    STORY ||--o{ STORY_EDGE : contains

    STORY_NODE ||--o{ STORY_EDGE : "starts from"
    STORY_NODE ||--o{ STORY_EDGE : "leads to"

    USER ||--o{ COLLABORATOR : participates
    STORY ||--o{ COLLABORATOR : has

```

``` mermaid
erDiagram
    USER {
        int id PK
        string username(UNIQUE) 
        string email(UNIQUE) 
        string password_hash
        datetime created_at
        datetime updated_at
    }

    STORY {
        int id PK
        int owner_id FK
        int start_node_id FK
        string title
        string description
        string status
        string visibility
        datetime created_at
        datetime updated_at
    }

    STORY_NODE {
        int id PK
        int story_id FK
        int author_id FK
        string title
        text content
        datetime created_at
        datetime updated_at
    }

    STORY_EDGE {
        int id PK
        int from_node_id FK
        int to_node_id FK
        string label
        int display_order
    }

    COLLABORATOR {
        int story_id PK, FK
        int user_id PK, FK
        string role
        datetime joined_at
    }

    NODE_VERSION {
        int id PK
        int node_id FK
        int author_id FK
        int version_number
        string title
        text content
        datetime created_at
    }

    USER ||--o{ STORY : owns
    USER ||--o{ STORY_NODE : authors
    USER ||--o{ COLLABORATOR : participates
    USER ||--o{ NODE_VERSION : revises

    STORY ||--o{ STORY_NODE : contains
    STORY ||--o{ COLLABORATOR : has
    STORY_NODE ||--o{ NODE_VERSION : has

    STORY_NODE ||--o{ STORY_EDGE : "outbound from"
    STORY_NODE ||--o{ STORY_EDGE : "inbound to"
```


#### Class Diagram

```mermaid

classDiagram

    class User {
        -Long id
        -String username
        -String email
        -String passwordHash
        -LocalDateTime createdAt

        +createStory(String title, String description) Story
        +getStories() List~Story~
    }

    class Story {
        -Long id
        -String title
        -String description
        -LocalDateTime createdAt
        -LocalDateTime updatedAt

        +addNode(StoryNode node) void
        +removeNode(StoryNode node) void
        +addEdge(StoryEdge edge) void
        +removeEdge(StoryEdge edge) void
        +addCollaborator(User user, Role role) void
        +removeCollaborator(User user) void
    }

    class StoryNode {
        -Long id
        -String title
        -String content
        -LocalDateTime createdAt
        -LocalDateTime updatedAt

        +updateContent(String content) void
        +updateTitle(String title) void
        +createRevision(User author) NodeRevision
    }

    class StoryEdge {
        -Long id
        -String label

        +getFromNode() StoryNode
        +getToNode() StoryNode
    }

    class Collaborator {
        -Role role
        -LocalDateTime joinedAt

        +canEdit() boolean
        +canInvite() boolean
        +canDeleteStory() boolean
    }


    class Role {
        <<enumeration>>
        OWNER
        EDITOR
        VIEWER
    }

    User "1" --> "0..*" Story : owns
    Story "1" *-- "0..*" StoryNode : contains
    Story "1" *-- "0..*" StoryEdge : contains

    StoryNode "1" <-- "0..*" StoryEdge : from
    StoryNode "1" <-- "0..*" StoryEdge : to

    Story "1" *-- "0..*" Collaborator : has
    User "1" --> "0..*" Collaborator : participates
    Collaborator --> Role : has

````


#### Flowchart


```mermaid
---
title: Collaborative Story Writing Application Flowchart
---
graph TD;
    Start([Start]) --> Login[/Login or Register/];

    Login --> Auth{Authentication Successful?};
    Auth -->|No| Login_Error[/Display Error/];
    Login_Error --> Login;
    Auth -->|Yes| Dashboard[Story Dashboard];

    Dashboard --> Story_Action{Choose Story Action};

    Story_Action -->|Create Story| Create_Story[Create New Story];
    Create_Story --> Story_Workspace[Open Story Workspace];

    Story_Action -->|Open Story| Select_Story[Select Story];
    Select_Story --> Permission{Has Access?};
    Permission -->|No| Access_Error[/Display Access Error/];
    Access_Error --> Dashboard;
    Permission -->|Yes| Story_Workspace;

    Story_Workspace --> Action{Choose Action};

    Action -->|Edit Story| Edit_Story[Edit Story Content];
    Edit_Story --> Story_Workspace;

    Action -->|Manage Branches| Manage_Branches[Create or Edit Story Branches];
    Manage_Branches --> Story_Workspace;

    Action -->|View Story Graph| View_Graph[View Story Structure];
    View_Graph --> Story_Workspace;

    Action -->|Manage Collaborators| Collaborators[Add or Remove Collaborators];
    Collaborators --> Story_Workspace;

    Action -->|Return to Dashboard| Dashboard;

    Action -->|Logout| Logout[Log Out];
    Logout --> End([End]);
```

#### Behavior


```mermaid
---
title: Sample State Diagram For Coffee Application
---
stateDiagram
    [*] --> Login
    Login --> Story : create/open
    Login --> AddCollaborator : invite
    AddCollaborator --> Story
    Story --> NewStoryNode : create chapter
    NewStoryNode --> NewEdgeNode : create edge
    NewEdgeNode --> NewStoryNode : create edge
    NewStoryNode --> EndNode : ending
    EndNode --> Publish 
```

#### Sequence Diagram

```mermaid
sequenceDiagram

participant ReactFrontend
participant Java Spring Boot Backend
participant MySQLDatabase

ReactFrontend ->> Java Spring Boot Backend: HTTP Request (e.g., GET /api/data)
activate Java Spring Boot Backend

Java Spring Boot Backend ->> MySQLDatabase: Query (e.g., SELECT * FROM data_table)
activate MySQLDatabase

MySQLDatabase -->> Java Spring Boot Backend: Result Set
deactivate MySQLDatabase

Java Spring Boot Backend -->> ReactFrontend: JSON Response
deactivate Java Spring Boot Backend
```


### Standards & Conventions

<!--This is a link to a seperate coding conventions document / style guide-->
[Style Guide & Conventions](STYLE.md)
