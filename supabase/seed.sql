-- Smart Agriculture Platform - Seed Data (8 equipment items + 6 Pune-region jobs)
-- Run after supabase/schema.sql in the Supabase SQL Editor.

insert into public.equipment (owner_name, name, type, description, price_per_day, village, image_url, available)
values
  (
    'Ramesh Kulkarni',
    'Mahindra 575 DI Tractor (45 HP)',
    'Tractor',
    'Reliable 45 HP tractor suited for ploughing, haulage, and trolley transport with operator option.',
    1800,
    'Baramati',
    'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Suresh Patil',
    'Shaktiman 6-Feet Rotavator',
    'Rotavator',
    'Heavy-duty 42-blade rotavator for fine seedbed preparation in black cotton and loamy soils.',
    950,
    'Shirur',
    'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Ganesh Pawar',
    'John Deere Multi-Crop Harvester',
    'Harvester',
    'Self-propelled combine harvester ideal for soyabean, wheat, and gram harvesting.',
    4500,
    'Indapur',
    'https://images.unsplash.com/photo-1574943320219-553eb213f72d?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Vijay Deshmukh',
    'Aspee Tractor-Mounted Boom Sprayer (400L)',
    'Sprayer',
    '400-litre boom sprayer with 12-nozzle uniform coverage for cotton, onion, and tomato fields.',
    700,
    'Junnar',
    'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Prakash Shinde',
    'Swaraj 744 FE Tractor (48 HP)',
    'Tractor',
    'High-torque 48 HP tractor available for deep ploughing, laser levelling, and sugarcane carting.',
    1950,
    'Daund',
    'https://images.unsplash.com/photo-1530267981375-f0de937f5f13?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Anil Jadhav',
    '9-Tyne Seed-cum-Fertilizer Drill',
    'Seeder',
    'Precision row-planting seed drill for soyabean, groundnut, jowar, and wheat.',
    800,
    'Khed',
    'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Nitin Bhosale',
    'High-Capacity Grain Thresher',
    'Thresher',
    'Tractor-PTO driven multicrop thresher for jowar, bajra, wheat, and pulses.',
    1300,
    'Haveli',
    'https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&w=800&q=80',
    true
  ),
  (
    'Mahesh More',
    'Honda Battery Knapsack & Power Sprayer Kit',
    'Sprayer',
    'Portable 20L dual-battery sprayer kit with high-pressure brass lance for orchards and vineyards.',
    400,
    'Mulshi',
    'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=800&q=80',
    true
  );

insert into public.jobs (farmer_name, title, description, village, wage_per_day, work_date, workers_needed, status)
values
  (
    'Dattatray Jagtap',
    'Soyabean Harvesting & Bundling',
    'Need experienced workers for morning harvesting and bundling across 3 acres. Lunch and tea provided.',
    'Baramati',
    550,
    current_date + interval '2 days',
    6,
    'open'
  ),
  (
    'Sunita Kale',
    'Onion Transplanting (Kharif Plot)',
    'Transplanting healthy onion seedlings into raised beds. Familiar workers preferred.',
    'Junnar',
    500,
    current_date + interval '3 days',
    8,
    'open'
  ),
  (
    'Babasaheb Thorat',
    'Sugarcane Earthing-Up & Weeding',
    'Manual inter-cultivation and weeding in 2.5-acre sugarcane field. Tools provided on site.',
    'Indapur',
    600,
    current_date + interval '4 days',
    5,
    'open'
  ),
  (
    'Kavita Gaikwad',
    'Tomato Staking, Pruning & Picking',
    'Treating and tying tomato plants plus sorting ripe crate-ready produce.',
    'Khed',
    480,
    current_date + interval '2 days',
    4,
    'open'
  ),
  (
    'Rajendra Pisal',
    'Drip Irrigation Lateral Laying',
    'Laying 16mm drip laterals and checking emitter pressure across 4-acre pomegranate orchard.',
    'Shirur',
    650,
    current_date + interval '5 days',
    3,
    'open'
  ),
  (
    'Harishchandra Shelke',
    'Paddy Nursery Weeding & Fertilizing',
    'Careful hand weeding and basal dose application in paddy plot near canal.',
    'Mulshi',
    520,
    current_date + interval '3 days',
    6,
    'open'
  );

