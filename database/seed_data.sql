-- ============================================================
-- Seed data for SSSSO Coimbatore District Platform
-- Source: original project spec, Sections 4, 7, 8, 9
--
-- NOTE ON PASSWORDS: all hardcoded to 'changeme123' for Phase 1
-- dev/testing only. Never use this in anything resembling
-- production. Replace with real auth before real users touch it.
--
-- Youth Wing is intentionally NOT seeded — pending per spec Section 10.
-- ============================================================

-- ---------- District ----------
INSERT INTO districts (name) VALUES ('Coimbatore District');

-- ---------- Samithis (25, from Section 4) ----------
INSERT INTO samithis (district_id, name) VALUES
  ((SELECT id FROM districts LIMIT 1), 'Ganapathy'),
  ((SELECT id FROM districts LIMIT 1), 'Kovaipudur'),
  ((SELECT id FROM districts LIMIT 1), 'Kuniyamuthur'),
  ((SELECT id FROM districts LIMIT 1), 'Kuppanaicken Palayam'),
  ((SELECT id FROM districts LIMIT 1), 'Machampalayam'),
  ((SELECT id FROM districts LIMIT 1), 'Ondipudur'),
  ((SELECT id FROM districts LIMIT 1), 'Peelamedu'),
  ((SELECT id FROM districts LIMIT 1), 'Podanur'),
  ((SELECT id FROM districts LIMIT 1), 'Race Course'),
  ((SELECT id FROM districts LIMIT 1), 'Ravathur'),
  ((SELECT id FROM districts LIMIT 1), 'Ramanathapuram'),
  ((SELECT id FROM districts LIMIT 1), 'RS Puram'),
  ((SELECT id FROM districts LIMIT 1), 'Saibaba Colony'),
  ((SELECT id FROM districts LIMIT 1), 'Samichettipalayam'),
  ((SELECT id FROM districts LIMIT 1), 'Singanallur'),
  ((SELECT id FROM districts LIMIT 1), 'Sivananda Colony'),
  ((SELECT id FROM districts LIMIT 1), 'Sriram Nagar'),
  ((SELECT id FROM districts LIMIT 1), 'Vadavalli'),
  ((SELECT id FROM districts LIMIT 1), 'Sulur'),
  ((SELECT id FROM districts LIMIT 1), 'Pollachi'),
  ((SELECT id FROM districts LIMIT 1), 'Kottur Malayandi Pattinam'),
  ((SELECT id FROM districts LIMIT 1), 'Valparai'),
  ((SELECT id FROM districts LIMIT 1), 'Annapoorani Pettai, Mettupalayam'),
  ((SELECT id FROM districts LIMIT 1), 'Co Operative Colony, Mettupalayam'),
  ((SELECT id FROM districts LIMIT 1), 'Veerapandi Pirivu');

-- ---------- Convenor users (one per Samithi, hardcoded creds) ----------
-- username pattern: samithi slug + '_convenor'
INSERT INTO users (name, username, password, role, samithi_id) VALUES
  ('Durai Sairam', 'ganapathy_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Ganapathy')),
  ('Balasubramaniam Sairam', 'kovaipudur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Kovaipudur')),
  ('B. Ravishankar Sairam', 'kuniyamuthur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Kuniyamuthur')),
  ('Mahendran Sairam', 'kuppanaickenpalayam_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Kuppanaicken Palayam')),
  ('Palanisamy Sairam', 'machampalayam_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Machampalayam')),
  ('Sukumar Sairam', 'ondipudur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Ondipudur')),
  ('Gopalakrishnan Sairam', 'peelamedu_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Peelamedu')),
  ('Kasiviswanathan Sairam', 'podanur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Podanur')),
  ('Shankar Sairam', 'racecourse_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Race Course')),
  ('Palanisamy Sairam', 'ravathur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Ravathur')),
  ('Sundararajan Sairam', 'ramanathapuram_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Ramanathapuram')),
  ('Sai Karthick S M Sairam', 'rspuram_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='RS Puram')),
  ('Venkatramani Sairam', 'saibabacolony_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Saibaba Colony')),
  ('Raveendran Sairam', 'samichettipalayam_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Samichettipalayam')),
  ('R Raja Sairam', 'singanallur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Singanallur')),
  ('N. Siva Subramanyam Sairam', 'sivanandacolony_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Sivananda Colony')),
  ('Rajesh Sairam', 'sriramnagar_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Sriram Nagar')),
  ('Sivakumar Sairam', 'vadavalli_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Vadavalli')),
  ('Mahendran Sairam', 'sulur_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Sulur')),
  ('Sathyanarayanan Sairam', 'pollachi_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Pollachi')),
  ('Rajasekhar Sairam', 'kotturmalayandipattinam_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Kottur Malayandi Pattinam')),
  ('Shanmugavel Sairam', 'valparai_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Valparai')),
  ('Vasudevan Sairam', 'annapooranipettai_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Annapoorani Pettai, Mettupalayam')),
  ('G. Subash Sairam', 'coopcolony_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Co Operative Colony, Mettupalayam')),
  ('Sundaramoorthy Sairam', 'veerapandipirivu_convenor', 'changeme123', 'convenor', (SELECT id FROM samithis WHERE name='Veerapandi Pirivu'));

-- ---------- District Operator + Admin (hardcoded, no Samithi) ----------
INSERT INTO users (name, username, password, role, samithi_id) VALUES
  ('District Operator', 'operator', 'changeme123', 'operator', NULL),
  ('Platform Admin', 'admin', 'changeme123', 'admin', NULL);

-- ============================================================
-- Wings (Youth Wing intentionally omitted — pending)
-- ============================================================
INSERT INTO wings (name, sort_order) VALUES
  ('Spiritual', 1),
  ('Education', 2),
  ('Service', 3);

-- ============================================================
-- SPIRITUAL WING — Categories + Activity Types (Section 7)
-- ============================================================
INSERT INTO categories (wing_id, name, sort_order) VALUES
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Bhajans', 1),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Nagar Sankeerthan', 2),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Study Circles', 3),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Vedam Chanting', 4),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Sri Sathya Sai Pancharatna Kirtans', 5),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Samarpan Talks', 6),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Thiruvilakku Pooja', 7),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Chanting', 8),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Personal Sadhanas', 9),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Sanathana Sarathi', 10),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Visit to Gosala', 11),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Bhajan Workshop', 12),
  ((SELECT id FROM wings WHERE name='Spiritual'), 'Other', 13);

INSERT INTO activity_types (category_id, name, sort_order) VALUES
  -- Bhajans
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'Samithi Bhajan', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'House Bhajan', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'Temple Bhajan', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'School Bhajan', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'Bhajan Mandalies', 5),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajans' AND w.name='Spiritual'), 'Public Place Bhajan', 6),
  -- Nagar Sankeerthan
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Nagar Sankeerthan' AND w.name='Spiritual'), 'Samithis', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Nagar Sankeerthan' AND w.name='Spiritual'), 'Bhajan Mandalies', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Nagar Sankeerthan' AND w.name='Spiritual'), 'Temple', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Nagar Sankeerthan' AND w.name='Spiritual'), 'Devotees Home', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Nagar Sankeerthan' AND w.name='Spiritual'), 'Public place', 5),
  -- Study Circles
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Study Circles' AND w.name='Spiritual'), 'Offline Study Circle', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Study Circles' AND w.name='Spiritual'), 'Online Study Circle', 2),
  -- Vedam Chanting
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Vedam Chanting' AND w.name='Spiritual'), 'During Bhajan', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Vedam Chanting' AND w.name='Spiritual'), 'Special Programme', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Vedam Chanting' AND w.name='Spiritual'), 'Pradosham', 3),
  -- Sri Sathya Sai Pancharatna Kirtans
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Sri Sathya Sai Pancharatna Kirtans' AND w.name='Spiritual'), 'Race Course Mandir Event', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Sri Sathya Sai Pancharatna Kirtans' AND w.name='Spiritual'), 'Other Places', 2),
  -- Samarpan Talks
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Samarpan Talks' AND w.name='Spiritual'), 'Online Talk', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Samarpan Talks' AND w.name='Spiritual'), 'Offline Talk', 2),
  -- Thiruvilakku Pooja
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Thiruvilakku Pooja' AND w.name='Spiritual'), 'Aadi Friday', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Thiruvilakku Pooja' AND w.name='Spiritual'), 'Thai Friday', 2),
  -- Chanting
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Chanting' AND w.name='Spiritual'), 'Sri Sathya Sai Sahasranamam', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Chanting' AND w.name='Spiritual'), 'Vishnu Sahasranamam', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Chanting' AND w.name='Spiritual'), 'Lalitha Sahasranamam', 3),
  -- Personal Sadhanas
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Personal Sadhanas' AND w.name='Spiritual'), 'Omkaram', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Personal Sadhanas' AND w.name='Spiritual'), 'Suprabhatam', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Personal Sadhanas' AND w.name='Spiritual'), 'Jyothi Meditation', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Personal Sadhanas' AND w.name='Spiritual'), 'Likhita Japam', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Personal Sadhanas' AND w.name='Spiritual'), 'Ceiling on Desires', 5),
  -- Sanathana Sarathi
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Sanathana Sarathi' AND w.name='Spiritual'), 'Book Promotion', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Sanathana Sarathi' AND w.name='Spiritual'), 'Publication Sale', 2),
  -- Visit to Gosala (no specific type — mirror category name)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Visit to Gosala' AND w.name='Spiritual'), 'Visit to Gosala', 1),
  -- Bhajan Workshop (no specific type — mirror category name)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Bhajan Workshop' AND w.name='Spiritual'), 'Bhajan Workshop', 1),
  -- Other (placeholder for future Spiritual activities)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Other' AND w.name='Spiritual'), 'Other', 1);

-- ============================================================
-- EDUCATION WING — Categories + Activity Types (Section 8)
-- ============================================================
INSERT INTO categories (wing_id, name, sort_order) VALUES
  ((SELECT id FROM wings WHERE name='Education'), 'Balvikas Classes', 1),
  ((SELECT id FROM wings WHERE name='Education'), 'Balvikas Gurus Training', 2),
  ((SELECT id FROM wings WHERE name='Education'), 'Parenting Programmes', 3),
  ((SELECT id FROM wings WHERE name='Education'), 'Mother Easwaramma Day', 4),
  ((SELECT id FROM wings WHERE name='Education'), 'Disaster Management', 5),
  ((SELECT id FROM wings WHERE name='Education'), 'Prasanthi Service', 6),
  ((SELECT id FROM wings WHERE name='Education'), 'Grama Seva', 7),
  ((SELECT id FROM wings WHERE name='Education'), 'Spiritual Tour', 8);

INSERT INTO activity_types (category_id, name, sort_order) VALUES
  -- Balvikas Classes
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Classes' AND w.name='Education'), 'Samithi Group I Class', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Classes' AND w.name='Education'), 'Samithi Group II Class', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Classes' AND w.name='Education'), 'Samithi Group III Class', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Classes' AND w.name='Education'), 'Rural BV Class', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Classes' AND w.name='Education'), 'School BV Class', 5),
  -- Balvikas Gurus Training
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Gurus Training' AND w.name='Education'), 'Group I Training', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Gurus Training' AND w.name='Education'), 'Group II Training', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Balvikas Gurus Training' AND w.name='Education'), 'Group III Training', 3),
  -- Parenting Programmes (no type — mirror category)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Parenting Programmes' AND w.name='Education'), 'Parenting Programmes', 1),
  -- Mother Easwaramma Day (no type — mirror category)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Mother Easwaramma Day' AND w.name='Education'), 'Mother Easwaramma Day', 1),
  -- Disaster Management
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Disaster Management' AND w.name='Education'), 'Student Training Batch', 1),
  -- Prasanthi Service (Education)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prasanthi Service' AND w.name='Education'), 'Group III Service', 1),
  -- Grama Seva (Education)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Education'), 'Village Visit', 1),
  -- Spiritual Tour (no type — mirror category)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Spiritual Tour' AND w.name='Education'), 'Spiritual Tour', 1);

-- ============================================================
-- SERVICE WING — Categories + Activity Types (Section 9)
-- ============================================================
INSERT INTO categories (wing_id, name, sort_order) VALUES
  ((SELECT id FROM wings WHERE name='Service'), 'Prasanthi Service', 1),
  ((SELECT id FROM wings WHERE name='Service'), 'Narayana Seva', 2),
  ((SELECT id FROM wings WHERE name='Service'), 'General Camp', 3),
  ((SELECT id FROM wings WHERE name='Service'), 'Mobile Hospital Camp', 4),
  ((SELECT id FROM wings WHERE name='Service'), 'Eye Camp', 5),
  ((SELECT id FROM wings WHERE name='Service'), 'Dental Camp', 6),
  ((SELECT id FROM wings WHERE name='Service'), 'Veterinary Camp', 7),
  ((SELECT id FROM wings WHERE name='Service'), 'Blood Grouping Camp', 8),
  ((SELECT id FROM wings WHERE name='Service'), 'Blood Donation Camp', 9),
  ((SELECT id FROM wings WHERE name='Service'), 'Liquid Love Initiative', 10),
  ((SELECT id FROM wings WHERE name='Service'), 'Skill Development', 11),
  ((SELECT id FROM wings WHERE name='Service'), 'Grama Seva', 12),
  ((SELECT id FROM wings WHERE name='Service'), 'Visits', 13),
  ((SELECT id FROM wings WHERE name='Service'), 'Divyangjan Seva (Limbs)', 14),
  ((SELECT id FROM wings WHERE name='Service'), 'SSSRP Rehabilitation Programme', 15),
  ((SELECT id FROM wings WHERE name='Service'), 'Amrutha Kalasam Distribution', 16),
  ((SELECT id FROM wings WHERE name='Service'), 'Sri Sathya Sai Vidya Jyoti School', 17),
  ((SELECT id FROM wings WHERE name='Service'), 'Buttermilk Distribution', 18),
  ((SELECT id FROM wings WHERE name='Service'), 'Prema Tharu (Trees)', 19),
  ((SELECT id FROM wings WHERE name='Service'), 'Prasanthi Security Service', 20),
  ((SELECT id FROM wings WHERE name='Service'), 'Disaster Management Training', 21);

INSERT INTO activity_types (category_id, name, sort_order) VALUES
  -- Prasanthi Service (Service)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prasanthi Service' AND w.name='Service'), 'March Service', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prasanthi Service' AND w.name='Service'), 'May Service', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prasanthi Service' AND w.name='Service'), 'October and November Service', 3),
  -- Narayana Seva
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Narayana Seva' AND w.name='Service'), 'Daily (Family-based)', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Narayana Seva' AND w.name='Service'), 'Weekly', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Narayana Seva' AND w.name='Service'), 'Monthly', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Narayana Seva' AND w.name='Service'), 'Special', 4),
  -- Simple camps with no sub-type — mirror category name
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='General Camp' AND w.name='Service'), 'General Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Mobile Hospital Camp' AND w.name='Service'), 'Mobile Hospital Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Eye Camp' AND w.name='Service'), 'Eye Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Dental Camp' AND w.name='Service'), 'Dental Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Veterinary Camp' AND w.name='Service'), 'Veterinary Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Blood Grouping Camp' AND w.name='Service'), 'Blood Grouping Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Blood Donation Camp' AND w.name='Service'), 'Blood Donation Camp', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Liquid Love Initiative' AND w.name='Service'), 'Liquid Love Initiative', 1),
  -- Skill Development
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Skill Development' AND w.name='Service'), 'Tailoring', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Skill Development' AND w.name='Service'), 'Computer Training', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Skill Development' AND w.name='Service'), 'Electrical', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Skill Development' AND w.name='Service'), 'Plumbing', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Skill Development' AND w.name='Service'), 'Carpentry', 5),
  -- Grama Seva (Service)
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Medical Activity', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Bhajan Activity', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Pallakku Seva', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Cultural Programmes', 4),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Spiritual Talk', 5),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Grama Seva' AND w.name='Service'), 'Narayana Seva', 6),
  -- Visits
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Visits' AND w.name='Service'), 'Old-age Home Visit', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Visits' AND w.name='Service'), 'Hospital Visit', 2),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Visits' AND w.name='Service'), 'Leprosy Centre Visit', 3),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Visits' AND w.name='Service'), 'Orphanage Visit', 4),
  -- More simple ones — mirror category name
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Divyangjan Seva (Limbs)' AND w.name='Service'), 'Divyangjan Seva (Limbs)', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='SSSRP Rehabilitation Programme' AND w.name='Service'), 'SSSRP Rehabilitation Programme', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Amrutha Kalasam Distribution' AND w.name='Service'), 'Amrutha Kalasam Distribution', 1),
  -- Sri Sathya Sai Vidya Jyoti School
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Sri Sathya Sai Vidya Jyoti School' AND w.name='Service'), 'Maintenance and Support of School Infrastructure', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Buttermilk Distribution' AND w.name='Service'), 'Buttermilk Distribution', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prema Tharu (Trees)' AND w.name='Service'), 'Prema Tharu (Trees)', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Prasanthi Security Service' AND w.name='Service'), 'Prasanthi Security Service', 1),
  -- Disaster Management Training
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Disaster Management Training' AND w.name='Service'), 'Students', 1),
  ((SELECT c.id FROM categories c JOIN wings w ON c.wing_id=w.id WHERE c.name='Disaster Management Training' AND w.name='Service'), 'Workers', 2);

-- ============================================================
-- field_definitions intentionally left EMPTY for now.
-- Per the spec, every activity currently uses the same common
-- fields (which are first-class columns on `activities`).
-- Add rows here only when a specific activity needs an extra
-- field beyond the common set — no other change required.
-- ============================================================
