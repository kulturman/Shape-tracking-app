-- =============================================================
-- Arnaud 2026 — schema
-- Run this once in Supabase SQL Editor (Project → SQL → New query)
-- Idempotent: safe to re-run.
-- =============================================================

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text not null,
  start_weight_kg numeric not null,
  target_weight_kg numeric not null,
  height_cm integer not null,
  start_date date not null default current_date
);

-- ---------- entries (daily) ----------
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight_kg numeric,
  mood integer check (mood between 1 and 5),
  energy integer check (energy between 1 and 5),
  sleep_quality integer check (sleep_quality between 1 and 5),
  sleep_hours numeric,
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create index if not exists entries_user_date_idx
  on public.entries (user_id, date desc);

-- ---------- measurements (all fields optional, but at least one) ----------
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  waist_cm numeric,
  hips_cm numeric,
  neck_cm numeric,
  arm_cm numeric,
  bicep_cm numeric,
  chest_cm numeric,
  thigh_cm numeric,
  created_at timestamptz not null default now(),
  constraint measurements_at_least_one_value check (
    waist_cm is not null
    or hips_cm is not null
    or neck_cm is not null
    or arm_cm is not null
    or bicep_cm is not null
    or chest_cm is not null
    or thigh_cm is not null
  )
);

create index if not exists measurements_user_date_idx
  on public.measurements (user_id, date desc);

-- ---------- exercises (named by the user) ----------
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (user_id, name)
);

-- Idempotent column add for existing installs.
alter table public.exercises add column if not exists category text;

create index if not exists exercises_user_idx
  on public.exercises (user_id);

-- ---------- workout_sets (one row per SET) ----------
-- A session = all sets sharing the same (user_id, date).
-- An exercise within a session = all sets sharing (user_id, exercise_id, date),
-- ordered by set_number (1, 2, 3, …). Each set carries its own load and reps,
-- so 80×8, 80×7, 75×6 is three rows. max_load_kg keeps its name for
-- compatibility but now means "the load of this set".
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  date date not null,
  set_number integer not null default 1 check (set_number >= 1),
  max_load_kg numeric not null check (max_load_kg >= 0),
  reps integer check (reps is null or reps > 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, exercise_id, date, set_number)
);

-- Idempotent upgrade for existing installs: add set_number and swap the old
-- one-row-per-day uniqueness for one-row-per-set.
alter table public.workout_sets
  add column if not exists set_number integer not null default 1;
alter table public.workout_sets
  drop constraint if exists workout_sets_user_id_exercise_id_date_key;
alter table public.workout_sets
  drop constraint if exists workout_sets_user_id_exercise_id_date_set_number_key;
alter table public.workout_sets
  add constraint workout_sets_user_id_exercise_id_date_set_number_key
  unique (user_id, exercise_id, date, set_number);

-- Training goal of the exercise on that day. All sets of one exercise/day
-- share the same value (written together by the app). Existing rows become
-- 'force'; hypertrophy sessions are then re-tagged by hand or by script.
alter table public.workout_sets
  add column if not exists training_type text not null default 'force'
  check (training_type in ('force', 'hypertrophie'));

create index if not exists workout_sets_user_date_idx
  on public.workout_sets (user_id, date desc);

create index if not exists workout_sets_exercise_date_idx
  on public.workout_sets (exercise_id, date desc);

-- ---------- photos (metadata only; files in storage) ----------
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  angle text not null check (angle in ('face', 'profile', 'back')),
  storage_path text not null,
  weight_at_photo_kg numeric,
  created_at timestamptz not null default now()
);

create index if not exists photos_user_date_idx
  on public.photos (user_id, date desc);

-- =============================================================
-- Row Level Security
-- =============================================================
-- Enable RLS on every table. Without policies, all access is denied.

alter table public.profiles      enable row level security;
alter table public.entries       enable row level security;
alter table public.measurements  enable row level security;
alter table public.photos        enable row level security;
alter table public.exercises     enable row level security;
alter table public.workout_sets  enable row level security;

-- Wrap auth.uid() in a subselect: Postgres caches the result per query
-- instead of re-evaluating it for every row. Recommended by Supabase
-- for RLS performance on tables with many rows.

-- ---------- profiles policies ----------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using ((select auth.uid()) = id);

-- ---------- entries policies ----------
drop policy if exists "entries_select_own" on public.entries;
create policy "entries_select_own" on public.entries
  for select using ((select auth.uid()) = user_id);

drop policy if exists "entries_insert_own" on public.entries;
create policy "entries_insert_own" on public.entries
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "entries_update_own" on public.entries;
create policy "entries_update_own" on public.entries
  for update using ((select auth.uid()) = user_id);

drop policy if exists "entries_delete_own" on public.entries;
create policy "entries_delete_own" on public.entries
  for delete using ((select auth.uid()) = user_id);

-- ---------- measurements policies ----------
drop policy if exists "measurements_select_own" on public.measurements;
create policy "measurements_select_own" on public.measurements
  for select using ((select auth.uid()) = user_id);

drop policy if exists "measurements_insert_own" on public.measurements;
create policy "measurements_insert_own" on public.measurements
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "measurements_update_own" on public.measurements;
create policy "measurements_update_own" on public.measurements
  for update using ((select auth.uid()) = user_id);

drop policy if exists "measurements_delete_own" on public.measurements;
create policy "measurements_delete_own" on public.measurements
  for delete using ((select auth.uid()) = user_id);

-- ---------- exercises policies ----------
drop policy if exists "exercises_select_own" on public.exercises;
create policy "exercises_select_own" on public.exercises
  for select using ((select auth.uid()) = user_id);

drop policy if exists "exercises_insert_own" on public.exercises;
create policy "exercises_insert_own" on public.exercises
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "exercises_update_own" on public.exercises;
create policy "exercises_update_own" on public.exercises
  for update using ((select auth.uid()) = user_id);

drop policy if exists "exercises_delete_own" on public.exercises;
create policy "exercises_delete_own" on public.exercises
  for delete using ((select auth.uid()) = user_id);

-- ---------- workout_sets policies ----------
drop policy if exists "workout_sets_select_own" on public.workout_sets;
create policy "workout_sets_select_own" on public.workout_sets
  for select using ((select auth.uid()) = user_id);

drop policy if exists "workout_sets_insert_own" on public.workout_sets;
create policy "workout_sets_insert_own" on public.workout_sets
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "workout_sets_update_own" on public.workout_sets;
create policy "workout_sets_update_own" on public.workout_sets
  for update using ((select auth.uid()) = user_id);

drop policy if exists "workout_sets_delete_own" on public.workout_sets;
create policy "workout_sets_delete_own" on public.workout_sets
  for delete using ((select auth.uid()) = user_id);

-- ---------- photos policies ----------
drop policy if exists "photos_select_own" on public.photos;
create policy "photos_select_own" on public.photos
  for select using ((select auth.uid()) = user_id);

drop policy if exists "photos_insert_own" on public.photos;
create policy "photos_insert_own" on public.photos
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "photos_update_own" on public.photos;
create policy "photos_update_own" on public.photos
  for update using ((select auth.uid()) = user_id);

drop policy if exists "photos_delete_own" on public.photos;
create policy "photos_delete_own" on public.photos
  for delete using ((select auth.uid()) = user_id);

-- =============================================================
-- Storage bucket for progress photos
-- =============================================================
-- Files live under {user_id}/{date}/{angle}.jpg

insert into storage.buckets (id, name, public)
  values ('photos', 'photos', false)
  on conflict (id) do nothing;

-- Each user can only read/write inside their own {user_id}/ folder.
-- storage.foldername(name) returns the path segments as an array.

drop policy if exists "photos_storage_select_own" on storage.objects;
create policy "photos_storage_select_own" on storage.objects
  for select using (
    bucket_id = 'photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "photos_storage_insert_own" on storage.objects;
create policy "photos_storage_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "photos_storage_update_own" on storage.objects;
create policy "photos_storage_update_own" on storage.objects
  for update using (
    bucket_id = 'photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "photos_storage_delete_own" on storage.objects;
create policy "photos_storage_delete_own" on storage.objects
  for delete using (
    bucket_id = 'photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
