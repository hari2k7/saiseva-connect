DO $$
DECLARE
    eye_camp_id BIGINT;
    mobile_camp_id BIGINT;
BEGIN
    SELECT id INTO eye_camp_id FROM activity_types WHERE name = 'Eye Camp' LIMIT 1;
    SELECT id INTO mobile_camp_id FROM activity_types WHERE name = 'Mobile Hospital Camp' LIMIT 1;

    IF eye_camp_id IS NULL THEN
        RAISE EXCEPTION 'Activity type "Eye Camp" not found. Nothing was changed.';
    END IF;
    IF mobile_camp_id IS NULL THEN
        RAISE EXCEPTION 'Activity type "Mobile Hospital Camp" not found. Nothing was changed.';
    END IF;

    -- Clear existing rows for just these two types, so re-running is safe
    DELETE FROM field_definitions WHERE activity_type_id IN (eye_camp_id, mobile_camp_id);

    INSERT INTO field_definitions (scope, activity_type_id, field_key, label, field_type, is_required, sort_order)
    VALUES
      ('activity_type', eye_camp_id,    'beneficiaries_eye_surgery', 'No. of Beneficiaries Selected for Eye Surgery', 'number', false, 1),
      ('activity_type', mobile_camp_id, 'lab_tests_conducted',       'No. of Lab Tests Conducted',                    'number', false, 1),
      ('activity_type', mobile_camp_id, 'ecgs_taken',                'No. of ECGs Taken',                             'number', false, 2),
      ('activity_type', mobile_camp_id, 'xrays_taken',               'No. of X-Rays Taken',                           'number', false, 3),
      ('activity_type', mobile_camp_id, 'bp_tests_taken',            'No. of BP Tests Taken',                         'number', false, 4),
      ('activity_type', mobile_camp_id, 'sssmh_camp_number',         'SSSMH Camp Number',                             'text',   false, 6),
      ('activity_type', mobile_camp_id, 'eye_tests_conducted',       'No. of Eye Tests Conducted',                    'number', false, 5),
      ('activity_type', mobile_camp_id, 'doctor_names',              'Doctor Names',                                  'list',   false, 7);
END $$;

-- Verification: you should see exactly 8 rows (Eye Camp 1, Mobile Hospital Camp 7)
SELECT at.name AS activity_type, fd.field_key, fd.label, fd.sort_order
FROM field_definitions fd
JOIN activity_types at ON at.id = fd.activity_type_id
ORDER BY at.name, fd.sort_order;