# Sprint 1 Skeleton

## SKELETON:
The goal of the walking skeleton is to verify that three main components of the application can successfully communicate with one another. 

The components are:
- Frontend: React
- Backend: Java + Spring Boot
- Database: MySQL

All containerized within Docker. 

We will implement a minimal "create story" feature. A default user will be able to enter basic information for a story through the React frontend. The frontend will send the data to the Spring Boot backend, which will process the request and store the story in the MySQL database. The backend will then return the stored story to the frontend, where the result will be displayed to the user.

### EXAMPLE FLOW:

```mermaid
sequenceDiagram

    actor User
    participant React as React Frontend
    participant API as Spring Boot Backend
    participant DB as MySQL Database

    User->>React: Enter story title/content
    User->>React: Click "Create Story"

    React->>API: POST /api/stories
    Note over React,API: JSON story data

    API->>DB: INSERT story
    DB-->>API: Stored story

    API-->>React: 201 Created + Story JSON
    React-->>User: Display created story
```


### ARCHITECTURE
```mermaid
flowchart LR

    U[User] -->|Creates Story| R[React Frontend]

    R -->|HTTP POST /api/stories| S[Spring Boot REST API]

    S -->|Story Entity / Repository| M[(MySQL Database)]

    M -->|Stored Story| S

    S -->|JSON Response| R

    R -->|Display Created Story| U
```

### GOAL
The Walking Skeleton is complete when a user can enter a story in the React interface, submit it to the Spring Boot backend, have the story persist in MySQL, receive the stored story from the backend, and see the returned result displayed in React.

Successfully completing this flow proves that our core technology stack is integrated.