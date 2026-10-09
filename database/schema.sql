CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY, 
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP 
);

CREATE TABLE stories (
    id INT AUTO_INCREMENT PRIMARY KEY, 
    owner_id INT NOT NULL, 
    start_node_id INT NULL, 
    title VARCHAR(1000) NOT NULL, 
    description TEXT, 
    status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    visibility ENUM('public', 'private', 'unlisted') NOT NULL DEFAULT 'private',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP, 

   FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE story_nodes (
    id INT AUTO_INCREMENT PRIMARY KEY, 
    story_id INT NOT NULL, 
    author_id INT NOT NULL, 
    title VARCHAR(1000) NOT NULL, 
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP, 
     
    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE story_edges (
    id INT AUTO_INCREMENT PRIMARY KEY, 
    story_id INT NOT NULL, 
    from_node_id INT NOT NULL, 
    to_node_id INT NOT NULL,
    label VARCHAR(250), 
    display_order INT NOT NULL DEFAULT 0,

    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (from_node_id) REFERENCES story_nodes(id),
    FOREIGN KEY (to_node_id) REFERENCES story_nodes(id)
);

CREATE TABLE collaborators (
    story_id INT NOT NULL, 
    user_id INT NOT NULL, 
    role ENUM('editor', 'viewer') NOT NULL, 
    PRIMARY KEY(story_id, user_id),

    FOREIGN KEY (story_id) REFERENCES stories(id), 
    FOREIGN KEY (user_id) REFERENCES users(id)
);

ALTER TABLE stories
    ADD CONSTRAINT fk_story_start_node
        FOREIGN KEY (start_node_id) REFERENCES story_nodes(id);