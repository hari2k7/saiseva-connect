-- Convenor details + name snapshots
-- Additive only: adds columns and fills empty ones. Nothing is dropped or overwritten.
-- Run this BEFORE deploying the code that uses these columns, and BEFORE
-- anyone edits a convenor's name (the backfill copies today's names).
-- Safe to run more than once.

BEGIN;

-- Convenor phone number (edited by the operator)
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;

-- Name of the person who saved the activity, frozen at save time,
-- so changing the convenor later does not rewrite history.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS submitted_by_name TEXT;
ALTER TABLE audit_log  ADD COLUMN IF NOT EXISTS changed_by_name  TEXT;

-- Backfill existing rows with the current names
UPDATE activities a
   SET submitted_by_name = u.name
  FROM users u
 WHERE a.submitted_by = u.id
   AND a.submitted_by_name IS NULL;

UPDATE audit_log al
   SET changed_by_name = u.name
  FROM users u
 WHERE al.changed_by = u.id
   AND al.changed_by_name IS NULL;

COMMIT;
