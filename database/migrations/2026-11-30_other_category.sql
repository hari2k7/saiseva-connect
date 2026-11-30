-- 2026-11-30: an "Other" category in every wing, for activities that are not in the list
-- (e.g. ladoo making for prasadam). Choosing it asks for a required "Category Name"
-- (field_key other_category_name), e.g. "Ladoo Making". It has one activity type, also "Other",
-- which the form picks automatically, and it is always listed last.
-- Additive and re-runnable: an existing "Other" category in a wing is reused, and only what is
-- missing is added. Run on TEST first, then PRODUCTION (Supabase SQL Editor).

DO $$
DECLARE
    w RECORD;
    cat_id INTEGER;
BEGIN
    FOR w IN SELECT id FROM wings WHERE is_active LOOP
        SELECT id INTO cat_id FROM categories WHERE wing_id = w.id AND lower(trim(name)) = 'other' ORDER BY id LIMIT 1;
        IF cat_id IS NULL THEN
            INSERT INTO categories (wing_id, name, sort_order) VALUES (w.id, 'Other', 1000) RETURNING id INTO cat_id;
        ELSE
            UPDATE categories SET is_active = TRUE, sort_order = GREATEST(sort_order, 1000) WHERE id = cat_id;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM activity_types WHERE category_id = cat_id) THEN
            INSERT INTO activity_types (category_id, name, sort_order) VALUES (cat_id, 'Other', 1);
        END IF;

        IF NOT EXISTS (SELECT 1 FROM field_definitions WHERE category_id = cat_id AND field_key = 'other_category_name') THEN
            INSERT INTO field_definitions (scope, category_id, field_key, label, field_type, is_required, sort_order)
            VALUES ('category', cat_id, 'other_category_name', 'Category Name', 'text', TRUE, 0);
        END IF;
    END LOOP;
END $$;

-- Check: one "Other" category per wing, each with its type and the required Category Name field.
SELECT w.name AS wing, c.name AS category, c.is_active,
       (SELECT string_agg(t.name, ', ') FROM activity_types t WHERE t.category_id = c.id) AS types,
       (SELECT string_agg(f.label || CASE WHEN f.is_required THEN ' (required)' ELSE '' END, ', ')
          FROM field_definitions f WHERE f.category_id = c.id) AS fields
  FROM categories c JOIN wings w ON w.id = c.wing_id
 WHERE lower(trim(c.name)) = 'other'
 ORDER BY w.name;
