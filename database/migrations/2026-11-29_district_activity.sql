-- 2026-11-29: "District Activity" for activities done in common for the whole district.
-- It is a special entry in samithis (is_district = TRUE), so every report, filter, PDF and Excel export
-- works for it unchanged. Only the operator can add activities for it (Add Activity, first in the
-- Samithi dropdown). It has no convenor login and is left out of Settings > Convenors and the
-- dashboard's Samithi count.
-- Additive and re-runnable. Run on TEST first, then PRODUCTION (Supabase SQL Editor).

ALTER TABLE samithis ADD COLUMN IF NOT EXISTS is_district BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO samithis (district_id, name, is_district)
SELECT d.id, 'District Activity', TRUE
  FROM districts d
 WHERE NOT EXISTS (SELECT 1 FROM samithis WHERE is_district)
 ORDER BY d.id
 LIMIT 1;

-- Check: one row named "District Activity" with is_district = true.
SELECT id, name, is_district, is_active FROM samithis WHERE is_district;
