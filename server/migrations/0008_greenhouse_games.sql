CREATE TABLE IF NOT EXISTS greenhouse_window (id INTEGER PRIMARY KEY CHECK (id=1), sheet INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO greenhouse_window (id) VALUES (1);
CREATE TABLE IF NOT EXISTS greenhouse_strokes (
  seq INTEGER PRIMARY KEY,
  sheet INTEGER NOT NULL,
  stroke_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin')),
  points TEXT NOT NULL,
  UNIQUE (sheet, stroke_id)
);
CREATE TABLE IF NOT EXISTS greenhouse_mosaic (
  id INTEGER PRIMARY KEY CHECK (id=1),
  round INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 0,
  cells TEXT NOT NULL DEFAULT '[0,1,0,1,0,1,0,1,0]'
);
INSERT OR IGNORE INTO greenhouse_mosaic (id) VALUES (1);
