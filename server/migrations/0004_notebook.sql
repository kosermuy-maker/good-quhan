CREATE TABLE IF NOT EXISTS study_note_details (
  note_id TEXT PRIMARY KEY REFERENCES study_notes(id),
  author TEXT NOT NULL CHECK (author IN ('owner', 'admin')),
  reply_to TEXT REFERENCES study_notes(id)
);

CREATE TABLE IF NOT EXISTS study_admin_notes_read (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  sequence INTEGER NOT NULL,
  write_id TEXT NOT NULL
);
