-- BulkLog Android Health Connect Fitness Synchronization Schema
-- Run this migration in your Supabase SQL Editor or via Supabase CLI.

create extension if not exists pgcrypto;

create table if not exists public.fitness_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('steps', 'active_calories', 'weight', 'exercise')),
  value double precision not null check (value >= 0),
  unit text not null check (unit in ('steps', 'kcal', 'kg', 'minutes')),
  start_time timestamptz not null,
  end_time timestamptz not null,
  source_app text not null,
  source_device text,
  external_record_id text not null,
  synced_at timestamptz not null default now(),
  constraint fitness_records_idempotent_key unique (user_id, record_type, external_record_id)
);

create index if not exists fitness_records_user_time_idx
  on public.fitness_records (user_id, start_time desc);

create index if not exists fitness_records_user_type_time_idx
  on public.fitness_records (user_id, record_type, start_time desc);

alter table public.fitness_records enable row level security;

create policy "Users can view own fitness records"
  on public.fitness_records
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own fitness records"
  on public.fitness_records
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own fitness records"
  on public.fitness_records
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own fitness records"
  on public.fitness_records
  for delete
  using (auth.uid() = user_id);
