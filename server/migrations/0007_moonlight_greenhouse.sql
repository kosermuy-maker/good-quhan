CREATE TABLE IF NOT EXISTS greenhouse_plant (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  species TEXT NOT NULL CHECK (species IN ('daisy', 'hyacinth')),
  planted_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS greenhouse_care (
  day TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin')),
  watered_at INTEGER NOT NULL,
  PRIMARY KEY (day, role)
);
