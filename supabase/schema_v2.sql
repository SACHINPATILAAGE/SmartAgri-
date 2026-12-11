-- KisanYatra Unified Agricultural Master Database Schema (v2)
-- Preserves existing schema.sql tables and adds full relational KisanYatra tables,
-- indexes, foreign keys, RLS policies, and dataset provenance metadata.

create extension if not exists "pgcrypto";

-- Update profiles role constraint to support 'admin' and extended registration fields
alter table if exists public.profiles drop constraint if exists profiles_role_check;
alter table if exists public.profiles
  add constraint profiles_role_check check (role in ('farmer', 'worker', 'owner', 'admin'));
alter table if exists public.profiles add column if not exists first_name text default '';
alter table if exists public.profiles add column if not exists middle_name text default '';
alter table if exists public.profiles add column if not exists surname text default '';
alter table if exists public.profiles add column if not exists dob date;
alter table if exists public.profiles add column if not exists address text default '';
alter table if exists public.profiles add column if not exists state text default 'Maharashtra';
alter table if exists public.profiles add column if not exists district text default 'PUNE';
alter table if exists public.profiles add column if not exists taluka text default 'Baramati';
alter table if exists public.profiles add column if not exists otp_verified boolean not null default false;

-- 1. Geographic Hierarchy: State -> District -> Taluka -> Village
create table if not exists public.agricultural_locations (
  id uuid primary key default gen_random_uuid(),
  state text not null default 'Maharashtra',
  district text not null,
  taluka text,
  village text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  unique (state, district, taluka, village)
);
create index if not exists idx_ag_loc_district on public.agricultural_locations(state, district);

-- 2. Role-specific Profiles
create table if not exists public.farmer_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  location_id uuid references public.agricultural_locations(id) on delete set null,
  land_area_ha numeric(10, 2),
  irrigation_type text,
  primary_soil_type text,
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_owners (
  id uuid primary key references public.profiles(id) on delete cascade,
  location_id uuid references public.agricultural_locations(id) on delete set null,
  business_name text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.agricultural_workers (
  id uuid primary key references public.profiles(id) on delete cascade,
  location_id uuid references public.agricultural_locations(id) on delete set null,
  skills text[] not null default '{}',
  experience_years integer not null default 0,
  expected_daily_wage numeric(10, 2) not null default 500,
  available boolean not null default true,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

-- Alias / extended worker profile table matching Section 13 naming
create table if not exists public.worker_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  name text not null,
  village text not null,
  district text not null default 'Pune',
  skills text[] not null default '{}',
  experience_years integer not null default 0,
  expected_wage_per_day numeric(10, 2) not null default 500,
  available boolean not null default true,
  latitude double precision,
  longitude double precision,
  phone text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_worker_profiles_avail on public.worker_profiles(available, district);

-- 3. Equipment Marketplace Extensions (Map coordinates, deposit, multi-image, admin verification)
alter table if exists public.equipment add column if not exists condition text default 'Good';
alter table if exists public.equipment add column if not exists deposit_amount numeric(10, 2) default 0;
alter table if exists public.equipment add column if not exists latitude double precision;
alter table if exists public.equipment add column if not exists longitude double precision;
alter table if exists public.equipment add column if not exists verification_status text default 'pending' check (verification_status in ('pending', 'verified', 'rejected'));

create table if not exists public.equipment_images (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  image_url text not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_verifications (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  remarks text default '',
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.rental_requests (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  start_date date not null,
  end_date date not null,
  total_price numeric(10, 2) not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
  notes text default '',
  created_at timestamptz not null default now()
);

-- 4. Farmer-Worker Direct Work Posts & Requests
create table if not exists public.work_posts (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references public.profiles(id) on delete set null,
  category text not null default 'Harvesting',
  title text not null,
  district text not null default 'Pune',
  village text not null,
  latitude double precision,
  longitude double precision,
  wage_per_day numeric(10, 2) not null,
  work_date date not null,
  workers_needed integer not null default 1,
  status text not null default 'open' check (status in ('open', 'filled', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.worker_requests (
  id uuid primary key default gen_random_uuid(),
  work_post_id uuid references public.work_posts(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  message text default '',
  offered_wage numeric(10, 2),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

-- 5. Crop Master & Disease Classes
create table if not exists public.crop_master (
  id uuid primary key default gen_random_uuid(),
  crop_name text not null unique,
  category text not null default 'Field Crop',
  seasons text[] not null default '{}',
  ideal_ph_min numeric(4, 2),
  ideal_ph_max numeric(4, 2),
  created_at timestamptz not null default now()
);

create table if not exists public.crop_disease_classes (
  id uuid primary key default gen_random_uuid(),
  raw_label text not null unique,
  crop_name text not null,
  disease_name text not null,
  is_healthy boolean not null default false,
  remedy_en text not null default '',
  remedy_hi text default '',
  remedy_mr text default '',
  model_source text not null default 'Harvestify ResNet9 (PlantVillage)',
  created_at timestamptz not null default now()
);

-- 6. Unified Agricultural Data Tables (Soil, Weather, Historical Crop, APMC Market Prices)
create table if not exists public.soil_data (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.agricultural_locations(id) on delete set null,
  nitrogen numeric(8, 2),
  phosphorus numeric(8, 2),
  potassium numeric(8, 2),
  ph numeric(4, 2),
  soil_type text,
  organic_carbon numeric(6, 3),
  soil_moisture numeric(6, 2),
  recorded_at timestamptz not null default now()
);

create table if not exists public.weather_data (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.agricultural_locations(id) on delete set null,
  observed_date date not null default current_date,
  temp_c numeric(6, 2),
  temp_min_c numeric(6, 2),
  temp_max_c numeric(6, 2),
  humidity_pct numeric(6, 2),
  rainfall_mm numeric(8, 2),
  wind_speed_kmh numeric(6, 2),
  source text not null default 'Open-Meteo',
  created_at timestamptz not null default now()
);

create table if not exists public.historical_crop_data (
  id uuid primary key default gen_random_uuid(),
  state text not null default 'Maharashtra',
  district text not null,
  crop_name text not null,
  season text not null,
  crop_year integer not null,
  area_ha numeric(14, 2),
  production_tonnes numeric(14, 2),
  yield_tonnes_per_ha numeric(12, 4),
  dataset_source text not null default 'Harvestify raw_districtwise_yield_data.csv',
  created_at timestamptz not null default now()
);
create index if not exists idx_hist_crop_lookup on public.historical_crop_data(state, district, crop_name, season);

create table if not exists public.market_price_data (
  id uuid primary key default gen_random_uuid(),
  state text not null default 'Maharashtra',
  district text not null,
  apmc_market text not null,
  commodity text not null,
  price_year integer not null,
  price_month text not null,
  price_date text not null,
  arrivals_qtl numeric(14, 2),
  min_price numeric(12, 2),
  max_price numeric(12, 2),
  modal_price numeric(12, 2),
  dataset_source text not null default 'Maharashtra APMC CMO Monthly Dataset',
  created_at timestamptz not null default now()
);
create index if not exists idx_market_price_lookup on public.market_price_data(district, apmc_market, commodity);

-- 7. Prediction, Advisory & Provenance Logs
create table if not exists public.disease_detection_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  crop_name text not null,
  disease_name text not null,
  confidence numeric(6, 4) not null,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.yield_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  state text not null,
  district text,
  crop_name text not null,
  season text not null,
  area_ha numeric(10, 2) not null,
  predicted_yield_per_ha numeric(12, 4) not null,
  total_production numeric(14, 4) not null,
  model_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.market_price_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  district text not null,
  apmc_market text not null,
  commodity text not null,
  target_month text not null,
  target_year integer not null,
  predicted_modal_price numeric(12, 2) not null,
  uncertainty_range numeric(12, 2),
  model_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.crop_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  district text,
  nitrogen numeric(8, 2),
  phosphorus numeric(8, 2),
  potassium numeric(8, 2),
  ph numeric(4, 2),
  recommended_crops jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table if not exists public.advisory_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  lang text not null default 'en',
  question text not null,
  answer text not null,
  used_fallback boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.dataset_metadata (
  id uuid primary key default gen_random_uuid(),
  dataset_key text not null unique,
  title text not null,
  source_url text not null,
  license text not null default 'Open Research / Public Gov Data',
  date_range text not null,
  geographical_coverage text not null,
  record_count integer not null default 0,
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  kind text not null default 'info',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Seed verified dataset provenance metadata
insert into public.dataset_metadata (dataset_key, title, source_url, license, date_range, geographical_coverage, record_count, notes)
values
  ('harvestify_plant_disease', 'Harvestify PlantVillage ResNet9 (38 classes)', 'https://github.com/Gladiator07/Harvestify', 'MIT / Open PlantVillage', 'PlantVillage Baseline', '38 classes (Apple, Corn, Grape, Orange, Peach, Pepper, Potato, Tomato, etc.)', 38, 'Does not cover Cotton, Sugarcane, Rice, Onion, Chilli, Banana, or Groundnut.'),
  ('harvestify_crop_rec', 'Harvestify Crop Recommendation Soil/Weather CSV', 'https://github.com/Gladiator07/Harvestify', 'MIT', 'Curated Agronomic Dataset', '22 crops across India', 2200, 'Uses N, P, K, temperature, humidity, pH, rainfall >= 20 mm.'),
  ('kaggle_indian_crop_yield', 'Crop Yield in Indian States (Kaggle)', 'https://www.kaggle.com/datasets', 'Public Open Data', '1997-2020', '30 Indian States including Maharashtra (55 crops)', 19689, 'Includes Area, Annual_Rainfall, Fertilizer, Pesticide, Yield.'),
  ('maharashtra_district_yield', 'Maharashtra District-wise Historical Crop Production', 'https://github.com/Gladiator07/Harvestify', 'Open Gov India Mirror', '1997-2014', '35 Maharashtra Districts (34 crops)', 12628, 'District-level records only; taluka/village crop records unavailable.'),
  ('maharashtra_apmc_cmo', 'Maharashtra APMC CMO Monthly Wholesale Prices', 'https://github.com/vibhor98/Analysis-of-agricultural-trends-in-time-series-dataset', 'Agmarknet / Open Data', '2014-2016', 'Maharashtra APMC Mandis', 62429, 'Monthly arrivals_in_qtl, min_price, max_price, modal_price by APMC.')
on conflict (dataset_key) do nothing;

-- Enable RLS across all new tables
alter table public.agricultural_locations enable row level security;
alter table public.farmer_profiles enable row level security;
alter table public.equipment_owners enable row level security;
alter table public.agricultural_workers enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.equipment_images enable row level security;
alter table public.equipment_verifications enable row level security;
alter table public.rental_requests enable row level security;
alter table public.work_posts enable row level security;
alter table public.worker_requests enable row level security;
alter table public.crop_master enable row level security;
alter table public.crop_disease_classes enable row level security;
alter table public.soil_data enable row level security;
alter table public.weather_data enable row level security;
alter table public.historical_crop_data enable row level security;
alter table public.market_price_data enable row level security;
alter table public.disease_detection_history enable row level security;
alter table public.yield_predictions enable row level security;
alter table public.market_price_predictions enable row level security;
alter table public.crop_recommendations enable row level security;
alter table public.advisory_history enable row level security;
alter table public.dataset_metadata enable row level security;
alter table public.notifications enable row level security;

-- Read access for authenticated users on reference & marketplace tables
create policy "Auth read locations" on public.agricultural_locations for select to authenticated using (true);
create policy "Auth read crop_master" on public.crop_master for select to authenticated using (true);
create policy "Auth read disease_classes" on public.crop_disease_classes for select to authenticated using (true);
create policy "Auth read dataset_metadata" on public.dataset_metadata for select to authenticated using (true);
create policy "Auth read worker_profiles" on public.worker_profiles for select to authenticated using (true);
create policy "Users manage own worker_profile" on public.worker_profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "Auth read equipment_images" on public.equipment_images for select to authenticated using (true);
create policy "Auth read work_posts" on public.work_posts for select to authenticated using (true);
create policy "Farmers manage own work_posts" on public.work_posts for all to authenticated using (auth.uid() = farmer_id) with check (auth.uid() = farmer_id);
create policy "Users view own notifications" on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "Users manage own prediction logs" on public.disease_detection_history for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own yield logs" on public.yield_predictions for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own price logs" on public.market_price_predictions for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own rec logs" on public.crop_recommendations for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own advisory logs" on public.advisory_history for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

