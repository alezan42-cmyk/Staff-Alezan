-- Alezan Staff: initial schema. Execute in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('chef','member')),
  created_at timestamptz not null default now()
);

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''), 'member');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

create or replace function public.is_chef()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'chef');
$$;

create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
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
create unique index if not exists staff_members_name_unique on public.staff_members (name);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  details text,
  assignee text,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  due_date date,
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

alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.tasks enable row level security;
alter table public.scout_lists enable row level security;
alter table public.calendar_events enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Chefs can manage profiles" on public.profiles;
create policy "Chefs can manage profiles" on public.profiles for all to authenticated using (public.is_chef()) with check (public.is_chef());

do $$ declare t text; begin
  foreach t in array array['staff_members','tasks','scout_lists','calendar_events'] loop
    execute format('drop policy if exists "Chefs only" on public.%I',t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using (public.is_chef()) with check (public.is_chef())',t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.staff_members, public.tasks, public.scout_lists, public.calendar_events to authenticated;

-- CSV snapshot for the team. Phone numbers are deliberately omitted from the web app.
insert into public.staff_members (name, totem, patrols, roles, task_urgent, task_todo, task_doing, task_done) values
('Gauthier','Aquila',array['Condors','Faucons'],'Intendance, 24h, Chef Proxi, Drive, Site',0,2,1,4),
('Joséphine','Asio',array['Bisons'],'Intendance, Photos, Vêtements, Trésorerie, Chef Proxi',0,2,2,0),
('Bastien','Douc',array['Girafes','Jaguars'],'Logistique, Trésorerie, Chef Proxi, Site',0,0,1,1),
('Alizée','Falabella',array[]::text[],'Pharmacie - infirmerie, Chef Proxi',0,0,0,0),
('Elisa','Gecko',array['Gazelles'],'Communication, Réseau sociaux, Chef Proxi, Actiky, Drive',0,0,0,2),
('Touane','Luwak',array['Lynx'],'Logistique, 24h, Calendrier, Présence, Chef Proxi',0,0,0,1),
('Victor','Otsoa',array['Marmottes'],'Centrale - Matos, Logistique, 24h, Scribe, Chef Proxi',0,1,0,0),
('Teo','Sajou',array['Cougars'],'Centrale - Matos, 24h, Chef Proxi, Badges',0,1,0,1)
on conflict (name) do update set
  totem = excluded.totem,
  patrols = excluded.patrols,
  roles = excluded.roles,
  task_urgent = excluded.task_urgent,
  task_todo = excluded.task_todo,
  task_doing = excluded.task_doing,
  task_done = excluded.task_done;
