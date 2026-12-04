CREATE TABLE IF NOT EXISTS study_lamp_notes (
  note_id TEXT PRIMARY KEY REFERENCES study_notes(id)
);

CREATE TABLE IF NOT EXISTS study_goal (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  body TEXT NOT NULL,
  target_date TEXT NOT NULL,
  write_id TEXT NOT NULL
);
