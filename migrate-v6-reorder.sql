-- v6: checklist reorder (Dec 6, 2026). Movement now comes first (out the door 5:40), then Sacred Morning.
-- Remaps past days so each checkmark stays on the same task. Run once, together with the config.js change:
--   npx wrangler d1 execute blake-os-db --remote --file=migrate-v6-reorder.sql
-- old index -> new: 0 Wake up->0, 1 Prayer->6, 2 Scriptures->7, 3 Journaling->8, 4 Plan day->9, 5 Duolingo->10,
--                   6 Drive->1, 7 Lift->3, 8 PT->4, 9 Swim->2, 10 Shake->5, 11 Make bed->11. 12+ unchanged.
UPDATE checklist SET task_index = task_index + 100 WHERE task_index BETWEEN 1 AND 10;
UPDATE checklist SET task_index = CASE task_index
  WHEN 101 THEN 6 WHEN 102 THEN 7 WHEN 103 THEN 8 WHEN 104 THEN 9 WHEN 105 THEN 10
  WHEN 106 THEN 1 WHEN 107 THEN 3 WHEN 108 THEN 4 WHEN 109 THEN 2 WHEN 110 THEN 5
END WHERE task_index BETWEEN 101 AND 110;
