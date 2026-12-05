CREATE TABLE IF NOT EXISTS study_visit_effects (
  kind TEXT PRIMARY KEY CHECK(kind IN ('arrival', 'emoji')),
  visit_id TEXT NOT NULL,
  emoji TEXT,
  sent_at INTEGER NOT NULL
);
