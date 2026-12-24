CREATE TABLE IF NOT EXISTS tablets (
  room INTEGER PRIMARY KEY,
  version TEXT NOT NULL,
  version_code INTEGER NOT NULL,
  state TEXT NOT NULL,
  page TEXT NOT NULL,
  recovered INTEGER NOT NULL,
  retries INTEGER NOT NULL,
  stops INTEGER NOT NULL,
  update_status TEXT NOT NULL,
  received_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS stops (
  room INTEGER NOT NULL,
  stopped_at INTEGER NOT NULL,
  detail TEXT NOT NULL,
  PRIMARY KEY (room, stopped_at)
);
