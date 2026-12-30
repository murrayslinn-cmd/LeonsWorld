-- Run once on a database made before Léon's Workbench. A challenge can now be one of the boxes on the shelf, named by its id in public/bench.js.
ALTER TABLE challenges ADD COLUMN box TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS challenges_box ON challenges(class_id, box);
UPDATE challenges SET box = 'speed' WHERE title_en = 'Fastest car: show your speed trap' AND box IS NULL;
