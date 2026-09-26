Here is where you will explain your plan for the Walking Skeleton.

We will talk more about this in the future. In summary, the Walking Skeleton is a plan for setting up a minimal version of your tech stack. This is less than a MVP (minimum viable product) as this is not meant to be a product. It is to prove that you are able to integrate the three main components of your application: front end, back end, and database. 

To complete the Skeleton you must be able to interact with your front end, have that interaction be sent to your backend, have something be stored in your database, and return a result back to the front end. This feature does not have to be particularly powerful or meaningful, but you must prove that you can communicate between each component of your application.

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