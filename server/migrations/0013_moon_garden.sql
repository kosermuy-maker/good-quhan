CREATE TABLE IF NOT EXISTS garden_seeds (
  id TEXT PRIMARY KEY,
  claim_day TEXT UNIQUE,
  species TEXT NOT NULL,
  variant INTEGER NOT NULL CHECK (variant IN (0,1)),
  goal INTEGER NOT NULL CHECK (goal BETWEEN 4 AND 14),
  planted INTEGER,
  care TEXT NOT NULL DEFAULT '[]',
  bloomed INTEGER,
  harvested INTEGER,
  reward_day TEXT,
  points INTEGER CHECK (points BETWEEN 0 AND 3),
  note TEXT,
  receipt TEXT UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS garden_one_pot ON garden_seeds((1))
  WHERE planted IS NOT NULL AND harvested IS NULL;
CREATE INDEX IF NOT EXISTS garden_rewards ON garden_seeds(reward_day);
