-- Alezan Staff: initial schema. Execute in Supabase SQL Editor.
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('chef','member')),
  created_at timestamptz not null default now()
);

create or replace function private.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''), 'member');
  return new;
end;
$$;
revoke all on function private.create_profile_for_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure private.create_profile_for_new_user();

create or replace function private.is_chef()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'chef');
$$;
revoke all on function private.is_chef() from public, anon;
grant execute on function private.is_chef() to authenticated;

create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  name text not null,
  totem text,
  patrols text[] not null default '{}',
  roles text,
  task_urgent integer not null default 0,
  task_todo integer not null default 0,
  task_doing integer not null default 0,
  task_done integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  title text not null,
  team text,
  assignee text,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  due_date date,
  work_location text,
  progress_note text,
  source_link text,
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.scout_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  patrol text,
  status text not null default 'À contacter',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at date not null,
  location text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.tasks enable row level security;
alter table public.scout_lists enable row level security;
alter table public.calendar_events enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Chefs can manage profiles" on public.profiles;
create policy "Chefs can manage profiles" on public.profiles for all to authenticated using (private.is_chef()) with check (private.is_chef());

do $$ declare t text; begin
  foreach t in array array['staff_members','tasks','scout_lists','calendar_events','app_settings'] loop
    execute format('drop policy if exists "Chefs only" on public.%I',t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using (private.is_chef()) with check (private.is_chef())',t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.staff_members, public.tasks, public.scout_lists, public.calendar_events, public.app_settings to authenticated;

