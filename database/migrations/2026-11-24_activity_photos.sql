-- Activity photos. The images themselves live in Cloudinary (private "authenticated" type);
-- this table only records which photo belongs to which activity.
-- Additive only; safe to run more than once. Run this BEFORE deploying the code that uses it.

BEGIN;

CREATE TABLE IF NOT EXISTS activity_photos (
  id                SERIAL PRIMARY KEY,
  activity_id       INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  public_id         TEXT NOT NULL UNIQUE,      -- Cloudinary ID, e.g. saiseva/s20/<ref>/abc123
  width             INTEGER,
  height            INTEGER,
  bytes             INTEGER,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  uploaded_by       INTEGER REFERENCES users(id),
  uploaded_by_name  TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_photos_activity ON activity_photos(activity_id);

COMMIT;
