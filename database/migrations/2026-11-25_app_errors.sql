-- Errors the app runs into (server errors and pages that crash in the browser), so the daily
-- health check (scripts/health-check.mjs) can email a summary. Additive only; safe to run more than once.
-- Run this BEFORE deploying the code that uses it.

BEGIN;

CREATE TABLE IF NOT EXISTS app_errors (
  id          BIGSERIAL PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  source      TEXT NOT NULL,          -- e.g. 'saveActivityAction', 'page:/operator/reports'
  message     TEXT NOT NULL,
  detail      TEXT,                   -- stack trace or extra context (shortened)
  user_id     INTEGER,                -- who was logged in, if known
  where_from  TEXT NOT NULL DEFAULT 'server'  -- 'server' or 'browser'
);

CREATE INDEX IF NOT EXISTS idx_app_errors_created ON app_errors(created_at);

COMMIT;
