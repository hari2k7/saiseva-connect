-- Stops offline entries being saved twice.
-- Each activity saved offline gets a random ID on the phone (client_ref). If the phone sends it
-- again (lost "OK" on a weak connection, two tabs syncing at once), the server recognises it
-- and does not create a second copy. Additive only; safe to run more than once.
-- Run this BEFORE deploying the code that uses it.

BEGIN;

ALTER TABLE activities ADD COLUMN IF NOT EXISTS client_ref TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_client_ref
  ON activities (client_ref)
  WHERE client_ref IS NOT NULL;

COMMIT;
