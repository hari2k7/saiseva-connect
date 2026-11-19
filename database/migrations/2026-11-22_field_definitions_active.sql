-- Lets the admin remove a custom field without losing what past activities recorded in it.
-- A removed field that was already used is hidden from the activity form (is_active = false)
-- but its label stays available to reports. Additive only; safe to run more than once.
-- Run this BEFORE deploying the code that uses it.

BEGIN;

ALTER TABLE field_definitions ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

COMMIT;
