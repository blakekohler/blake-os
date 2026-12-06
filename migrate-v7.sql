-- v7: journal, fasts, deacons quorum, achievements. Run once:
--   npx wrangler d1 execute blake-os-db --remote --file=migrate-v7.sql

-- Journal: what was written when a task was checked off. kind = prayer | scripture | ministering | prompt
-- data is JSON: prayer/ministering {items:[...], how?}, scripture {passages:[{ref, learn}]}, prompt {answers:[{q, a}]}
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  kind TEXT NOT NULL,
  task TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}',
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_journal ON journal (user, kind, date);

-- Fasts: started_at/ended_at are ISO timestamps; intents is a JSON array of what it was for
CREATE TABLE IF NOT EXISTS fasts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  intents TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT ''
);

-- Deacons quorum: roster (role = president | 1st counselor | 2nd counselor | secretary | member)
CREATE TABLE IF NOT EXISTS quorum_roster (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  active INTEGER NOT NULL DEFAULT 1
);
-- One record per date and kind: sunday (assignments + attendance), activity, presidency (agenda + action items)
CREATE TABLE IF NOT EXISTS quorum_events (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  kind TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT,
  PRIMARY KEY (user, date, kind)
);

-- Achievements: the day each one unlocked (so the celebration shows once)
CREATE TABLE IF NOT EXISTS achievements (
  user TEXT NOT NULL,
  id TEXT NOT NULL,
  unlocked_on TEXT NOT NULL,
  PRIMARY KEY (user, id)
);
