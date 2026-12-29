-- Run once: lets a player clear a letter out of their own letterbox without deleting it for the class parent.
ALTER TABLE letters ADD COLUMN hide_sender INTEGER NOT NULL DEFAULT 0;
ALTER TABLE letters ADD COLUMN hide_owner INTEGER NOT NULL DEFAULT 0;
