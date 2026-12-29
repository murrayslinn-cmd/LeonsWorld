-- Run once: a saved run of a race, so classmates can race against it as a "ghost".
CREATE TABLE IF NOT EXISTS ghosts (
  player_id INTEGER NOT NULL REFERENCES players(id),
  game TEXT NOT NULL,
  score REAL NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, game)
);
