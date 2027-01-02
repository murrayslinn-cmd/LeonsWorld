-- Léon's World: players and scores. One row per player from day one, so anything can be attached to a player later.
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,          -- the door code a group shares, like MARMOTTE73
  name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  parent_hash TEXT NOT NULL DEFAULT '',   -- the class parent's password, scrambled. Empty until a parent chooses one
  parent_salt TEXT NOT NULL DEFAULT '',
  parent_fails INTEGER NOT NULL DEFAULT 0,
  parent_fail_at INTEGER NOT NULL DEFAULT 0,
  owner_player_id INTEGER                 -- the player whose mailbox gets the letters a parent passes on (Léon)
);
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  nickname TEXT NOT NULL,
  nick_key TEXT NOT NULL,             -- the nickname in small letters without accents, to stop look-alikes
  key_hash TEXT NOT NULL,             -- the player key, scrambled. The key itself is never stored
  key_fails INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,  -- 1 hides the player from scoreboards
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (class_id, nick_key)
);
CREATE TABLE IF NOT EXISTS devices (
  token_hash TEXT PRIMARY KEY,        -- one row per tablet, phone or computer a player uses
  player_id INTEGER NOT NULL REFERENCES players(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS scores (
  player_id INTEGER NOT NULL REFERENCES players(id),
  game TEXT NOT NULL,
  score REAL NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, game)
);
CREATE INDEX IF NOT EXISTS devices_player ON devices(player_id);
CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  lang TEXT NOT NULL DEFAULT 'en',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pages TEXT NOT NULL DEFAULT '',           -- the story page by page, as JSON: [{ text, pic, sound }]. pic and sound are ids in the media table
  status TEXT NOT NULL DEFAULT 'waiting',   -- 'waiting' until the class parent approves it, then 'ok'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS stories_class ON stories(class_id, status);
CREATE TABLE IF NOT EXISTS media (          -- pictures and voice recordings children add to their stories
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  story_id INTEGER,                         -- empty until the story is sent
  entry_id INTEGER,                         -- set when a clip is entered in a challenge
  kind TEXT NOT NULL,                       -- 'pic', 'sound' or 'clip'
  mime TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS media_story ON media(story_id);
CREATE INDEX IF NOT EXISTS media_player ON media(player_id, story_id);
CREATE TABLE IF NOT EXISTS challenges (     -- a box on Léon's Workbench that someone has sent something to, or one the class parent made. All can be open at once
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  title_en TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',      -- 'open' takes clips and stars; 'closed' shows the winners
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  box TEXT                                  -- the id of a box in public/bench.js. Empty for a box the class parent made
);
CREATE INDEX IF NOT EXISTS challenges_class ON challenges(class_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS challenges_box ON challenges(class_id, box);
CREATE TABLE IF NOT EXISTS entries (        -- one clip or photo per player per box
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenge_id INTEGER NOT NULL REFERENCES challenges(id),
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  title TEXT NOT NULL,
  media_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',   -- 'waiting' until the class parent has watched it, then 'ok'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (challenge_id, player_id)
);
CREATE TABLE IF NOT EXISTS entry_stars (    -- who gave a star to which clip
  entry_id INTEGER NOT NULL REFERENCES entries(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  challenge_id INTEGER NOT NULL,
  PRIMARY KEY (entry_id, player_id)
);
CREATE TABLE IF NOT EXISTS letters (        -- the Letterbox: a letter from a player to the people who run the class. Only the class parent sees it first
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  kind TEXT NOT NULL DEFAULT 'hello',       -- 'idea', 'question', 'problem' or 'hello'
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',       -- 'new' until the parent passes it to the mailbox owner ('passed')
  opened INTEGER NOT NULL DEFAULT 0,        -- 1 once the mailbox owner has opened the envelope
  reply TEXT NOT NULL DEFAULT '',           -- the answer, written on the class parent page
  reply_opened INTEGER NOT NULL DEFAULT 0,
  hide_sender INTEGER NOT NULL DEFAULT 0,   -- 1 once the writer has cleared it out of their letterbox. The class parent still has it
  hide_owner INTEGER NOT NULL DEFAULT 0,    -- 1 once the mailbox owner has cleared it out
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS letters_class ON letters(class_id, id);
CREATE TABLE IF NOT EXISTS matches (        -- a board game between two players of a class on their own devices. a invited b, and a plays first
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  game TEXT NOT NULL,                       -- 'chess' or 'four'
  a_id INTEGER NOT NULL REFERENCES players(id),
  b_id INTEGER NOT NULL REFERENCES players(id),
  status TEXT NOT NULL DEFAULT 'invited',   -- 'invited', 'playing', 'done' or 'declined'
  moves TEXT NOT NULL DEFAULT '[]',         -- every move in order, as JSON
  result TEXT NOT NULL DEFAULT '',          -- 'a', 'b' or 'draw' once it is done
  sticker_a INTEGER NOT NULL DEFAULT -1,    -- the last sticker each player sent (a number from a fixed list, never typed words), and how many they have sent
  sticker_a_n INTEGER NOT NULL DEFAULT 0,
  sticker_b INTEGER NOT NULL DEFAULT -1,
  sticker_b_n INTEGER NOT NULL DEFAULT 0,
  seed INTEGER NOT NULL DEFAULT 0,          -- shuffles the cards in a card game. Never sent to a player
  secret_a TEXT NOT NULL DEFAULT '',        -- where each player hid their ships. Only shown to the other player when the game is over
  secret_b TEXT NOT NULL DEFAULT '',
  hide_a INTEGER NOT NULL DEFAULT 0,        -- 1 once that player has cleared the finished game out of their list
  hide_b INTEGER NOT NULL DEFAULT 0,
  setup TEXT NOT NULL DEFAULT '',           -- mini golf: which course the two players share, with a copy of each hole
  next_id INTEGER NOT NULL DEFAULT 0,       -- the game that followed when both said "play again"
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS matches_a ON matches(a_id, status);
CREATE INDEX IF NOT EXISTS matches_b ON matches(b_id, status);
CREATE TABLE IF NOT EXISTS ghosts (         -- a player's best run of a race, saved so classmates can race against it. data is where the rider was every quarter second
  player_id INTEGER NOT NULL REFERENCES players(id),
  game TEXT NOT NULL,
  score REAL NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, game)
);
-- Notifications when the site is closed: "a classmate wants to play". One row per phone, tablet or computer that said yes.
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);   -- small things the server keeps for itself, like the key that signs notifications
CREATE TABLE IF NOT EXISTS push_subs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players(id),
  device TEXT NOT NULL DEFAULT '',          -- which device row it belongs to, so "leave" on that device switches it off
  endpoint TEXT NOT NULL UNIQUE,            -- the address the browser gave us to send to (Google, Apple, Mozilla or Microsoft)
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  fails INTEGER NOT NULL DEFAULT 0,
  last_status INTEGER NOT NULL DEFAULT 0,   -- what the push service answered last time (201 is good)
  last_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS push_player ON push_subs(player_id);
CREATE TABLE IF NOT EXISTS holes (          -- a mini golf hole a child built. Classmates can play it once the class parent has approved it
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  name TEXT NOT NULL,
  par INTEGER NOT NULL,                     -- how many shots its maker needed when they proved it can be finished
  data TEXT NOT NULL,                       -- the hole itself, as JSON, in the same shape as the holes in minigolf.html
  status TEXT NOT NULL DEFAULT 'waiting',   -- 'waiting' until the class parent approves it, then 'ok'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS holes_class ON holes(class_id, status);
CREATE TABLE IF NOT EXISTS jokes (          -- a joke a child sent in to the Joke Machine. The crew hears it once the crew parent has approved it
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  lang TEXT NOT NULL DEFAULT 'en',          -- the language it was written in: it is only told in that language
  q TEXT NOT NULL,                          -- the question
  a TEXT NOT NULL,                          -- the funny answer
  status TEXT NOT NULL DEFAULT 'waiting',   -- 'waiting' until the crew parent approves it, then 'ok'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS jokes_class ON jokes(class_id, status);
CREATE TABLE IF NOT EXISTS joke_votes (     -- HA HA (1) or GROAN (-1): one vote per player for each joke. joke is en12 or fr7 (a joke in public/jokes.js) or k5 (row 5 of jokes)
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  joke TEXT NOT NULL,
  vote INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, joke)
);
CREATE INDEX IF NOT EXISTS joke_votes_class ON joke_votes(class_id, joke);
