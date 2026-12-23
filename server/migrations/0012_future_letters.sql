CREATE TABLE IF NOT EXISTS future_letters (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK(author IN ('owner','admin')),
  request_id TEXT NOT NULL,
  body TEXT,
  deliver_at INTEGER NOT NULL,
  lamp INTEGER NOT NULL DEFAULT 0,
  UNIQUE(author,request_id)
);
CREATE INDEX IF NOT EXISTS future_due ON future_letters(deliver_at) WHERE body IS NOT NULL;
