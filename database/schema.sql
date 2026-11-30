CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, 
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP 
);

CREATE TABLE stories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, 
    owner_id BIGINT NOT NULL, 
    start_node_id BIGINT NULL, 
    title VARCHAR(1000) NOT NULL, 
    description TEXT, 
    status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    visibility ENUM('public', 'private', 'unlisted') NOT NULL DEFAULT 'private',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP, 

   FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE story_nodes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, 
    story_id BIGINT NOT NULL, 
    author_id BIGINT NOT NULL, 
    title VARCHAR(1000) NOT NULL, 
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP on UPDATE CURRENT_TIMESTAMP, 
     
    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE story_node_docs (
    node_id BIGINT NOT NULL PRIMARY KEY,
    story_id BIGINT NOT NULL,
    state LONGBLOB NOT NULL,
    updated_at DATETIME(6) NOT NULL,

    FOREIGN KEY (node_id) REFERENCES story_nodes(id)
);

CREATE TABLE story_edges (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, 
    story_id BIGINT NOT NULL, 
    from_node_id BIGINT NOT NULL, 
    to_node_id BIGINT NOT NULL,
    label VARCHAR(250), 
    display_order INT NOT NULL DEFAULT 0,

    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (from_node_id) REFERENCES story_nodes(id),
    FOREIGN KEY (to_node_id) REFERENCES story_nodes(id)
);

CREATE TABLE collaborators (
    story_id BIGINT NOT NULL, 
    user_id BIGINT NOT NULL, 
    role ENUM('editor', 'commenter', 'viewer') NOT NULL, 
    PRIMARY KEY(story_id, user_id),

    FOREIGN KEY (story_id) REFERENCES stories(id), 
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE comments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    story_id BIGINT NOT NULL,
    node_id BIGINT NOT NULL,
    author_id BIGINT NOT NULL,
    body VARCHAR(2000) NOT NULL,
    from_offset INT NULL,
    to_offset INT NULL,
    quoted_text VARCHAR(2000) NULL,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (node_id) REFERENCES story_nodes(id),
    FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE tags (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

INSERT IGNORE INTO tags (name) VALUES
    ('fantasy'),
    ('mystery'),
    ('sci-fi'),
    ('horror'),
    ('romance');

CREATE TABLE story_tags (
    story_id BIGINT NOT NULL,
    tag_id BIGINT NOT NULL,
    PRIMARY KEY (story_id, tag_id),

    FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id)
);

CREATE TABLE bookmarks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    story_id BIGINT NOT NULL,
    node_id BIGINT NOT NULL,
    block_index INT NOT NULL,
    char_offset INT NOT NULL,
    CONSTRAINT uk_bookmarks_user_story UNIQUE (user_id, story_id),

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (story_id) REFERENCES stories(id),
    FOREIGN KEY (node_id) REFERENCES story_nodes(id)
);

CREATE INDEX idx_story_tags_tag ON story_tags(tag_id);

CREATE INDEX idx_collaborators_user ON collaborators(user_id);

CREATE INDEX idx_story_node_docs_story ON story_node_docs(story_id);

ALTER TABLE stories
    ADD CONSTRAINT fk_story_start_node
        FOREIGN KEY (start_node_id) REFERENCES story_nodes(id);