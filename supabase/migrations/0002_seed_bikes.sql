-- =============================================================================
-- Spokehouse: seed the five refurbished bikes from docs/plan.md section 2.5
-- (same ids as src/app/data/bikes.ts). Re-runnable: existing rows are left
-- alone so staff edits (e.g. status 'sold') are never overwritten.
-- =============================================================================

insert into public.bikes (
  id, name, type, year, frame_size, wheel_size, gears, brakes, weight_kg,
  condition, price_pounds, status, description, illustration_style, sort_order
) values
  ('foundry',  'The Foundry',     'Town bike',       2017, 'M (54 cm)', '700c', '7-speed hub',                'Roller brakes',  15.8,
   'very-good',  395, 'available', 'A classic everyday bike with lights, rack and new tyres.',        'town',   10),
  ('ridgeway', 'The Ridgeway',    'Gravel bike',     2021, 'L (56 cm)', '700c', '2×10',                       'Hydraulic disc', 10.4,
   'very-good',  850, 'available', 'New chain and cassette, set up tubeless.',                       'gravel', 20),
  ('millrace', 'The Millrace',    'Steel road bike', 1989, 'L (58 cm)', '700c', '2×7',                        'Rim brakes',     10.9,
   'used',       495, 'available', 'Lugged steel frame, fresh bearings, original paint with patina.', 'road',   30),
  ('canal',    'The Towpath',     'Electric hybrid', 2020, 'M (52 cm)', '700c', '10-speed, 500 Wh mid-drive', 'Hydraulic disc', 24.5,
   'good',      1450, 'reserved',  'Battery tested at 88% capacity, 1,300 miles ridden.',            'ebike',  40),
  ('sprocket', 'Little Sprocket', 'Kids'' bike',     2019, '20" wheel', '20"',  '6-speed',                    'V-brakes',       10.2,
   'good',       160, 'available', 'For kids aged about 6 to 9, with new brake pads.',               'kids',   50)
on conflict (id) do nothing;
