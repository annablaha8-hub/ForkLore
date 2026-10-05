Author: Mia Lor
Date: 10/02/2026 

# Why I needed to research
We are using docker containers for our application (we need containers for the database and Springboot). This is a report about some Docker commands as well as how to configure all of the containers so we can automate our build process.

# Time spent:
-Researching: 210 minutes
-Report writing: 60 minutes

# Terminology
- Docker containers: isolated processes for each component of the application
- Docker container images: standardized packages that has all of the files, binaries, librarys, and configurations to run a container. Images are immunitable and composed of layers where each layer is a set of file system changes (additions, removals, modifications of files).

# Purpose of Containerizing applications
1. Streamlined CI/CD - containers provide a consistent environment to work in.
2. Simplified dependency management - All app dependencies are the same.
3. Better resource management - Docker containers run more efficiently because they're on the host system's kernal.
4. Isolated environments - Can run multiple applications with different dependencies/configurations independenty.


# Docker commands
See the CLI cheat sheet docker provides for a quick overview. https://docs.docker.com/get-started/docker_cheatsheet.pdf


# Creating your docker container 

## For MySQL
See https://hub.docker.com/_/mysql for more details about manual creation specifically for docker containers for mysql. This is a brief overview that covers how ```docker compose``` works.

In a file called ```compose.yaml```, we will have something like the following contents:

```
services:

  db:
    image: mysql:8.4
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: rootpassword
      MYSQL_DATABASE: myapp
      MYSQL_USER: myuser
      MYSQL_PASSWORD: mypassword
    volumes:
      - mysql_data:/var/lib/mysql

volumes:
  mysql_data:
```

In this example, we are creating a service called 'db' that can be referred to by other services. In this service, we create a MySQL container whose root password is 'rootpassword' and then start it. The name of the database we created is called 'myapp'. The image used to create this container is 'mysql:8.4'. If it stops, we try to restart it.

Something important to note is that 'volumes' is a place where Docker stores data outside of the container. This prevents us from losing data if the container were to be deleted.

## For frontend and backend

It's a similar idea with setting up the frontend and backend where the ```compose.yaml``` file contains what we need to create an automatic workflow for our application.

```
services:

  frontend:
    build: ./frontend
    ports:
      - "5173:5173"

  backend:
    build: ./backend
    ports:
      - "8080:8080"
    depends_on:
      - db
```

## docker compose
To create the docker containers, we just need to run ```docker compose up --build```

# Sources
1. https://www.docker.com/blog/how-to-dockerize-react-app/
2. https://docs.docker.com/get-started/tutorials/run-an-app/#before-you-start
3. https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/
4. https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-an-image/
6. https://hub.docker.com/_/mysql 
7. https://docs.docker.com/get-started/docker_cheatsheet.pdf