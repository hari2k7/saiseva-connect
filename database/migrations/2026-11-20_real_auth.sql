-- Real authentication: hashed passwords + remote logout
-- Additive only. The old plaintext `password` column is NOT touched here;
-- it is removed in a later, separate migration once the new login is confirmed working.
-- Take a backup before running. Safe to run more than once.

BEGIN;

-- bcrypt hash of the account password (set by scripts/set-passwords.mjs or the Logins screen)
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Bumped on every password reset. Login cookies carry the number they were issued with,
-- so a reset immediately logs out every phone still using the old password.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

COMMIT;
