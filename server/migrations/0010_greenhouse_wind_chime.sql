CREATE TABLE IF NOT EXISTS greenhouse_wind_chime (
  room INTEGER PRIMARY KEY CHECK (room = 1),
  chime_id TEXT NOT NULL,
  rung_at INTEGER NOT NULL,
  heard_at INTEGER
);
