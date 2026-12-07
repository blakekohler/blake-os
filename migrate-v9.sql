-- v9: yearly goals (definitions + log) and quotes. Goal rows and quotes are personal, so they are
-- loaded straight into D1, not committed here.
CREATE TABLE IF NOT EXISTS goals (
  user TEXT NOT NULL,
  id TEXT NOT NULL,
  year INTEGER NOT NULL,
  cat TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'count',
  target REAL,
  unit TEXT NOT NULL DEFAULT '',
  source TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, id)
);
CREATE TABLE IF NOT EXISTS goal_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  goal_id TEXT NOT NULL,
  date TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_goal_log ON goal_log (user, goal_id, date);
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  text TEXT NOT NULL
);
