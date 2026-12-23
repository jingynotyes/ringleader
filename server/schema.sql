-- One row per player who signed up. `id` is a hash of the secret key that stays in their save.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL);
-- Each player's best on each board. `day` is a daily show's date, or 'all' for ordinary shows.
CREATE TABLE IF NOT EXISTS scores (
  day TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, act INTEGER NOT NULL,
  char TEXT NOT NULL, billing INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ranking ON scores (day, score DESC, at);
