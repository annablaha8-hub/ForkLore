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
    A(React)
    T(TipTap Editor)
end

subgraph Back End
    B(Java: Spring Boot)
    H(Node.js: Hocuspocus)
end

subgraph Database
    C[(MySQL)]
end

A <-->|HTTP / REST API| B
A <-->|WebSocket / Yjs| H
B <--> C
```

## Environments
 
The backend and database run on our team's CS VM (`cs506x2c.cs.wisc.edu`) in Docker. The frontend runs locally. You can also run the backend locally, against either the shared VM database or your own local database.
 
| Mode | When to use it | How |
|---|---|---|
| Local backend + shared VM database | Default for development | Open the DB tunnel, then `docker compose up --build` |
| Local backend + local database | Offline work, or experiments that shouldn't touch shared data | `docker compose -f compose.yaml -f compose.local.yaml up --build` |
| VM backend | Shared demo / integration testing, when manually deployed | A maintainer must update it separately from CI (see [Manual deployment to the CS VM](#manual-deployment-to-the-cs-vm)); reach it through an SSH tunnel |


## Database

MySQL 8.4 runs in Docker on the CS team VM. The Spring Boot backend connects to it with Hibernate (JPA); tables are
created/updated from entities (`spring.jpa.hibernate.ddl-auto=update`).

### Prerequisites

- Campus VPN connected (required for SSH to the VM)
- Docker and Docker Compose
- Your CS login, and access to the team VM (`<your-cs-login>@cs506x2c.cs.wisc.edu`)
- The database password and collaboration secret

### One-time setup

1. Copy the example env file and fill it in:

```
   cp .env.example .env
```

   | Variable | Value |
   |---|---|
   |`MYSQL_ROOT_PASSWORD` | shared root password |
   | `MYSQL_DATABASE` | `forklore` |
   | `MYSQL_USER` | shared user for db|
   | `MYSQL_PASSWORD` | the shared app-user password (from the team lead) |
   | `JWT_SECRET` | Base64-encoded random secret with at least 32 bytes |
   | `COLLAB_SECRET` | Base64-encoded random secret with at least 32 bytes |

Generate a signing secret with `openssl rand -base64 32` and put its output in `.env` as
`JWT_SECRET`. Do not commit or share the secret. The backend uses it to sign HS256 access tokens; changing it invalidates tokens signed with the previous value. Tokens expire after 15 minutes by default. `JWT_ISSUER` and `JWT_EXPIRATION` can optionally override the defaults (`forklore` and`PT15M`).

Do the same thing for `COLLAB_SECRET`. This is what allows the Spring Boot backend and Hocuspocus collaboration server to trust each other.


After login, send the returned token on protected API requests using
`Authorization: Bearer <accessToken>`. Registration (`POST /api/users`), login
(`POST /api/auth/login`), API documentation, and `/actuator/health` are public; other endpoints require a valid token. Authentication is stateless, so the backend does not create a login session.

### Every time you work on the project

1. Connect to the campus VPN.
2. Open the SSH tunnel and **leave that terminal open**:

```
   ssh -L 53306:localhost:53306 <your-cs-login>@cs506x2c.cs.wisc.edu
```

   On Linux, use `-L 0.0.0.0:53306:localhost:53306` instead, so the backend
   container can reach the tunnel.

3. In another terminal, start the app:

```
   docker compose up --build
```

The backend is at http://localhost:8080.

### Check the connection

If you want to confirm your connection:

1. Via the Backend Health Endpoint:
Visit http://localhost:8080/actuator/health in your browser or run 

``` 
curl http://localhost:8080/actuator/health
```

Look for "db": {"status": "UP"} in the JSON response payload.

2. Via MySQL CLI
(You have to have the mysql command-line client installed on your computer)
With the tunnel open , query remote tables 

```
mysql -h 127.0.0.1 -P 53306 -u forklore -p forklore -e "show tables;"

```

### Running a local database instead (optional)

To work offline, or to experiment without affecting the shared data, use a
local MySQL container. No tunnel is needed:

```
docker compose -f compose.yaml -f compose.local.yaml up --build
```

Local data lives in the `db_data` Docker volume. To reset it:

```
docker compose -f compose.yaml -f compose.local.yaml down -v
```

Here `-v` only deletes your local volume. Don't use it against the VM.


```sh
cp .env.example .env          # then edit the passwords
docker compose -f compose.yaml -f compose.local.yaml up --build       # start MySQL on localhost:3306
```

If you change `MYSQL_USER` / `MYSQL_PASSWORD` in `.env`, set `DB_USER` / `DB_PASSWORD` (and
`DB_URL` if needed) when running the backend. When running Spring Boot directly, also export`JWT_SECRET` from `.env` or set it in the process environment. Defaults match `.env.example`.
Stop MySQL with
`docker compose down`; add `-v` to also wipe the data volume.

`./gradlew test` uses in-memory H2 (`backend/src/test/resources/application.properties`), so no
MySQL is required for tests.

## Manual deployment to the CS VM
 
The backend and database run together from `compose.vm.yaml` in `~/private/forklore` on the VM, under the Docker Compose project name `forklore`. A user-space `cloudflared` Quick Tunnel provides public HTTPS to the backend's loopback-only port. The VM builds the backend image from the repo (`./backend`), so nothing is built or copied from a laptop. Backend deployments are not automatic: the GitLab pipeline does not connect to the VM or update it. A maintainer must log in to the VM and run the manual deployment steps below after changes are ready.
 
| Service | Container | VM port |
|---|---|---|
| Spring Boot backend | `forklore-backend` | `127.0.0.1:8080` (proxied by `cloudflared`) |
| MySQL 8.4 | `forklore-db` | `127.0.0.1:53306` (maps to 3306 in the container) |

### Public endpoint and CORS configuration

The VM's `.env` must define `CORS_ALLOWED_ORIGINS` as the exact GitLab Pages origin (scheme and
hostname only, without a project path). For example:

```
CORS_ALLOWED_ORIGINS=https://project-2c-be2918.pages.doit.wisc.edu
```

Start the tunnel on the VM with `~/bin/cloudflared tunnel --url http://localhost:8080` and use the
`https://<generated-name>.trycloudflare.com` address it prints as the GitLab project CI/CD
variable `VITE_API_BASE_URL`. This URL is public configuration, not a secret. The frontend build
fails if it is missing or does not use HTTPS. The tunnel URL must be kept current in GitLab and
the VM's backend `.env` CORS list whenever the Quick Tunnel is restarted.

Cloudflare Quick Tunnels do not require inbound VM ports, but their generated hostname is
temporary and may change when the tunnel process restarts. `nohup` keeps the process detached
from an SSH session, but does not make the Quick Tunnel survive a VM reboot or provide a stable
hostname. For a stable deployment, replace it with a named Cloudflare Tunnel. MySQL and the
backend's port 8080 are bound to loopback; do not make either port public.
 
### Manual deployment

Pipelines run lint, tests, and builds, but a successful pipeline does not deploy the application. Merging to `main` does not update the VM. The person deploying needs working interactive SSH access to the VM and permission to update the project there. CI SSH-key variables are not used.
 
```
ssh <your-cs-login>@cs506x2c.cs.wisc.edu
cd ~/private/forklore
# Set CORS_ALLOWED_ORIGINS to the GitLab Pages origin in the VM's .env.
git pull --ff-only origin main
docker compose -f compose.vm.yaml -p forklore up --build -d
curl -f http://localhost:8080/actuator/health
docker logs --tail=100 forklore-backend
```

Start the Quick Tunnel on the VM and copy its generated hostname to the GitLab
`VITE_API_BASE_URL` variable. Verify the public endpoint with:

```
curl -f https://<generated-name>.trycloudflare.com/actuator/health
```

The VM clone uses a read-only GitLab deploy key to fetch the repository (Settings → Repository → Deploy keys); this is separate from SSH authentication to log in to the VM. The VM's `.env` is not in Git; if it's lost, recreate it from `.env.example` with the real passwords.
 
### Reaching the deployed backend

The public API is available at the current `VITE_API_BASE_URL` tunnel hostname. The VM backend
can also be reached through an SSH tunnel for development. Use local port `8081` so it doesn't
clash with a local backend on `8080`:
 
```
ssh -L 8081:localhost:8080 <your-cs-login>@cs506x2c.cs.wisc.edu
curl http://localhost:8081/actuator/health
```
 
You can open both tunnels in one command:
 
```
ssh -L 53306:localhost:53306 -L 8081:localhost:8080 <your-cs-login>@cs506x2c.cs.wisc.edu
```

### Maintainers: how the VM database is run

- Location on the VM: `~/private/forklore`
- Start/update: `docker compose -f compose.vm.yaml -p forklore up -d`
- Host port: `53306` (maps to MySQL's 3306 inside the container)
- **Never run `docker compose down -v`** on the VM; it can delete the database volume. Plain `docker compose -f compose.vm.yaml -p forklore down` is safe.
- Database data lives in a Docker volume, not in the repo. Back it up before risky changes:
```
docker exec forklore-db mysqldump -uroot -p --single-transaction forklore > ~/private/forklore-backup.sql
```
 
- Check status and logs:
```
docker compose -f compose.vm.yaml -p forklore ps
docker logs --tail=100 forklore-backend
```
 
- Old images build up over time. Reclaim space with `docker image prune -f`.
- Don't commit `.env`, and don't expose the DB port publicly. Access is only through the SSH tunnel.


### Database Diagram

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

    STORY_NODE_DOCS {
        int node_id PK, FK
        int story_id
        blob state
        datetime updated_at
    }

    STORY_NODES ||--o| STORY_NODE_DOCS : "has editor state"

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
#### CI/CD

GitLab CI runs frontend linting, frontend tests, backend tests against H2 and MySQL, and a separate MySQL schema check. It also builds the frontend and backend, runs GitLab SAST and secret-detection scans, and publishes the frontend to GitLab Pages from the default branch. The default-branch site uses `/`, and the Pages job copies `index.html` to `404.html` so app routes can load directly. Configure `VITE_API_BASE_URL` and the VM's `CORS_ALLOWED_ORIGINS` as described in [Public endpoint and CORS configuration](#public-endpoint-and-cors-configuration). The `e2e_smoke` job (Playwright, see [Playwright tests](#playwright-tests)) runs on the default branch or manually from a merge request and is allowed to fail, so it does not block merge requests until it proves stable; it does not use Docker Compose, because the CI runner cannot start a docker-in-docker service (it runs the backend jar against a MySQL service instead). The database tests use isolated CI MySQL services and do not connect to the VM. Frontend
and backend test results are published as JUnit reports. Backend tests use `cleanTest` so Gradle cannot reuse results from a previous run and skip the real-MySQL integration test.

Pipelines run for merge requests and branches; when a branch has an open merge request, its duplicate branch pipeline is skipped. The `pages` job automatically deploys the frontend from the default branch; merge-request pipelines validate the build but do not publish preview sites. CI jobs require a GitLab runner tagged `dind`. The pipeline deploys the frontend but does not deploy the VM backend; see [Manual deployment to the CS VM](#manual-deployment-to-the-cs-vm) to update it. GitLab Pages must be enabled for the project.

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


### Running the application locally

1. Open docker desktop
2. Start the database and the backend (terminal 1):
```
cp .env.example .env          # then edit the passwords, skip if already done
docker compose -f compose.yaml -f compose.local.yaml up --build # runs backend and collab server, uses a local MySQL db
cd backend && ./gradlew bootRun
```

side note: if you want to wipe data volume, run 

```
docker compose down -v
```

3. Import our test user - for MVP demo purposes only. Nagivate to the `/database` folder and run the following script to import data into the database:

```bash
bash seed.sh
```

4. navigate to the `/frontend` folder and run the following commands (terminal 3):

```
cd frontend
npm install
npm run dev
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
alice
demo1234
```

#### Troubleshooting the application
If your user is properly added into the database, but you can't log in, make sure that you ran `cd backend && ./gradlew bootRun` because the backend may not be connected.

### Playwright tests

The Playwright smoke tests are small end-to-end tests that drive a real browser against the real app. Unlike the mocked vitest tests, they catch frontend/backend contract breaks: the frontend calls the real backend, which reads a real MySQL database loaded with the demo seed data.

#### How it works

- **Tests** live in `frontend/e2e/smoke.spec.js`; config is `frontend/playwright.config.js` (Chromium only, `baseURL` `http://localhost:5173`).
- **The stack:** MySQL and the Spring Boot backend run in Docker (`compose.local.yaml`), seeded by `database/seed.sh`. Playwright starts the Vite dev server itself (`webServer` in the config), and Vite proxies `/api` to the backend on port 8080.
- **What is covered:** log in and land on discovery (only public, published stories show), load more, tag filter, search, create a story with tags, and My stories.
- **Independent tests:** every test logs in through the UI as the seeded user `alice` (password `demo1234`; `bob` and `carol` also exist). The access token only lives in memory, so there is no saved login state. Tests only read seed data or create stories with unique titles, so they can run in any order or in parallel.
- **Selectors** use roles and labels (there are no `data-testid` attributes), e.g. `getByRole('button', { name: 'fantasy' })`.
- **Vitest ignores `e2e/`**; unit tests still run with `npm test`.

#### Running the tests locally

Requires Docker running, Node, and a `.env` (see `.env.example`; it needs `JWT_SECRET` and `COLLAB_SECRET`). From the repo root:

```bash
scripts/e2e.sh
```

The script starts the database and backend with `compose.local.yaml`, waits for `/actuator/health`, seeds the data (safe to re-run), installs Chromium on first run and runs the tests. Extra arguments go to Playwright:

| Command | What it does |
|---|---|
| `scripts/e2e.sh` | Run all tests headless |
| `scripts/e2e.sh --headed` | Watch the browser (add `--workers=1` to run one test at a time) |
| `scripts/e2e.sh --ui` | Playwright's interactive UI mode |
| `scripts/e2e.sh -g "search"` | Run only tests whose name matches |

If the stack is already running and seeded, skip the script: `cd frontend && npm run e2e` (same arguments work, e.g. `npm run e2e -- --headed`). Stop the stack with `docker compose -f compose.yaml -f compose.local.yaml down`. The HTML report is written to `frontend/playwright-report/` (`npx playwright show-report`).

#### In CI

The `e2e_smoke` job (stage `e2e`) runs on the default branch, or manually from a merge request, and is allowed to fail so it does not block merge requests until it proves stable. The CI runner cannot run docker-in-docker, so the job does not use Compose: it runs in the Playwright image with a `mysql:8.4` service, loads `database/schema.sql` and `seed.sql` with the MySQL client, starts the backend jar from `build_backend`, and lets Playwright start Vite. It sets `VITE_API_BASE_URL` empty inline so the browser uses the local backend instead of the deployed one. The report, `test-results/` and `backend.log` are uploaded as job artifacts.

#### Known limitation

A page refresh currently logs the user out (the access token is only kept in memory), so the tests do not assert that a filtered or searched view survives a refresh.
