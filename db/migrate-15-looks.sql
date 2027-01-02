-- Each player's character: nine letters or digits, one for each part (skin, hair, hair colour, hat, hat colour, top, trousers, face, ears). See public/me.js.
-- 'leon' is Léon's own figure, set by hand. The server makes this table itself the first time it is needed, so this file is only a record.
CREATE TABLE IF NOT EXISTS looks (
  player_id INTEGER PRIMARY KEY REFERENCES players(id),
  look TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
