-- ============================================================
-- Family Task Tracker — database schema
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor).
-- ============================================================

-- ---------- profiles ----------
-- One row per family member, auto-created when a user is added to auth.users.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  email      text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Any signed-in family member can see everyone (needed to assign tasks).
drop policy if exists "profiles readable by authenticated" on public.profiles;
create policy "profiles readable by authenticated"
  on public.profiles for select
  to authenticated
  using (true);

-- A member may update their own display name.
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------- tasks ----------
create table if not exists public.tasks (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (char_length(trim(title)) > 0),
  assigned_to         uuid references public.profiles (id) on delete set null,
  created_by          uuid references public.profiles (id) on delete set null,
  due_date            date,
  done                boolean not null default false,
  reminded_day_before boolean not null default false,
  reminded_day_of     boolean not null default false,
  created_at          timestamptz not null default now()
);

create index if not exists tasks_due_date_idx on public.tasks (due_date);
create index if not exists tasks_assigned_to_idx on public.tasks (assigned_to);

alter table public.tasks enable row level security;

-- Everyone in the family (any authenticated user) can read and manage all tasks.
drop policy if exists "tasks readable by authenticated" on public.tasks;
create policy "tasks readable by authenticated"
  on public.tasks for select
  to authenticated
  using (true);

drop policy if exists "tasks insert by authenticated" on public.tasks;
create policy "tasks insert by authenticated"
  on public.tasks for insert
  to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "tasks update by authenticated" on public.tasks;
create policy "tasks update by authenticated"
  on public.tasks for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "tasks delete by authenticated" on public.tasks;
create policy "tasks delete by authenticated"
  on public.tasks for delete
  to authenticated
  using (true);

-- ---------- auto-create profile when a user is added ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any users that already exist.
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;
