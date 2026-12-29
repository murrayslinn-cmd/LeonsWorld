-- Run once on a database made before story pictures and recordings. The media table comes from schema.sql.
ALTER TABLE stories ADD COLUMN pages TEXT NOT NULL DEFAULT '';
