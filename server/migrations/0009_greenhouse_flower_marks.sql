CREATE TABLE IF NOT EXISTS greenhouse_flower_marks (
  role TEXT PRIMARY KEY NOT NULL CHECK (role IN ('owner', 'admin')),
  mark TEXT NOT NULL CHECK (mark IN ('moon', 'star', 'rain'))
);
