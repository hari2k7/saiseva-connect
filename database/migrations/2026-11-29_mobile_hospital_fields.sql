-- 2026-11-29: three more fields for "Mobile Hospital Camp" (asked for by the district), and the order
-- the district wants for all 7:
--   1 No. of Lab Tests Conducted   2 No. of ECGs Taken   3 No. of X-Rays Taken   4 No. of BP Tests Taken
--   5 No. of Eye Tests Conducted (number, new)   6 SSSMH Camp Number (short text, new)
--   7 Doctor Names (list of names, new: "+ Add name" in the form; stored one per line)
-- Additive and re-runnable: a field that already exists (same field_key) is not added again; the order is
-- (re)set every time.
-- Run on TEST first, then PRODUCTION (Supabase SQL Editor).

DO $$
DECLARE
    mobile_camp_id INTEGER;
BEGIN
    SELECT id INTO mobile_camp_id FROM activity_types WHERE name = 'Mobile Hospital Camp' LIMIT 1;
    IF mobile_camp_id IS NULL THEN
        RAISE EXCEPTION 'Activity type "Mobile Hospital Camp" not found. Nothing was changed.';
    END IF;

    INSERT INTO field_definitions (scope, activity_type_id, field_key, label, field_type, is_required, sort_order)
    SELECT 'activity_type', mobile_camp_id, v.field_key, v.label, v.field_type, false, v.sort_order
      FROM (VALUES
              ('eye_tests_conducted', 'No. of Eye Tests Conducted', 'number', 5),
              ('sssmh_camp_number',   'SSSMH Camp Number',          'text',   6),
              ('doctor_names',        'Doctor Names',               'list',   7)
           ) AS v(field_key, label, field_type, sort_order)
     WHERE NOT EXISTS (
             SELECT 1 FROM field_definitions f
              WHERE f.activity_type_id = mobile_camp_id AND f.field_key = v.field_key
           );

    -- The order of all 7 fields in the form, details page, PDF and Excel.
    UPDATE field_definitions f
       SET sort_order = o.sort_order
      FROM (VALUES ('lab_tests_conducted', 1), ('ecgs_taken', 2), ('xrays_taken', 3), ('bp_tests_taken', 4),
                   ('eye_tests_conducted', 5), ('sssmh_camp_number', 6), ('doctor_names', 7)) AS o(field_key, sort_order)
     WHERE f.activity_type_id = mobile_camp_id AND f.field_key = o.field_key;
END $$;

-- Check: Mobile Hospital Camp should now have 7 fields.
SELECT fd.sort_order, fd.label, fd.field_type, fd.field_key, fd.is_active
  FROM field_definitions fd
  JOIN activity_types t ON t.id = fd.activity_type_id
 WHERE t.name = 'Mobile Hospital Camp'
 ORDER BY fd.sort_order;
