-- Demo data for the PoC: 3 users, 3 stories with nodes, edges and collaborators.
-- Every demo user logs in with the password "demo1234".
-- Safe to re-run: it first removes anything owned by the demo users, then re-inserts it.
-- Run it with database/seed.sh, which also makes sure the node and edge tables exist.

-- ---------------------------------------------------------------- clean up old demo data
UPDATE stories SET start_node_id = NULL
    WHERE owner_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol'));
DELETE FROM story_edges WHERE story_id IN
    (SELECT id FROM stories WHERE owner_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol')));
DELETE FROM story_nodes WHERE story_id IN
    (SELECT id FROM stories WHERE owner_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol')));
DELETE FROM collaborators WHERE story_id IN
    (SELECT id FROM stories WHERE owner_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol')))
    OR user_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol'));
DELETE FROM stories WHERE owner_id IN (SELECT id FROM users WHERE username IN ('alice', 'bob', 'carol'));
DELETE FROM users WHERE username IN ('alice', 'bob', 'carol');

-- ---------------------------------------------------------------- users
-- password_hash is the BCrypt hash of "demo1234".
INSERT INTO users (username, email, password_hash, created_at, updated_at) VALUES
    ('alice', 'alice@example.com', '$2y$10$th/.YNZKmqCrcyGkXI75y.sqDCx.fRb.48SfKnWStXmvjrymWzNpS', NOW(), NOW()),
    ('bob',   'bob@example.com',   '$2y$10$th/.YNZKmqCrcyGkXI75y.sqDCx.fRb.48SfKnWStXmvjrymWzNpS', NOW(), NOW()),
    ('carol', 'carol@example.com', '$2y$10$th/.YNZKmqCrcyGkXI75y.sqDCx.fRb.48SfKnWStXmvjrymWzNpS', NOW(), NOW());

SET @alice = (SELECT id FROM users WHERE username = 'alice');
SET @bob   = (SELECT id FROM users WHERE username = 'bob');
SET @carol = (SELECT id FROM users WHERE username = 'carol');

-- ---------------------------------------------------------------- story 1: Alice, published
INSERT INTO stories (owner_id, title, description, status, visibility, created_at, updated_at)
VALUES (@alice, 'The Lighthouse Keeper',
        'A storm, a silent lighthouse and a keeper who is nowhere to be found.',
        'published', 'public', NOW(), NOW());
SET @s1 = LAST_INSERT_ID();

INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s1, @alice, 'Arrival', 'You reach the island as the storm rolls in. The lighthouse door hangs open and the lamp is dark.', NOW(), NOW());
SET @s1_arrival = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s1, @alice, 'Climb the tower', 'The spiral stairs creak under you. Halfway up, you hear footsteps above.', NOW(), NOW());
SET @s1_tower = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s1, @bob, 'Explore the cellar', 'Damp stone steps lead to a cellar full of crates, and one locked trunk.', NOW(), NOW());
SET @s1_cellar = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s1, @alice, 'The lamp room', 'The keeper is here, tending the lamp. "You are just in time," he says. "Help me light it."', NOW(), NOW());
SET @s1_lamp = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s1, @bob, 'The hidden journal', 'Inside the trunk is a journal. Its last entry warns of a ship that never reaches shore.', NOW(), NOW());
SET @s1_journal = LAST_INSERT_ID();

UPDATE stories SET start_node_id = @s1_arrival WHERE id = @s1;

INSERT INTO story_edges (story_id, from_node_id, to_node_id, label, display_order) VALUES
    (@s1, @s1_arrival, @s1_tower,   'Climb the stairs',   0),
    (@s1, @s1_arrival, @s1_cellar,  'Check the cellar',   1),
    (@s1, @s1_tower,   @s1_lamp,    'Keep climbing',      0),
    (@s1, @s1_cellar,  @s1_journal, 'Pick the lock',      0),
    (@s1, @s1_journal, @s1_tower,   'Take it upstairs',   0);

INSERT INTO collaborators (story_id, user_id, role) VALUES
    (@s1, @bob,   'editor'),
    (@s1, @carol, 'viewer');

-- ---------------------------------------------------------------- story 2: Bob, draft
INSERT INTO stories (owner_id, title, description, status, visibility, created_at, updated_at)
VALUES (@bob, 'Escape from Orbital Station 9',
        'The station is losing air and you have one escape pod to find.',
        'draft', 'private', NOW(), NOW());
SET @s2 = LAST_INSERT_ID();

INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s2, @bob, 'Alarm', 'Red lights flash. A calm voice announces a hull breach in the engine bay.', NOW(), NOW());
SET @s2_alarm = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s2, @bob, 'Engine bay', 'The door is jammed. Through the window you can see the breach.', NOW(), NOW());
SET @s2_engine = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s2, @alice, 'Escape pod', 'The pod bay is one deck down. Only one pod is left.', NOW(), NOW());
SET @s2_pod = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s2, @bob, 'Launch', 'The pod shudders free of the station and drifts toward the blue planet below.', NOW(), NOW());
SET @s2_launch = LAST_INSERT_ID();

UPDATE stories SET start_node_id = @s2_alarm WHERE id = @s2;

INSERT INTO story_edges (story_id, from_node_id, to_node_id, label, display_order) VALUES
    (@s2, @s2_alarm,  @s2_engine, 'Run to the engine bay', 0),
    (@s2, @s2_alarm,  @s2_pod,    'Head for the pods',     1),
    (@s2, @s2_engine, @s2_pod,    'Give up and run',       0),
    (@s2, @s2_pod,    @s2_launch, 'Launch the pod',        0);

INSERT INTO collaborators (story_id, user_id, role) VALUES
    (@s2, @alice, 'viewer');

-- ---------------------------------------------------------------- story 3: Carol, published, unlisted, no collaborators
INSERT INTO stories (owner_id, title, description, status, visibility, created_at, updated_at)
VALUES (@carol, 'The Dragon''s Bargain',
        'A dragon offers you one wish. Everything has a price.',
        'published', 'unlisted', NOW(), NOW());
SET @s3 = LAST_INSERT_ID();

INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s3, @carol, 'The cave', 'You find the dragon asleep on a hill of gold. One eye opens. "Speak," it says.', NOW(), NOW());
SET @s3_cave = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s3, @carol, 'Wish for gold', 'The gold is yours, and so is the dragon''s curse: you can never leave the cave.', NOW(), NOW());
SET @s3_gold = LAST_INSERT_ID();
INSERT INTO story_nodes (story_id, author_id, title, content, created_at, updated_at) VALUES
    (@s3, @carol, 'Wish for friendship', 'The dragon laughs, then offers you a seat by the fire. It has not had company in centuries.', NOW(), NOW());
SET @s3_friend = LAST_INSERT_ID();

UPDATE stories SET start_node_id = @s3_cave WHERE id = @s3;

INSERT INTO story_edges (story_id, from_node_id, to_node_id, label, display_order) VALUES
    (@s3, @s3_cave, @s3_gold,   'Ask for riches',    0),
    (@s3, @s3_cave, @s3_friend, 'Ask for a friend',  1);
