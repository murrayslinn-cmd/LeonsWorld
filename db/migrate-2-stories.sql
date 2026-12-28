-- Run once on a database made before the Library: adds the parent password to classes. The stories table comes from schema.sql.
ALTER TABLE classes ADD COLUMN parent_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE classes ADD COLUMN parent_salt TEXT NOT NULL DEFAULT '';
ALTER TABLE classes ADD COLUMN parent_fails INTEGER NOT NULL DEFAULT 0;
ALTER TABLE classes ADD COLUMN parent_fail_at INTEGER NOT NULL DEFAULT 0;
