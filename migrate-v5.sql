-- v5: work summaries. Run once:
--   npx wrangler d1 execute blake-os-db --remote --file=migrate-v5.sql

-- Work summary: one per day, written by the end-of-day routine (email + calendar) or by hand
CREATE TABLE IF NOT EXISTS work_log (
  user TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  updated_at TEXT,
  PRIMARY KEY (user, date)
);
