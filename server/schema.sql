-- One row per account. `handle` is the name without capitals and underscores, so that no two look alike.
-- `pass` is a hash of what the game derives from the password. The password itself never leaves the player's device.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
-- One row per device that is logged in. `key` is a hash of the secret kept in that device's save.
CREATE TABLE IF NOT EXISTS keys (key TEXT PRIMARY KEY, player TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS devices ON keys (player);
-- Each player's best on each board. `day` is a daily show's date, or 'all' for ordinary shows.
CREATE TABLE IF NOT EXISTS scores (
  day TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, act INTEGER NOT NULL,
  char TEXT NOT NULL, billing INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ranking ON scores (day, score DESC, at);
