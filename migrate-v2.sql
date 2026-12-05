-- v2: set logging, food tracking, AI usage cap. Run once against the live DB:
--   npx wrangler d1 execute blake-os-db --remote --file=migrate-v2.sql
-- New table names (food_log/food_favorites) so any pre-May meals/favorite_meals data is left untouched.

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

-- Exercise renames in the new program: carry existing PRs over
UPDATE prs SET exercise = 'DB Bench Press' WHERE exercise = 'DB Flat Bench Press';
UPDATE pr_history SET exercise = 'DB Bench Press' WHERE exercise = 'DB Flat Bench Press';
UPDATE prs SET exercise = 'Romanian Deadlift' WHERE exercise = 'KB Romanian Deadlift';
UPDATE pr_history SET exercise = 'Romanian Deadlift' WHERE exercise = 'KB Romanian Deadlift';
UPDATE prs SET exercise = 'Push-ups' WHERE exercise = 'Pushups';
UPDATE pr_history SET exercise = 'Push-ups' WHERE exercise = 'Pushups';
UPDATE prs SET exercise = 'Band Pull-Apart' WHERE exercise = 'Band Pull-Aparts';
UPDATE pr_history SET exercise = 'Band Pull-Apart' WHERE exercise = 'Band Pull-Aparts';
UPDATE prs SET exercise = 'Lateral Raise' WHERE exercise = 'Lateral Raises';
UPDATE pr_history SET exercise = 'Lateral Raise' WHERE exercise = 'Lateral Raises';
UPDATE prs SET exercise = 'Single-Leg Glute Bridge' WHERE exercise = 'Single Leg Bridge';
UPDATE pr_history SET exercise = 'Single-Leg Glute Bridge' WHERE exercise = 'Single Leg Bridge';
