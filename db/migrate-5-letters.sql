-- Run once on a database made before the Letterbox.
ALTER TABLE classes ADD COLUMN owner_player_id INTEGER;
CREATE TABLE IF NOT EXISTS letters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  player_id INTEGER NOT NULL REFERENCES players(id),
  kind TEXT NOT NULL DEFAULT 'hello',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  opened INTEGER NOT NULL DEFAULT 0,
  reply TEXT NOT NULL DEFAULT '',
  reply_opened INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS letters_class ON letters(class_id, id);
