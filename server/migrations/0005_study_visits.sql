CREATE TABLE IF NOT EXISTS study_visits (
  id TEXT PRIMARY KEY,
  session_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0,
  waved_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS study_visits_expiry ON study_visits(expires_at);

CREATE TABLE IF NOT EXISTS study_visit_cup (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id TEXT NOT NULL UNIQUE,
  message TEXT NOT NULL,
  left_at INTEGER NOT NULL
);
