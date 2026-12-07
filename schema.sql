-- Checklist: stores daily task completion state
CREATE TABLE IF NOT EXISTS checklist (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  task_index INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, date, task_index)
);

-- Weight log
CREATE TABLE IF NOT EXISTS weight_log (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (user, date)
);

-- PRs: current best per exercise
CREATE TABLE IF NOT EXISTS prs (
  user TEXT NOT NULL,
  exercise TEXT NOT NULL,
  weight REAL NOT NULL,
  reps INTEGER,
  date TEXT NOT NULL,
  PRIMARY KEY (user, exercise)
);

-- PR history: all PR attempts
CREATE TABLE IF NOT EXISTS pr_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  exercise TEXT NOT NULL,
  weight REAL NOT NULL,
  reps INTEGER,
  date TEXT NOT NULL
);

-- Daily notes
CREATE TABLE IF NOT EXISTS notes (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (user, date)
);

-- 365 tracker: checked days
CREATE TABLE IF NOT EXISTS tracker (
  user TEXT NOT NULL,
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  checked INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user, month, day)
);

-- Daily wins
CREATE TABLE IF NOT EXISTS wins (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  win_index INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, date, win_index)
);

-- Lift sessions: dates when user lifted (for streak tracking)
-- workout_day records which cycle day (push/pull/legs/...) was actually done
CREATE TABLE IF NOT EXISTS lift_sessions (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  workout_day TEXT,
  PRIMARY KEY (user, date)
);

-- Swim sessions
CREATE TABLE IF NOT EXISTS swim_sessions (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT,
  image_keys TEXT DEFAULT '[]',
  PRIMARY KEY (user, date)
);

-- Lift sets: every logged set (drives "last time", progression and charts)
CREATE TABLE IF NOT EXISTS lift_sets (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  workout_day TEXT,
  exercise TEXT NOT NULL,
  set_num INTEGER NOT NULL,
  weight REAL,
  reps INTEGER,
  seconds INTEGER,
  PRIMARY KEY (user, date, exercise, set_num)
);
CREATE INDEX IF NOT EXISTS idx_lift_sets_exercise ON lift_sets (user, exercise, date);

-- Meals: what was eaten (source = 'ai' | 'manual' | 'favorite')
CREATE TABLE IF NOT EXISTS food_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  calories INTEGER NOT NULL DEFAULT 0,
  protein INTEGER NOT NULL DEFAULT 0,
  carbs INTEGER NOT NULL DEFAULT 0,
  fat INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual'
);
CREATE INDEX IF NOT EXISTS idx_food_log_date ON food_log (user, date);

-- Favorite meals: one-tap re-logging
CREATE TABLE IF NOT EXISTS food_favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  name TEXT NOT NULL,
  calories INTEGER NOT NULL DEFAULT 0,
  protein INTEGER NOT NULL DEFAULT 0,
  carbs INTEGER NOT NULL DEFAULT 0,
  fat INTEGER NOT NULL DEFAULT 0
);

-- AI usage: daily call count so a leaked URL can't run up the Anthropic bill
CREATE TABLE IF NOT EXISTS ai_usage (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, date)
);

-- Study log: what was studied each day (subject = Harvard, Duolingo, ...)
CREATE TABLE IF NOT EXISTS study_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  subject TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_study_log_date ON study_log (user, date);

-- Back flare log (L5-S1): one entry per day. regions/triggers/did are JSON arrays; extra holds any other fields as JSON.
CREATE TABLE IF NOT EXISTS back_log (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  severity INTEGER NOT NULL,
  pattern TEXT,
  clearing TEXT,
  regions TEXT NOT NULL DEFAULT '[]',
  triggers TEXT NOT NULL DEFAULT '[]',
  did TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  extra TEXT NOT NULL DEFAULT '{}',
  saved_at TEXT,
  PRIMARY KEY (user, date)
);

-- Work summary: one per day, written by the end-of-day routine (email + calendar) or by hand
CREATE TABLE IF NOT EXISTS work_log (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  updated_at TEXT,
  PRIMARY KEY (user, date)
);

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

-- Sign-in with passkeys (Face ID / Touch ID). public_key is base64url COSE; sessions store a SHA-256 of the cookie token.
CREATE TABLE IF NOT EXISTS auth_credentials (
  id TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT NOT NULL DEFAULT '[]',
  device TEXT NOT NULL DEFAULT '',
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_challenges (
  challenge TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- Yearly goals. kind: count (sum of logged values) | done (milestone) | latest (last value logged) |
-- best (best value; lower_is_better when unit is a time like a mile). source: computed from other
-- tables instead of logged (see lib/goals.js). Rows are loaded per person, not committed.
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

-- Quotes shown one a day on the Now screen
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  text TEXT NOT NULL
);
