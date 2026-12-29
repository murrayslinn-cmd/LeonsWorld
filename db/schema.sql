-- Léon's World: players and scores. One row per player from day one, so anything can be attached to a player later.
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,          -- the door code a group shares, like MARMOTTE73
  name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  parent_hash TEXT NOT NULL DEFAULT '',   -- the class parent's password, scrambled. Empty until a parent chooses one
  parent_salt TEXT NOT NULL DEFAULT '',
  parent_fails INTEGER NOT NULL DEFAULT 0,
  parent_fail_at INTEGER NOT NULL DEFAULT 0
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
  kind TEXT NOT NULL,                       -- 'pic' or 'sound'
  mime TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS media_story ON media(story_id);
CREATE INDEX IF NOT EXISTS media_player ON media(player_id, story_id);
