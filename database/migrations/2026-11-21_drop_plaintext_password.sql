-- Remove the old plaintext password column.
-- DESTRUCTIVE: the old values (all "changeme123") are deleted permanently.
-- Run ONLY after the new login is live and confirmed working, and after a fresh backup.
-- The app has not read this column since the real-login change (it uses password_hash).

BEGIN;

-- Refuse to run if any active account has no hashed password yet:
-- dropping the column would then leave that account with no way to log in.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM users WHERE is_active AND password_hash IS NULL) THEN
    RAISE EXCEPTION 'Some active accounts have no password_hash. Run scripts/set-passwords.mjs first.';
  END IF;
END $$;

ALTER TABLE users DROP COLUMN IF EXISTS password;

COMMIT;
