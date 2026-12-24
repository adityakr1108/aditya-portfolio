CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  topic TEXT NOT NULL,
  member TEXT NOT NULL,
  test INTEGER NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  deadline INTEGER NOT NULL,
  source TEXT NOT NULL,
  body TEXT NOT NULL,
  visual TEXT,
  visual_mode TEXT NOT NULL DEFAULT 'auto',
  version INTEGER NOT NULL DEFAULT 1,
  generations INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','approved','rejected','claimed','published'))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_live_review ON reviews(day) WHERE test=0;
