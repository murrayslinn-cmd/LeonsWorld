-- Mini golf holes made by children, two-player mini golf, and "play again" that starts the next game by itself.
ALTER TABLE matches ADD COLUMN setup TEXT NOT NULL DEFAULT '';        -- mini golf: which course the two players share, with a copy of each hole
ALTER TABLE matches ADD COLUMN next_id INTEGER NOT NULL DEFAULT 0;    -- the game that followed when both said "play again"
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
