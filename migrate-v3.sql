-- v3: study log. Run once against the live DB:
--   npx wrangler d1 execute blake-os-db --remote --file=migrate-v3.sql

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
