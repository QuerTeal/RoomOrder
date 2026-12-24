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
  received_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS stops (
  device TEXT NOT NULL,
  stopped_at INTEGER NOT NULL,
  room INTEGER NOT NULL,
  detail TEXT NOT NULL,
  PRIMARY KEY (device, stopped_at)
) WITHOUT ROWID;
