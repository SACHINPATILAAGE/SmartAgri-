-- Smart Agriculture Platform - Supabase Schema & RLS
-- Run this in the Supabase SQL Editor first, then run supabase/seed.sql.

create extension if not exists "pgcrypto";

-- 1. Profiles (linked 1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  role text not null default 'farmer' check (role in ('farmer', 'worker', 'owner')),
  village text not null default 'Pune',
  phone text not null default '',
  created_at timestamptz not null default now()
);

-- Automatically create profile on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, role, village, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    case
      when (new.raw_user_meta_data->>'role') in ('farmer', 'worker', 'owner')
      then (new.raw_user_meta_data->>'role')
      else 'farmer'
    end,
    coalesce(nullif(new.raw_user_meta_data->>'village', ''), 'Pune'),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Equipment listings
create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  owner_name text not null default 'Local Owner',
  name text not null,
  type text not null,
  description text not null default '',
  price_per_day numeric(10, 2) not null check (price_per_day >= 0),
  village text not null,
  image_url text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Equipment bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  total_price numeric(10, 2) not null check (total_price >= 0),
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- 4. Farmer jobs
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references public.profiles(id) on delete set null,
  farmer_name text not null default 'Local Farmer',
  title text not null,
  description text not null default '',
  village text not null,
  wage_per_day numeric(10, 2) not null check (wage_per_day >= 0),
  work_date date not null,
  workers_needed integer not null default 1 check (workers_needed > 0),
  status text not null default 'open' check (status in ('open', 'filled', 'closed')),
  created_at timestamptz not null default now()
);

-- 5. Worker job applications
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique (job_id, worker_id)
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.equipment enable row level security;
alter table public.bookings enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;

-- Profiles policies
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Equipment policies
drop policy if exists "Authenticated users can read equipment" on public.equipment;
create policy "Authenticated users can read equipment"
  on public.equipment for select
  to authenticated
  using (true);

drop policy if exists "Owners can insert own equipment" on public.equipment;
create policy "Owners can insert own equipment"
  on public.equipment for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own equipment" on public.equipment;
create policy "Owners can update own equipment"
  on public.equipment for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own equipment" on public.equipment;
create policy "Owners can delete own equipment"
  on public.equipment for delete
  to authenticated
  using (auth.uid() = owner_id);

-- Bookings policies
drop policy if exists "Users can read own or owned-equipment bookings" on public.bookings;
create policy "Users can read own or owned-equipment bookings"
  on public.bookings for select
  to authenticated
  using (
    auth.uid() = farmer_id
    or exists (
      select 1 from public.equipment e
      where e.id = bookings.equipment_id and e.owner_id = auth.uid()
    )
  );

drop policy if exists "Farmers can create own bookings" on public.bookings;
create policy "Farmers can create own bookings"
  on public.bookings for insert
  to authenticated
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers or equipment owners can update bookings" on public.bookings;
create policy "Farmers or equipment owners can update bookings"
  on public.bookings for update
  to authenticated
  using (
    auth.uid() = farmer_id
    or exists (
      select 1 from public.equipment e
      where e.id = bookings.equipment_id and e.owner_id = auth.uid()
    )
  );

-- Jobs policies
drop policy if exists "Authenticated users can read jobs" on public.jobs;
create policy "Authenticated users can read jobs"
  on public.jobs for select
  to authenticated
  using (true);

drop policy if exists "Farmers can insert own jobs" on public.jobs;
create policy "Farmers can insert own jobs"
  on public.jobs for insert
  to authenticated
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers can update own jobs" on public.jobs;
create policy "Farmers can update own jobs"
  on public.jobs for update
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers can delete own jobs" on public.jobs;
create policy "Farmers can delete own jobs"
  on public.jobs for delete
  to authenticated
  using (auth.uid() = farmer_id);

-- Applications policies
drop policy if exists "Workers and job owners can read applications" on public.applications;
create policy "Workers and job owners can read applications"
  on public.applications for select
  to authenticated
  using (
    auth.uid() = worker_id
    or exists (
      select 1 from public.jobs j
      where j.id = applications.job_id and j.farmer_id = auth.uid()
    )
  );

drop policy if exists "Workers can apply to jobs" on public.applications;
create policy "Workers can apply to jobs"
  on public.applications for insert
  to authenticated
  with check (auth.uid() = worker_id);

drop policy if exists "Workers can update own application or job owner can accept/reject" on public.applications;
create policy "Workers can update own application or job owner can accept/reject"
  on public.applications for update
  to authenticated
  using (
    auth.uid() = worker_id
    or exists (
      select 1 from public.jobs j
      where j.id = applications.job_id and j.farmer_id = auth.uid()
    )
  );

-- Storage bucket for equipment photos
insert into storage.buckets (id, name, public)
values ('equipment-images', 'equipment-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read access for equipment images" on storage.objects;
create policy "Public read access for equipment images"
  on storage.objects for select
  to public
  using (bucket_id = 'equipment-images');

drop policy if exists "Authenticated users can upload equipment images" on storage.objects;
create policy "Authenticated users can upload equipment images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'equipment-images');

