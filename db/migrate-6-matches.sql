-- Run once on a database made before two players on different devices.
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  game TEXT NOT NULL,
  a_id INTEGER NOT NULL REFERENCES players(id),
  b_id INTEGER NOT NULL REFERENCES players(id),
  status TEXT NOT NULL DEFAULT 'invited',
  moves TEXT NOT NULL DEFAULT '[]',
  result TEXT NOT NULL DEFAULT '',
  sticker_a INTEGER NOT NULL DEFAULT -1,
  sticker_a_n INTEGER NOT NULL DEFAULT 0,
  sticker_b INTEGER NOT NULL DEFAULT -1,
  sticker_b_n INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS matches_a ON matches(a_id, status);
CREATE INDEX IF NOT EXISTS matches_b ON matches(b_id, status);
