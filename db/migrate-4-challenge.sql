-- Run once on a database made before the Challenge. Adds the challenge tables and lets a clip belong to an entry.
ALTER TABLE media ADD COLUMN entry_id INTEGER;
CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  title_en TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS challenges_class ON challenges(class_id, id);
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenge_id INTEGER NOT NULL REFERENCES challenges(id),
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  title TEXT NOT NULL,
  media_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (challenge_id, player_id)
);
CREATE TABLE IF NOT EXISTS entry_stars (
  entry_id INTEGER NOT NULL REFERENCES entries(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  challenge_id INTEGER NOT NULL,
  PRIMARY KEY (entry_id, player_id)
);
