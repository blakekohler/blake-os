-- Unexpand to single-user: remove all non-Blake data and the family task tables.
-- The `user` column stays (it's part of every primary key); all rows are user='blake'.
DELETE FROM checklist WHERE user <> 'blake';
DELETE FROM weight_log WHERE user <> 'blake';
DELETE FROM prs WHERE user <> 'blake';
DELETE FROM pr_history WHERE user <> 'blake';
DELETE FROM notes WHERE user <> 'blake';
DELETE FROM tracker WHERE user <> 'blake';
DELETE FROM wins WHERE user <> 'blake';
DELETE FROM lift_sessions WHERE user <> 'blake';
DELETE FROM swim_sessions WHERE user <> 'blake';
DROP TABLE IF EXISTS family_tasks;
DROP TABLE IF EXISTS family_completions;
