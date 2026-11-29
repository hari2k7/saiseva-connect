-- 2026-11-30: activities get an End Time. The existing activity_time column is the Start Time
-- (its name stays; only the form label changed), so no saved data changes.
-- Additive and re-runnable. Run on TEST first, then PRODUCTION (Supabase SQL Editor),
-- BEFORE deploying the code that saves end_time.

ALTER TABLE activities ADD COLUMN IF NOT EXISTS end_time TIME;

-- Check: two rows, both "time without time zone".
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'activities' AND column_name IN ('activity_time', 'end_time')
 ORDER BY column_name;
