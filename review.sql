CREATE TABLE IF NOT EXISTS owner_schedules (
  member TEXT PRIMARY KEY, plan TEXT NOT NULL, revision TEXT NOT NULL
);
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

-- Keep topic identifiers after temporary review rows expire. No draft text or review links.
CREATE TABLE IF NOT EXISTS used_topics (
  member TEXT NOT NULL, day TEXT NOT NULL, topic TEXT NOT NULL,
  title TEXT NOT NULL COLLATE NOCASE, url TEXT NOT NULL COLLATE NOCASE,
  UNIQUE(member, title), UNIQUE(member, url)
);
INSERT OR IGNORE INTO used_topics(member, day, topic, title, url)
 SELECT member,day,topic,trim(json_extract(source,'$.title')),json_extract(source,'$.url')
 FROM reviews WHERE json_extract(source,'$.url') LIKE 'https://%' ORDER BY day;

CREATE TRIGGER IF NOT EXISTS prevent_repeated_source BEFORE INSERT ON reviews
WHEN json_extract(NEW.source,'$.url') LIKE 'https://%' AND EXISTS (
 SELECT 1 FROM used_topics WHERE member=NEW.member
 AND (title=trim(json_extract(NEW.source,'$.title')) OR url=json_extract(NEW.source,'$.url'))
)
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER IF NOT EXISTS remember_source AFTER INSERT ON reviews
WHEN json_extract(NEW.source,'$.url') LIKE 'https://%'
BEGIN
  INSERT INTO used_topics(member,day,topic,title,url)
  VALUES(NEW.member,NEW.day,NEW.topic,trim(json_extract(NEW.source,'$.title')),json_extract(NEW.source,'$.url'));
END;
