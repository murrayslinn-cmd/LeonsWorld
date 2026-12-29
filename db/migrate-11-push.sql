-- Notifications when the site is closed: "a classmate wants to play". One row per phone, tablet or computer that said yes.
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);   -- small things the server keeps for itself, like the key that signs notifications
CREATE TABLE IF NOT EXISTS push_subs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players(id),
  device TEXT NOT NULL DEFAULT '',          -- which device row it belongs to, so "leave" on that device switches it off
  endpoint TEXT NOT NULL UNIQUE,            -- the address the browser gave us to send to (Google, Apple, Mozilla or Microsoft)
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  fails INTEGER NOT NULL DEFAULT 0,
  last_status INTEGER NOT NULL DEFAULT 0,   -- what the push service answered last time (201 is good)
  last_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS push_player ON push_subs(player_id);
