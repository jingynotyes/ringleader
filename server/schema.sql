-- One row per account. `handle` is the name without capitals and underscores, so that no two look alike.
-- `pass` is a hash of what the game derives from the password. The password itself never leaves the player's device.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
-- One row per device that is logged in. `key` is a hash of the secret kept in that device's save.
CREATE TABLE IF NOT EXISTS keys (key TEXT PRIMARY KEY, player TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS devices ON keys (player);
-- Names taken off the board, as handles. Their accounts are hidden, cannot post or rename, and nobody can take the name again.
CREATE TABLE IF NOT EXISTS banned (handle TEXT PRIMARY KEY) WITHOUT ROWID;
-- Names players reported, and how often. Who reported them is not kept.
CREATE TABLE IF NOT EXISTS reports (handle TEXT PRIMARY KEY, name TEXT NOT NULL, times INTEGER NOT NULL, last INTEGER NOT NULL) WITHOUT ROWID;
-- Each player's best on each board. `day` is a daily show's date, or 'all' for ordinary shows.
CREATE TABLE IF NOT EXISTS scores (
  day TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, act INTEGER NOT NULL,
  char TEXT NOT NULL, billing INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ranking ON scores (day, score DESC, at);
