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
  contact text,
  patrols text[] not null default '{}',
  roles text,
  task_urgent integer not null default 0,
  task_todo integer not null default 0,
  task_doing integer not null default 0,
  task_done integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists staff_member_id uuid references public.staff_members(id) on delete set null;
create unique index if not exists profiles_staff_member_id_unique on public.profiles(staff_member_id) where staff_member_id is not null;
create table if not exists public.staff_roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);
create table if not exists public.role_assignments (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  staff_member_id uuid not null references public.staff_members(id) on delete cascade,
  season text not null,
  created_at timestamptz not null default now(),
  unique(role_id, staff_member_id, season)
);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  title text not null,
  description text,
  team text,
  assignee text,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  due_date date,
  work_location text,
  progress_note text,
  source_link text,
  drive_file_url text,
  drive_file_name text,
  role_id uuid references public.staff_roles(id) on delete set null,
  recurring_template_id uuid,
  recurring_season text,
  recurring_assignee_id uuid references public.staff_members(id) on delete set null,
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.tasks add column if not exists description text;
alter table public.tasks add column if not exists drive_file_url text;
alter table public.tasks add column if not exists drive_file_name text;
create table if not exists public.task_monthly_todos (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  month integer not null check (month between 1 and 12),
  title text not null,
  description text,
  completed boolean not null default false,
  position integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists task_monthly_todos_task_month_idx on public.task_monthly_todos(task_id, month, position);
create table if not exists public.task_notes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists task_notes_task_created_idx on public.task_notes(task_id, created_at desc);
create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  team text,
  role_id uuid not null references public.staff_roles(id) on delete restrict,
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  due_month integer check (due_month between 1 and 12),
  due_day integer check (due_day between 1 and 31),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists tasks_recurring_instance_unique
on public.tasks (recurring_template_id, recurring_season, recurring_assignee_id)
where recurring_template_id is not null;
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
  starts_time time,
  ends_time time,
  location text,
  notes text,
  file_name text,
  file_url text,
  responsible_names text[] not null default '{}',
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
alter table public.staff_roles enable row level security;
alter table public.role_assignments enable row level security;
alter table public.tasks enable row level security;
alter table public.task_monthly_todos enable row level security;
alter table public.task_notes enable row level security;
alter table public.task_templates enable row level security;
alter table public.scout_lists enable row level security;
alter table public.calendar_events enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Chefs can manage profiles" on public.profiles;
create policy "Chefs can manage profiles" on public.profiles for all to authenticated using (private.is_chef()) with check (private.is_chef());

do $$ declare t text; begin
  foreach t in array array['staff_members','staff_roles','role_assignments','tasks','task_monthly_todos','task_templates','scout_lists','calendar_events','app_settings'] loop
    execute format('drop policy if exists "Chefs only" on public.%I',t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using (private.is_chef()) with check (private.is_chef())',t);
  end loop;
end $$;

drop policy if exists "Chefs can read task notes" on public.task_notes;
create policy "Chefs can read task notes" on public.task_notes for select to authenticated using (private.is_chef());
drop policy if exists "Chefs can add task notes" on public.task_notes;
create policy "Chefs can add task notes" on public.task_notes for insert to authenticated with check (private.is_chef() and author_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.staff_members, public.staff_roles, public.role_assignments, public.tasks, public.task_monthly_todos, public.task_templates, public.scout_lists, public.calendar_events, public.app_settings to authenticated;
grant select, insert on public.task_notes to authenticated;

