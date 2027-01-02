-- Run once on a database made before the Joke Machine took votes and jokes from the crew.
-- The server also makes these two tables by itself the first time they are needed, so a database that missed this file still works.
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
