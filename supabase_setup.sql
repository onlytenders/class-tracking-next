-- Run this in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to re-run: drops/replaces policies and adds constraints idempotently.

-- 1. Tables
create table if not exists public.rooms (
  code text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  name text not null,
  current_task int not null default 0,
  status text not null default 'working',
  last_action_at timestamptz not null default now(),
  joined_at timestamptz not null default now()
);

create index if not exists students_room_code_idx on public.students(room_code);

-- 2. Hard limits on user-supplied fields
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'students_name_length'
  ) then
    alter table public.students
      add constraint students_name_length check (char_length(name) between 1 and 40);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'students_status_valid'
  ) then
    alter table public.students
      add constraint students_status_valid
      check (status in ('working','thinking','needs_help','stuck','done'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'students_current_task_range'
  ) then
    alter table public.students
      add constraint students_current_task_range
      check (current_task between 0 and 1000);
  end if;
end $$;

-- 3. Row Level Security
alter table public.rooms    enable row level security;
alter table public.students enable row level security;

-- Drop any prior policies (open or otherwise)
drop policy if exists "rooms_all"       on public.rooms;
drop policy if exists "rooms_insert"    on public.rooms;
drop policy if exists "rooms_select"    on public.rooms;
drop policy if exists "students_all"    on public.students;
drop policy if exists "students_insert" on public.students;
drop policy if exists "students_select" on public.students;
drop policy if exists "students_update" on public.students;

-- Rooms: anyone can create or read. No updates, no deletes from anon —
-- prevents mass wipe via the public bundle key.
create policy "rooms_insert" on public.rooms
  for insert to anon, authenticated with check (true);
create policy "rooms_select" on public.rooms
  for select to anon, authenticated using (true);

-- Students: anyone can join a room (insert), read the roster (select),
-- and update their own row (update). No deletes.
-- True row ownership requires auth — this is best-effort for a prototype.
create policy "students_insert" on public.students
  for insert to anon, authenticated with check (true);
create policy "students_select" on public.students
  for select to anon, authenticated using (true);
create policy "students_update" on public.students
  for update to anon, authenticated using (true) with check (true);

-- 4. Realtime
do $$
begin
  begin
    alter publication supabase_realtime add table public.rooms;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.students;
  exception when duplicate_object then null;
  end;
end $$;
