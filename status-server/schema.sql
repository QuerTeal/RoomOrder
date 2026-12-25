CREATE TABLE IF NOT EXISTS tablets (
  device TEXT PRIMARY KEY,
  approved INTEGER NOT NULL DEFAULT 0, -- 0 waiting, 1 store tablet, 2 test tablet
  room INTEGER NOT NULL,
  version TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  state TEXT NOT NULL,
  page TEXT NOT NULL,
  recovered INTEGER NOT NULL,
  retries INTEGER NOT NULL,
  stops INTEGER NOT NULL,
  idle_seconds INTEGER NOT NULL,
  battery INTEGER NOT NULL,
  plugged INTEGER NOT NULL,
  update_status TEXT NOT NULL,
  update_code INTEGER NOT NULL DEFAULT 0, -- version asked for on the board, 0 none
  update_name TEXT NOT NULL DEFAULT '', -- set only when a test tablet was asked for a release that need not be the latest
  update_at INTEGER NOT NULL DEFAULT 0, -- when it was asked; the request ends a day later
  received_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS stops (
  device TEXT NOT NULL,
  stopped_at INTEGER NOT NULL,
  room INTEGER NOT NULL,
  detail TEXT NOT NULL,
  PRIMARY KEY (device, stopped_at)
) WITHOUT ROWID;
-- One row: the published version as last read from GitHub, 0 before the first successful check.
CREATE TABLE IF NOT EXISTS latest_release (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version_code INTEGER NOT NULL,
  version_name TEXT NOT NULL,
  checked_at INTEGER NOT NULL
);
