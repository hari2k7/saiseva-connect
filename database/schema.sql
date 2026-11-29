-- ============================================================
-- SSSSO Coimbatore District — Activity Management Platform
-- Database Schema (PostgreSQL / Supabase)
--
-- Design principle: the activity taxonomy (Wings, Categories,
-- Activity Types, Fields) is DATA, not code. Adding a new
-- activity or a whole new Wing (e.g. Youth Wing later) means
-- inserting rows here, never changing the schema or app code.
--
-- Deferred for now (tables intentionally NOT included yet):
--   attachments, notifications, review_comments, approval states
-- ============================================================

-- ---------- Organizational structure ----------

CREATE TABLE districts (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL
);

CREATE TABLE samithis (
  id            SERIAL PRIMARY KEY,
  district_id   INTEGER NOT NULL REFERENCES districts(id),
  name          TEXT NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  is_district   BOOLEAN NOT NULL DEFAULT FALSE, -- the one "District Activity" entry (operator only, no login)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Users (Phase 1: hardcoded creds, real auth later) ----------

CREATE TYPE user_role AS ENUM ('convenor', 'operator', 'admin');

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  username      TEXT NOT NULL UNIQUE,   -- internal key; matches credentials.csv rows for scripts/set-passwords.mjs
  role         user_role NOT NULL,
  samithi_id    INTEGER REFERENCES samithis(id), -- set for convenors, NULL for operator/admin
  phone         TEXT,                   -- convenor contact, edited by the operator
  password_hash TEXT,                   -- bcrypt hash, set by scripts/set-passwords.mjs or Settings → Logins
  token_version INTEGER NOT NULL DEFAULT 0, -- bumped on reset to log out old sessions
  last_login_at TIMESTAMPTZ,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Taxonomy: Wing -> Category -> Activity Type -> Fields ----------

CREATE TABLE wings (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,          -- Spiritual, Education, Service, Youth (later)
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE categories (
  id            SERIAL PRIMARY KEY,
  wing_id       INTEGER NOT NULL REFERENCES wings(id),
  name          TEXT NOT NULL,          -- Bhajans, Balvikas Classes, Narayana Seva, etc.
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE activity_types (
  id            SERIAL PRIMARY KEY,
  category_id   INTEGER NOT NULL REFERENCES categories(id),
  name          TEXT NOT NULL,          -- Samithi Bhajan, House Bhajan, Computer Training, etc.
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);
-- Note: categories that have "no specific activity type" (e.g. Visit to Gosala,
-- Parenting Programmes) get ONE activity_type row that mirrors the category name,
-- so the form flow (Wing -> Category -> Activity Type -> Fields) stays uniform.

-- Field definitions: lets us support "common fields" (defined once, inherited by
-- everything) plus activity-specific extra fields, all without touching the schema.
CREATE TABLE field_definitions (
  id                SERIAL PRIMARY KEY,
  scope             TEXT NOT NULL CHECK (scope IN ('global', 'category', 'activity_type')),
  category_id       INTEGER REFERENCES categories(id),       -- set when scope = 'category'
  activity_type_id  INTEGER REFERENCES activity_types(id),   -- set when scope = 'activity_type'
  field_key         TEXT NOT NULL,      -- e.g. 'male_participants', 'venue_type'
  label             TEXT NOT NULL,      -- e.g. 'Male Participants / Beneficiaries'
  field_type        TEXT NOT NULL,      -- 'number' | 'text' | 'textarea' | 'list' (names, one per line) | 'date' | 'time' | 'select' | 'url'
  is_required       BOOLEAN NOT NULL DEFAULT FALSE,
  options           JSONB,              -- for 'select' fields, e.g. ["Option A", "Option B"]
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE -- false = hidden from the form, label kept for reports
);

-- ---------- Activity submissions ----------

CREATE TYPE activity_status AS ENUM ('draft', 'submitted');
-- Kept as an enum (not a boolean) on purpose: approval states like
-- 'under_review' / 'approved' / 'needs_correction' can be added later
-- with a single ALTER TYPE ... ADD VALUE, no data migration needed.

CREATE TABLE activities (
  id                    SERIAL PRIMARY KEY,
  samithi_id            INTEGER NOT NULL REFERENCES samithis(id),
  wing_id               INTEGER NOT NULL REFERENCES wings(id),
  category_id           INTEGER NOT NULL REFERENCES categories(id),
  activity_type_id      INTEGER NOT NULL REFERENCES activity_types(id),
  submitted_by          INTEGER NOT NULL REFERENCES users(id),
  submitted_by_name     TEXT,           -- convenor's name frozen at save time
  status               activity_status NOT NULL DEFAULT 'draft',

  activity_date         DATE,
  activity_time         TIME,               -- start time (form label "Start Time")
  end_time              TIME,               -- optional, after the start time (migration 2026-11-30)
  location_name         TEXT,
  location_map_link     TEXT,

  male_participants     INTEGER DEFAULT 0,
  female_participants   INTEGER DEFAULT 0,
  children_participants INTEGER DEFAULT 0,
  male_sevadals         INTEGER DEFAULT 0,
  female_sevadals       INTEGER DEFAULT 0,

  remarks               TEXT,
  custom_fields         JSONB NOT NULL DEFAULT '{}'::jsonb, -- activity-specific extra data

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at          TIMESTAMPTZ,
  client_ref            TEXT            -- random ID from the phone for offline entries; prevents duplicates
);

CREATE UNIQUE INDEX idx_activities_client_ref ON activities (client_ref) WHERE client_ref IS NOT NULL;

CREATE INDEX idx_activities_samithi ON activities(samithi_id);
CREATE INDEX idx_activities_date ON activities(activity_date);
CREATE INDEX idx_activities_wing_cat_type ON activities(wing_id, category_id, activity_type_id);
CREATE INDEX idx_activities_status ON activities(status);

-- ---------- Audit log (append-only) ----------

CREATE TABLE audit_log (
  id            SERIAL PRIMARY KEY,
  entity_type   TEXT NOT NULL,      -- 'activity', 'user', 'taxonomy', etc.
  entity_id     INTEGER NOT NULL,
  action        TEXT NOT NULL,      -- 'created', 'updated', 'submitted', 'deleted'
  changed_by    INTEGER REFERENCES users(id),
  changed_by_name TEXT,             -- name frozen at the time of the change
  field_name   TEXT,
  old_value     TEXT,
  new_value     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Saved reports ----------

CREATE TABLE saved_reports (
  id            SERIAL PRIMARY KEY,
  created_by    INTEGER NOT NULL REFERENCES users(id),
  name          TEXT NOT NULL,          -- e.g. "Monthly Service Report"
  filter_config JSONB NOT NULL,         -- serialized report criteria (dates, samithis, wings, etc.)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- Deferred for later (do not create yet — kept here as reference
-- for when the org asks for these features):
--
-- CREATE TABLE attachments (
--   id INTEGER PRIMARY KEY, activity_id INTEGER REFERENCES activities(id),
--   file_url TEXT, file_type TEXT, uploaded_by INTEGER, uploaded_at TIMESTAMPTZ
-- );
--
-- CREATE TABLE notifications (
--   id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id),
--   type TEXT, message TEXT, is_read BOOLEAN, created_at TIMESTAMPTZ
-- );
--
-- CREATE TABLE review_comments (
--   id INTEGER PRIMARY KEY, activity_id INTEGER REFERENCES activities(id),
--   commented_by INTEGER, comment TEXT, created_at TIMESTAMPTZ
-- );
-- ============================================================

-- ---------- Activity photos (images stored in Cloudinary, private) ----------

CREATE TABLE activity_photos (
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

CREATE INDEX idx_activity_photos_activity ON activity_photos(activity_id);

-- ---------- App errors (read by the daily health check) ----------

CREATE TABLE app_errors (
  id          BIGSERIAL PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  source      TEXT NOT NULL,
  message     TEXT NOT NULL,
  detail      TEXT,
  user_id     INTEGER,
  where_from  TEXT NOT NULL DEFAULT 'server'
);

CREATE INDEX idx_app_errors_created ON app_errors(created_at);
