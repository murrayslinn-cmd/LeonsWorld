-- Run once: card games and battleships keep things one player must not see.
ALTER TABLE matches ADD COLUMN seed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE matches ADD COLUMN secret_a TEXT NOT NULL DEFAULT '';
ALTER TABLE matches ADD COLUMN secret_b TEXT NOT NULL DEFAULT '';
