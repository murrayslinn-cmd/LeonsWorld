-- Run once: a player can clear finished games out of their own list.
ALTER TABLE matches ADD COLUMN hide_a INTEGER NOT NULL DEFAULT 0;
ALTER TABLE matches ADD COLUMN hide_b INTEGER NOT NULL DEFAULT 0;
