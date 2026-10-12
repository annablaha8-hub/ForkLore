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

MySQL 8.4 runs in Docker. The Spring Boot backend connects to it with Hibernate (JPA); tables are
created/updated from entities (`spring.jpa.hibernate.ddl-auto=update`).

Run locally:

Open up Docker Desktop locally before running `docker compose up`

```sh
cp .env.example .env          # then edit the passwords
docker compose up -d db       # start MySQL on localhost:3306
cd backend && ./gradlew bootRun
```

If you change `MYSQL_USER` / `MYSQL_PASSWORD` in `.env`, set `DB_USER` / `DB_PASSWORD` (and
`DB_URL` if needed) when running the backend. Defaults match `.env.example`. Stop MySQL with
`docker compose down`; add `-v` to also wipe the data volume.

`./gradlew test` uses in-memory H2 (`backend/src/test/resources/application.properties`), so no
MySQL is required for tests.

``` mermaid
erDiagram
    USERS {
        int id PK
        string username(UNIQUE) 
        string password_hash
        string email(UNIQUE)
        datetime created_at
        datetime updated_at
    }

    STORIES {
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

    STORY_NODES {
        int id PK
        int story_id FK
        int author_id FK
        string title
        text content
        datetime created_at
        datetime updated_at
    }

    STORY_EDGES {
        int id PK
        int from_node_id FK
        int to_node_id FK
        string label
        int display_order
    }

    COLLABORATORS {
        int story_id PK, FK
        int user_id PK, FK
        string role
        datetime joined_at
    }

    USERS ||--o{ STORIES : owns
    USERS ||--o{ STORY_NODES : authors
    USERS ||--o{ COLLABORATORS : participates

    STORIES ||--o{ STORY_NODES : contains
    STORIES ||--o{ COLLABORATORS : has

    STORY_NODES ||--o{ STORY_EDGES : "outbound from"
    STORY_NODES ||--o{ STORY_EDGES : "inbound to"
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


### Running the application

1. Open docker desktop
2. docker compose 
```
cp .env.example .env          # then edit the passwords, skip if already done
docker compose up -d db       # start MySQL on localhost:3306
cd backend && ./gradlew bootRun
```

side note: if you want to wipe data volume, run 

```
docker compose down -v
```

3. Import our test user - for MVP demo purposes only

	1. Run `docker container ps`, and chose the container ID that corresponds to MySQL
	2. Run the following docker command, and modify as needed. Enter in the password you used in .env
	```
	docker container exec -it <container id from earlier> mysql -u <$MYSQL_USER from .env> -p
	```
	3. At this point, you can run whatever SQL commands you would like. Here, to insert a user into the forklore database, run the following SQL query:

		use forklore;
        INSERT INTO users (username, password_hash, email)
		VALUES ('testuser','$2a$10$53zKrwiLpnTofMdOqb1hJ.Pj3w1HOyEiq0BXbOZfx/hDvU62R1hR.', 'testemail');

4. navigate to the `/frontend` folder and run the following commands

```
npm install # to install dependencies if needed
npm run dev # this will run the server
```
You should get output that looks like this:

```
$ npm run dev

> frontend@0.0.0 dev
> vite


  VITE v8.3.1  ready in 445 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

5. In a browser of your choice, go to http://localhost:5173/
6. Login with the following credentials

```
testuser
TestPassword123!
```

#### Troubleshooting the application
If your user is properly added into the database, but you can't log in, make sure that you ran `cd backend && ./gradlew bootRun` because the backend may not be connected.
