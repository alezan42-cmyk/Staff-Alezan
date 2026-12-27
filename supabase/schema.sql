-- Alezan Staff: initial schema. Execute in Supabase SQL Editor.
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text,
  role text not null default 'member' check (role in ('chef','member')),
  created_at timestamptz not null default now()
);

create or replace function private.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), new.email, 'member');
  return new;
end;
$$;
alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where p.id = u.id and p.email is distinct from u.email;

create or replace function private.sync_profile_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke all on function private.sync_profile_email() from public, anon, authenticated;
drop trigger if exists on_auth_user_updated_email on auth.users;
create trigger on_auth_user_updated_email after update of email on auth.users
for each row execute procedure private.sync_profile_email();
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
  first_name text,
  last_name text,
  birth_date date,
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
create table if not exists public.staff_seasons (
  staff_member_id uuid not null references public.staff_members(id) on delete cascade,
  season text not null,
  joined_at timestamptz not null default now(),
  primary key(staff_member_id, season)
);
create table if not exists public.role_workspaces (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  season text not null,
  drive_url text,
  drive_folder_id text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(role_id, season)
);
create table if not exists public.role_notes (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  season text not null,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists role_notes_role_created_idx on public.role_notes(role_id, season, created_at desc);
drop policy if exists "Chefs can read role notes" on public.role_notes;
create policy "Chefs can read role notes" on public.role_notes for select to authenticated using (private.is_chef());
drop policy if exists "Chefs can add role notes" on public.role_notes;
create policy "Chefs can add role notes" on public.role_notes for insert to authenticated with check (private.is_chef() and author_id = (select auth.uid()));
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
  season text,
  recurring_assignee_id uuid references public.staff_members(id) on delete set null,
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.tasks add column if not exists description text;
alter table public.tasks add column if not exists drive_file_url text;
alter table public.tasks add column if not exists drive_file_name text;
alter table public.tasks add column if not exists season text;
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
  source_key text,
  title text not null,
  team text,
  role_id uuid not null references public.staff_roles(id) on delete restrict,
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  due_month integer check (due_month between 1 and 12),
  due_day integer check (due_day between 1 and 31),
  schedule_hint text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.task_templates add column if not exists source_key text;
alter table public.task_templates add column if not exists schedule_hint text;
create unique index if not exists task_templates_source_key_unique on public.task_templates(source_key);
create table if not exists public.scout_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  patrol text,
  source text,
  status text not null default 'À contacter',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.patrols (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#477d61',
  position integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.scouts (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  first_name text not null default '',
  last_name text not null default '',
  name text not null,
  birth_date date,
  year_group text,
  contact text,
  email text,
  patrol_id uuid references public.patrols(id) on delete set null,
  season text not null,
  source_file text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists scouts_season_patrol_idx on public.scouts(season, patrol_id);
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at date not null,
  ends_at date,
  constraint calendar_events_valid_date_range check (ends_at is null or ends_at >= starts_at),
  starts_time time,
  ends_time time,
  all_day boolean not null default false,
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
create table if not exists public.staff_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Autre',
  season text,
  role_id uuid references public.staff_roles(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  file_name text,
  drive_file_id text unique,
  file_url text not null,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists staff_documents_role_season_idx on public.staff_documents(role_id, season);

alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.staff_roles enable row level security;
alter table public.role_assignments enable row level security;
alter table public.staff_seasons enable row level security;
alter table public.role_workspaces enable row level security;
alter table public.role_notes enable row level security;
alter table public.staff_documents enable row level security;
alter table public.tasks enable row level security;
alter table public.task_monthly_todos enable row level security;
alter table public.task_notes enable row level security;
alter table public.task_templates enable row level security;
alter table public.scout_lists enable row level security;
alter table public.patrols enable row level security;
alter table public.scouts enable row level security;
alter table public.calendar_events enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Chefs can manage profiles" on public.profiles;
create policy "Chefs can manage profiles" on public.profiles for all to authenticated using (private.is_chef()) with check (private.is_chef());

do $$ declare t text; begin
  foreach t in array array['staff_members','staff_roles','role_assignments','staff_seasons','role_workspaces','staff_documents','tasks','task_monthly_todos','task_templates','scout_lists','patrols','scouts','calendar_events','app_settings'] loop
    execute format('drop policy if exists "Chefs only" on public.%I',t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using (private.is_chef()) with check (private.is_chef())',t);
  end loop;
end $$;

drop policy if exists "Chefs can read task notes" on public.task_notes;
create policy "Chefs can read task notes" on public.task_notes for select to authenticated using (private.is_chef());
drop policy if exists "Chefs can add task notes" on public.task_notes;
create policy "Chefs can add task notes" on public.task_notes for insert to authenticated with check (private.is_chef() and author_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.staff_members, public.staff_roles, public.role_assignments, public.staff_seasons, public.role_workspaces, public.staff_documents, public.tasks, public.task_monthly_todos, public.task_templates, public.scout_lists, public.patrols, public.scouts, public.calendar_events, public.app_settings to authenticated;
grant select, insert on public.role_notes to authenticated;
grant select, insert on public.task_notes to authenticated;


-- Supplemental schema shipped after the initial staff portal setup.
-- This is kept in sync with migrations/20261213_roster_roles_notes.sql.
-- Reversible scout promotions, annual patrol leaders, scout contacts and role note management.
alter table public.scouts add column if not exists scout_phone text;
alter table public.scouts add column if not exists contact_1 text;
alter table public.scouts add column if not exists contact_2 text;
update public.scouts set scout_phone = contact where scout_phone is null and contact is not null;

create table if not exists public.scout_year_changes (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  scout_id uuid not null references public.scouts(id) on delete cascade,
  previous_season text not null,
  previous_year_group text,
  next_season text not null,
  next_year_group text,
  change_type text not null check (change_type in ('promotion','correction')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);
create index if not exists scout_year_changes_batch_idx on public.scout_year_changes(batch_id, created_at desc);
alter table public.scout_year_changes enable row level security;
drop policy if exists "Chefs only" on public.scout_year_changes;
create policy "Chefs only" on public.scout_year_changes for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.scout_year_changes to authenticated;

create table if not exists public.patrol_leaders (
  patrol_id uuid not null references public.patrols(id) on delete cascade,
  season text not null,
  staff_member_id uuid references public.staff_members(id) on delete set null,
  primary key (patrol_id, season)
);
alter table public.patrol_leaders enable row level security;
drop policy if exists "Chefs only" on public.patrol_leaders;
create policy "Chefs only" on public.patrol_leaders for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.patrol_leaders to authenticated;

alter table public.role_notes add column if not exists position integer not null default 0;
with ordered as (
  select id, row_number() over(partition by role_id, season order by created_at desc, id) - 1 as pos
  from public.role_notes
)
update public.role_notes n set position = ordered.pos from ordered where ordered.id = n.id;
drop policy if exists "Chefs can update role notes" on public.role_notes;
create policy "Chefs can update role notes" on public.role_notes for update to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs can delete role notes" on public.role_notes;
create policy "Chefs can delete role notes" on public.role_notes for delete to authenticated using (private.is_chef());
grant update, delete on public.role_notes to authenticated;

alter table public.staff_roles add column if not exists is_active boolean not null default true;
alter table public.staff_documents add column if not exists scout_id uuid references public.scouts(id) on delete set null;
alter table public.scout_lists add column if not exists roster_scout_id uuid references public.scouts(id) on delete set null;

-- Merge the duplicate vélo role into the canonical 24h role, retaining history and links.
do $$
declare target_id uuid; source_id uuid;
begin
  select id into target_id from public.staff_roles where lower(name) = '24h' limit 1;
  select id into source_id from public.staff_roles where lower(name) = '24h vélo' limit 1;
  if target_id is not null and source_id is not null and target_id <> source_id then
    insert into public.role_assignments(role_id, staff_member_id, season)
      select target_id, staff_member_id, season from public.role_assignments where role_id=source_id
      on conflict (role_id, staff_member_id, season) do nothing;
    delete from public.role_assignments where role_id=source_id;
    update public.tasks set role_id=target_id where role_id=source_id;
    update public.task_templates set role_id=target_id where role_id=source_id;
    update public.staff_documents set role_id=target_id where role_id=source_id;
    update public.role_notes set role_id=target_id where role_id=source_id;
    delete from public.role_workspaces old where old.role_id=source_id and exists (
      select 1 from public.role_workspaces keep where keep.role_id=target_id and keep.season=old.season
    );
    update public.role_workspaces set role_id=target_id where role_id=source_id;
    update public.staff_roles set is_active=false where id=source_id;
  end if;
end $$;
-- Annual scout history, sex based patrol styling, attendance and parent contacts.
alter table public.patrols add column if not exists gender text;
alter table public.scouts add column if not exists totem text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='patrols_gender_check') then
    alter table public.patrols add constraint patrols_gender_check check (gender is null or gender in ('girls','boys'));
  end if;
end $$;

create table if not exists public.scout_year_records (
  id uuid primary key default gen_random_uuid(),
  scout_id uuid not null references public.scouts(id) on delete cascade,
  season text not null,
  year_group text not null check (year_group in ('ECLAI-1','ECLAI-2','ECLAI-3','ECLAI-4')),
  patrol_id uuid references public.patrols(id) on delete set null,
  totem text,
  scout_phone text,
  contact_1 text,
  contact_2 text,
  saved_at timestamptz not null default now(),
  unique(scout_id, season)
);
create index if not exists scout_year_records_season_idx on public.scout_year_records(season,year_group,patrol_id);
insert into public.scout_year_records(scout_id,season,year_group,patrol_id,totem,scout_phone,contact_1,contact_2)
select id,season,year_group,patrol_id,totem,scout_phone,contact_1,contact_2
from public.scouts where year_group in ('ECLAI-1','ECLAI-2','ECLAI-3','ECLAI-4')
on conflict (scout_id,season) do nothing;

create table if not exists public.scout_attendance (
  id uuid primary key default gen_random_uuid(),
  scout_id uuid not null references public.scouts(id) on delete cascade,
  meeting_date date not null,
  status text not null check (status in ('present','absent','excused','unknown')),
  note text,
  recorded_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(scout_id,meeting_date)
);
create index if not exists scout_attendance_date_idx on public.scout_attendance(meeting_date,status);

create table if not exists public.parent_contacts (
  id uuid primary key default gen_random_uuid(),
  scout_id uuid not null references public.scouts(id) on delete cascade,
  season text not null,
  parent_name text not null,
  email text not null,
  phone text,
  relationship text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(scout_id,season,email)
);
create index if not exists parent_contacts_season_idx on public.parent_contacts(season,scout_id);

alter table public.scout_year_records enable row level security;
alter table public.scout_attendance enable row level security;
alter table public.parent_contacts enable row level security;
drop policy if exists "Chefs only" on public.scout_year_records;
create policy "Chefs only" on public.scout_year_records for all to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs only" on public.scout_attendance;
create policy "Chefs only" on public.scout_attendance for all to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs only" on public.parent_contacts;
create policy "Chefs only" on public.parent_contacts for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select,insert,update,delete on public.scout_year_records,public.scout_attendance,public.parent_contacts to authenticated;
revoke all on public.scouts,public.scout_lists,public.staff_members,public.profiles,public.scout_year_records,public.scout_attendance,public.parent_contacts from anon,public;
grant select,insert,update,delete on public.scouts,public.scout_lists,public.staff_members,public.profiles to authenticated;

-- Defense in depth for the exposed tables containing identifiable information.
alter table public.scouts force row level security;
alter table public.scout_lists force row level security;
alter table public.staff_members force row level security;
alter table public.profiles force row level security;
alter table public.scout_year_records force row level security;
alter table public.scout_attendance force row level security;
alter table public.parent_contacts force row level security;


-- Retiring a patrol hides it from future selections while preserving past records.
alter table public.patrols add column if not exists is_active boolean not null default true;
alter table public.scout_year_records add column if not exists patrol_name text;
update public.scout_year_records r set patrol_name=p.name
from public.patrols p where p.id=r.patrol_id and r.patrol_name is null;


-- Parent addresses belong on the scout record; recipes are maintained by Intendance.
alter table public.scouts add column if not exists parent_email_1 text;
alter table public.scouts add column if not exists parent_email_2 text;
alter table public.scout_year_records add column if not exists birth_date date;
alter table public.scout_year_records add column if not exists parent_email_1 text;
alter table public.scout_year_records add column if not exists parent_email_2 text;
update public.scout_year_records r set birth_date=s.birth_date,parent_email_1=s.parent_email_1,parent_email_2=s.parent_email_2 from public.scouts s where s.id=r.scout_id and (r.birth_date is null or r.parent_email_1 is null or r.parent_email_2 is null);

create table if not exists public.role_recipes (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  title text not null,
  category text not null default 'souper' check (category in ('petit dej','diner','souper','gouter','5e bouffe')),
  description text,
  ingredients_per_person jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients_per_person) = 'array'),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists role_recipes_role_idx on public.role_recipes(role_id, title);
alter table public.role_recipes enable row level security;
alter table public.role_recipes force row level security;
drop policy if exists "Chefs only" on public.role_recipes;
create policy "Chefs only" on public.role_recipes for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.role_recipes to authenticated;
revoke all on public.role_recipes from anon, public;


alter table public.calendar_events add column if not exists all_day boolean not null default false;
alter table public.role_recipes add column if not exists category text not null default 'souper';
alter table public.role_recipes drop constraint if exists role_recipes_category_check;
alter table public.role_recipes add constraint role_recipes_category_check check (category in ('petit dej','diner','souper','gouter','5e bouffe'));


-- Web developer access and role-level task management.
-- Private grants for the Web developer tab. Provision through SQL only.
create table if not exists public.web_developers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null
);
alter table public.web_developers enable row level security;
alter table public.web_developers force row level security;
revoke all on public.web_developers from anon, public;
grant select on public.web_developers to authenticated;
drop policy if exists "Users can read own web developer grant" on public.web_developers;
create policy "Users can read own web developer grant" on public.web_developers
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.is_web_developer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.web_developers where user_id = (select auth.uid()));
$$;
revoke all on function private.is_web_developer() from public, anon;
grant execute on function private.is_web_developer() to authenticated;

create or replace function private.can_manage_role(target_role_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.staff_roles r where r.id=target_role_id and r.name='Staff' and private.is_chef()
  ) or exists (
    select 1
    from public.role_assignments a
    join public.profiles p on p.staff_member_id = a.staff_member_id
    where p.id = (select auth.uid())
      and a.role_id = target_role_id
      and a.season = case
        when extract(month from current_date) >= 8 then
          (extract(year from current_date)::int)::text || '-' || (extract(year from current_date)::int + 1)::text
        else
          (extract(year from current_date)::int - 1)::text || '-' || (extract(year from current_date)::int)::text
      end
  );
$$;
revoke all on function private.can_manage_role(uuid) from public, anon;
grant execute on function private.can_manage_role(uuid) to authenticated;

create or replace function private.can_manage_task(target_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.tasks t
    where t.id=target_task_id and (
      t.role_id is null or private.can_manage_role(t.role_id)
      or exists (
        select 1 from public.staff_roles r
        where private.can_manage_role(r.id)
          and lower(trim(r.name)) = any(array(
            select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token
          ))
      )
      or exists (
        select 1 from public.profiles p join public.staff_members m on m.id=p.staff_member_id
        where p.id=(select auth.uid()) and p.role='chef' and (
          lower(trim(m.name)) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or lower(trim(coalesce(m.totem,''))) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
        )
      )
    )
  );
$$;
revoke all on function private.can_manage_task(uuid) from public, anon;
grant execute on function private.can_manage_task(uuid) to authenticated;

-- A role's current owners and Web developers may edit its description and archive it.
drop policy if exists "Chefs only" on public.staff_roles;
drop policy if exists "Chefs can read roles" on public.staff_roles;
drop policy if exists "Chefs can create roles" on public.staff_roles;
drop policy if exists "Role managers can update roles" on public.staff_roles;
drop policy if exists "Role managers can delete roles" on public.staff_roles;
create policy "Chefs can read roles" on public.staff_roles for select to authenticated using (private.is_chef());
create policy "Chefs can create roles" on public.staff_roles for insert to authenticated with check (private.is_chef());
create policy "Role managers can update roles" on public.staff_roles for update to authenticated using (private.is_chef() and private.can_manage_role(id)) with check (private.is_chef() and private.can_manage_role(id));
create policy "Role managers can delete roles" on public.staff_roles for delete to authenticated using (private.is_chef() and private.can_manage_role(id));

-- Role owners can create and maintain unique and annual tasks for their role.
drop policy if exists "Chefs only" on public.tasks;
drop policy if exists "Chefs can read tasks" on public.tasks;
drop policy if exists "Role managers can add tasks" on public.tasks;
drop policy if exists "Role managers can update tasks" on public.tasks;
drop policy if exists "Assigned chefs can update tasks" on public.tasks;
drop policy if exists "Role managers can delete tasks" on public.tasks;
create policy "Chefs can read tasks" on public.tasks for select to authenticated using (private.is_chef());
create policy "Role managers can add tasks" on public.tasks for insert to authenticated
  with check (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)));
create policy "Assigned chefs can update tasks" on public.tasks for update to authenticated
  using (private.is_chef() and private.can_manage_task(id))
  with check (private.is_chef() and private.can_manage_task(id));
create policy "Role managers can delete tasks" on public.tasks for delete to authenticated
  using (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)));

-- Annual templates follow the same role ownership rule.
drop policy if exists "Chefs only" on public.task_templates;
drop policy if exists "Chefs can read task templates" on public.task_templates;
drop policy if exists "Role managers can add task templates" on public.task_templates;
drop policy if exists "Role managers can update task templates" on public.task_templates;
drop policy if exists "Role managers can delete task templates" on public.task_templates;
create policy "Chefs can read task templates" on public.task_templates for select to authenticated using (private.is_chef());
create policy "Role managers can add task templates" on public.task_templates for insert to authenticated
  with check (private.is_chef() and private.can_manage_role(role_id));
create policy "Role managers can update task templates" on public.task_templates for update to authenticated
  using (private.is_chef() and private.can_manage_role(role_id)) with check (private.is_chef() and private.can_manage_role(role_id));
create policy "Role managers can delete task templates" on public.task_templates for delete to authenticated
  using (private.is_chef() and private.can_manage_role(role_id));


-- Monthly checklist items inherit the permissions of their parent task's role.
drop policy if exists "Chefs only" on public.task_monthly_todos;
drop policy if exists "Chefs can read monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can add monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can update monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can delete monthly todos" on public.task_monthly_todos;
create policy "Chefs can read monthly todos" on public.task_monthly_todos for select to authenticated using (private.is_chef());
create policy "Role managers can add monthly todos" on public.task_monthly_todos for insert to authenticated
  with check (private.is_chef() and private.can_manage_task(task_id));
create policy "Role managers can update monthly todos" on public.task_monthly_todos for update to authenticated
  using (private.is_chef() and private.can_manage_task(task_id))
  with check (private.is_chef() and private.can_manage_task(task_id));
create policy "Role managers can delete monthly todos" on public.task_monthly_todos for delete to authenticated
  using (private.is_chef() and private.can_manage_task(task_id));


-- Home page announcements.
-- Staff announcements shown on the home page. Only approved staff accounts can view or manage them.
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null check (char_length(trim(body)) between 1 and 3000),
  color text not null default 'green' check (color in ('green','blue','yellow','pink','coral','purple')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
alter table public.announcements force row level security;
revoke all on public.announcements from anon, public;
grant select, insert, update, delete on public.announcements to authenticated;
drop policy if exists "Chefs can manage announcements" on public.announcements;
create policy "Chefs can manage announcements" on public.announcements
  for all to authenticated using (private.is_chef()) with check (private.is_chef());

-- Slug stable des rôles (migration 20261223)
alter table public.staff_roles add column if not exists slug text;

create or replace function private.slugify(value text) returns text
language sql immutable set search_path = '' as $$
  select trim(both '-' from regexp_replace(lower(translate(coalesce(value,''),
    'àâäçéèêëîïôöùûüÿñÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸÑ','aaaceeeeiioouuuynAAACEEEEIIOOUUUYN')), '[^a-z0-9]+', '-', 'g'));
$$;

update public.staff_roles set slug = private.slugify(name) where slug is null;

create unique index if not exists staff_roles_slug_key on public.staff_roles(slug);

create or replace function private.set_role_slug() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.slug is null or new.slug = '' then new.slug := private.slugify(new.name); end if;
  return new;
end $$;

drop trigger if exists staff_roles_set_slug on public.staff_roles;
create trigger staff_roles_set_slug before insert on public.staff_roles
  for each row execute function private.set_role_slug();

-- RGPD (migration 20261224)

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,           -- insert | update | delete | export | erase | purge
  table_name text,
  row_id text,
  changed_columns text[]
);
create index if not exists audit_log_at_idx on public.audit_log(at desc);
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
revoke all on public.audit_log from anon, public;
grant select on public.audit_log to authenticated;
drop policy if exists "Chefs read audit log" on public.audit_log;
create policy "Chefs read audit log" on public.audit_log for select to authenticated using (private.is_chef());

create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cols text[]; rid text;
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key) into cols from jsonb_each(to_jsonb(new)) n
      where n.value is distinct from (to_jsonb(old) -> n.key) and n.key not in ('updated_at','saved_at');
    if cols is null then return new; end if;
  end if;
  rid := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', '');
  insert into public.audit_log(actor, action, table_name, row_id, changed_columns)
  values ((select auth.uid()), lower(tg_op), tg_table_name, rid, cols);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['scouts','parent_contacts','scout_attendance','scout_year_records','staff_members'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function private.audit_row()', t);
  end loop;
end $$;

-- Rappel quotidien des programmes de réunion (voir supabase/migrations/20270101_program_reminders.sql)
-- Rappel quotidien aux responsables d'une réunion dont le programme n'est pas encore posté (dans les 7 jours).
-- pg_cron appelle la fonction remind-programs ; l'appel est authentifié par un secret propre à la base (jamais dans le code).

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

alter table public.calendar_events add column if not exists program_reminded_at timestamptz;

create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets (name, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

-- Adresse de la fonction : à renseigner une fois par projet (voir README) :
--   insert into public.app_secrets values ('functions_url', 'https://<ref>.supabase.co/functions/v1/remind-programs')
--   on conflict (name) do update set value = excluded.value;

-- Chaque jour à 07:00 UTC (08:00 en hiver, 09:00 en été, heure de Bruxelles).
select cron.schedule('program-reminders', '0 7 * * *', $cron$
  select net.http_post(
    url := (select value from public.app_secrets where name = 'functions_url'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.app_secrets where name = 'cron_secret')),
    body := '{}'::jsonb
  )
  where exists (select 1 from public.app_secrets where name = 'functions_url');
$cron$);

create or replace function public.gdpr_export_scout(p_scout_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select jsonb_build_object(
    'scout', to_jsonb(s),
    'parent_contacts', coalesce((select jsonb_agg(to_jsonb(p)) from public.parent_contacts p where p.scout_id = s.id), '[]'),
    'year_records', coalesce((select jsonb_agg(to_jsonb(r)) from public.scout_year_records r where r.scout_id = s.id), '[]'),
    'attendance', coalesce((select jsonb_agg(to_jsonb(a)) from public.scout_attendance a where a.scout_id = s.id), '[]'),
    'exported_at', now()
  ) into result from public.scouts s where s.id = p_scout_id;
  if result is null then raise exception 'Scout introuvable'; end if;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'export', 'scouts', p_scout_id::text);
  return result;
end $$;

create or replace function public.gdpr_erase_scout(p_scout_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  delete from public.scouts where id = p_scout_id;
  if not found then raise exception 'Scout introuvable'; end if;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'erase', 'scouts', p_scout_id::text);
end $$;

create or replace function public.gdpr_purge_expired(p_retention_years int, p_apply boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare cutoff int; n int;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  if p_retention_years is null or p_retention_years < 1 then raise exception 'Durée de conservation invalide'; end if;
  cutoff := extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) - p_retention_years;
  if p_apply then
    delete from public.scouts s where (split_part(s.season, '-', 1))::int <= cutoff;
    get diagnostics n = row_count;
    insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'purge', 'scouts', n::text);
  else
    select count(*) into n from public.scouts s where (split_part(s.season, '-', 1))::int <= cutoff;
  end if;
  return n;
end $$;

revoke all on function public.gdpr_export_scout(uuid), public.gdpr_erase_scout(uuid), public.gdpr_purge_expired(int, boolean) from public, anon;
grant execute on function public.gdpr_export_scout(uuid), public.gdpr_erase_scout(uuid), public.gdpr_purge_expired(int, boolean) to authenticated;

-- Permissions par rôle (migration 20261225)

create table if not exists public.role_permissions (
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  permission text not null check (permission in ('parent_contacts','attendance','cycling_validation')),
  primary key (role_id, permission)
);
alter table public.role_permissions enable row level security;
alter table public.role_permissions force row level security;
revoke all on public.role_permissions from anon, public;
grant select, insert, delete on public.role_permissions to authenticated;

create or replace function private.is_web_developer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.web_developers where user_id = (select auth.uid()));
$$;

create or replace function private.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    private.is_web_developer() or exists (
      select 1
      from public.profiles pr
      join public.role_assignments ra on ra.staff_member_id = pr.staff_member_id
      join public.role_permissions rp on rp.role_id = ra.role_id
      where pr.id = (select auth.uid()) and rp.permission = p
        and ra.season = (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end))::text
                        || '-' || (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) + 1)::text
    )
  );
$$;
revoke all on function private.is_web_developer(), private.has_permission(text) from public, anon;
grant execute on function private.is_web_developer(), private.has_permission(text) to authenticated;

drop policy if exists "Read permissions" on public.role_permissions;
create policy "Read permissions" on public.role_permissions for select to authenticated using (private.is_chef());
drop policy if exists "Web developers manage permissions" on public.role_permissions;
create policy "Web developers manage permissions" on public.role_permissions for insert to authenticated with check (private.is_web_developer());
drop policy if exists "Web developers remove permissions" on public.role_permissions;
create policy "Web developers remove permissions" on public.role_permissions for delete to authenticated using (private.is_web_developer());

insert into public.role_permissions (role_id, permission)
select id, 'parent_contacts' from public.staff_roles where slug = 'communication'
on conflict do nothing;
insert into public.role_permissions (role_id, permission)
select id, 'attendance' from public.staff_roles where slug = 'presence'
on conflict do nothing;

drop policy if exists "Chefs only" on public.parent_contacts;
create policy "Role permission" on public.parent_contacts for all to authenticated
  using (private.has_permission('parent_contacts')) with check (private.has_permission('parent_contacts'));
drop policy if exists "Chefs only" on public.scout_attendance;
create policy "Role permission" on public.scout_attendance for all to authenticated
  using (private.has_permission('attendance')) with check (private.has_permission('attendance'));

-- Abonnement calendrier (migration 20261226)

create table if not exists public.calendar_feed (
  singleton boolean primary key default true check (singleton),
  token text not null,
  rotated_at timestamptz not null default now(),
  rotated_by uuid references auth.users(id) on delete set null
);
alter table public.calendar_feed enable row level security;
alter table public.calendar_feed force row level security;
revoke all on public.calendar_feed from anon, authenticated, public;

create or replace function private.new_feed_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

create or replace function public.get_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select token into t from public.calendar_feed;
  if t is null then
    insert into public.calendar_feed(token, rotated_by) values (private.new_feed_token(), (select auth.uid()))
    returning token into t;
  end if;
  return t;
end $$;

create or replace function public.rotate_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := private.new_feed_token();
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  insert into public.calendar_feed(token, rotated_by) values (t, (select auth.uid()))
  on conflict (singleton) do update set token = excluded.token, rotated_at = now(), rotated_by = excluded.rotated_by;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'calendar_feed', 'rotate');
  return t;
end $$;

create or replace function public.calendar_feed_events(p_token text)
returns table (id uuid, title text, starts_at date, ends_at date, starts_time time, ends_time time,
               all_day boolean, location text, notes text, file_name text, file_url text, responsible_names text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 32
     or not exists (select 1 from public.calendar_feed f where f.token = p_token) then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  return query
    select e.id, e.title, e.starts_at, e.ends_at, e.starts_time, e.ends_time, e.all_day, e.location, e.notes,
           e.file_name, e.file_url, e.responsible_names
    from public.calendar_events e
    where coalesce(e.ends_at, e.starts_at) >= current_date - 60
    order by e.starts_at, e.starts_time;
end $$;

revoke all on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token(), public.calendar_feed_events(text) from public;
grant execute on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token() to authenticated;
grant execute on function public.calendar_feed_events(text) to anon, authenticated;
-- Événements répétés : un identifiant de série permet de modifier / supprimer « cet événement et les suivants ».
-- Migration additive : aucune donnée existante n'est modifiée.
alter table public.calendar_events add column if not exists series_id uuid;
create index if not exists calendar_events_series_idx on public.calendar_events (series_id, starts_at) where series_id is not null;

-- Une personne = un profil (compte). La table « staff_members » (fiches) disparaît :
-- prénom, nom, totem, contact et date de naissance vivent dans public.profiles.
-- Les colonnes staff_member_id des tables de liaison conservent leur nom mais pointent désormais vers profiles(id).
-- Des copies de sauvegarde sont créées dans le schéma privé (non exposé par l'API) : à supprimer une fois la migration validée.

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists totem text,
  add column if not exists birth_date date,
  add column if not exists contact text;

update public.profiles p set
  first_name = m.first_name, last_name = m.last_name, totem = m.totem, birth_date = m.birth_date, contact = m.contact,
  display_name = coalesce(nullif(m.name, ''), p.display_name)
from public.staff_members m where m.id = p.staff_member_id;

-- Les références pointent vers l'identifiant du compte (anciennes contraintes retirées d'abord).
alter table public.role_assignments drop constraint role_assignments_staff_member_id_fkey;
alter table public.staff_seasons drop constraint staff_seasons_staff_member_id_fkey;
alter table public.patrol_leaders drop constraint patrol_leaders_staff_member_id_fkey;
alter table public.task_member_progress drop constraint task_member_progress_staff_member_id_fkey;
alter table public.tasks drop constraint tasks_recurring_assignee_id_fkey;

update public.role_assignments x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.staff_seasons x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.patrol_leaders x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.task_member_progress x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.tasks x set recurring_assignee_id = p.id from public.profiles p where p.staff_member_id = x.recurring_assignee_id;

alter table public.role_assignments add constraint role_assignments_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.staff_seasons add constraint staff_seasons_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.patrol_leaders add constraint patrol_leaders_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete set null;
alter table public.task_member_progress add constraint task_member_progress_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.tasks add constraint tasks_recurring_assignee_id_fkey foreign key (recurring_assignee_id) references public.profiles(id) on delete set null;

create or replace function private.can_manage_task(target_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.tasks t
    where t.id=target_task_id and (
      t.role_id is null or private.can_manage_role(t.role_id)
      or exists (
        select 1 from public.staff_roles r
        where private.can_manage_role(r.id)
          and lower(trim(r.name)) = any(array(
            select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token
          ))
      )
      or exists (
        select 1 from public.profiles p
        where p.id=(select auth.uid()) and p.role='chef' and (
          lower(trim(p.display_name)) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or lower(trim(coalesce(p.totem,''))) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
        )
      )
    )
  );
$$;

-- Les modifications de profils sont journalisées (noms de colonnes uniquement, jamais les contenus).
drop trigger if exists audit_staff_members on public.staff_members;
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after insert or update or delete on public.profiles
  for each row execute function private.audit_row();

alter table public.profiles drop column staff_member_id;
drop table public.staff_members;

-- Programme de réunion (posté par les responsables de l'événement) + abonnements aux notifications Web Push.
-- Migration additive : l'ancien code continue de fonctionner.

create table if not exists public.meeting_programs (
  event_id uuid primary key references public.calendar_events(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  games jsonb not null default '[]'::jsonb check (jsonb_typeof(games) = 'array' and jsonb_array_length(games) <= 30),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table public.meeting_programs enable row level security;

create or replace function private.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch_meeting_programs on public.meeting_programs;
create trigger touch_meeting_programs before update on public.meeting_programs
  for each row execute function private.touch_updated_at();

-- Responsable d'un événement = chef dont le totem (ou, à défaut, le nom affiché) figure dans responsible_names.
create or replace function private.is_event_responsible(target_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.calendar_events e
    join public.profiles p on p.id = (select auth.uid()) and p.role = 'chef'
    where e.id = target_event
      and coalesce(nullif(trim(p.totem), ''), p.display_name) = any (e.responsible_names)
  );
$$;

drop policy if exists "Chefs read programs" on public.meeting_programs;
create policy "Chefs read programs" on public.meeting_programs for select to authenticated using (private.is_chef());
drop policy if exists "Responsables write programs" on public.meeting_programs;
create policy "Responsables write programs" on public.meeting_programs for insert to authenticated
  with check (private.is_chef() and private.is_event_responsible(event_id));
drop policy if exists "Responsables update programs" on public.meeting_programs;
create policy "Responsables update programs" on public.meeting_programs for update to authenticated
  using (private.is_chef() and private.is_event_responsible(event_id))
  with check (private.is_chef() and private.is_event_responsible(event_id));
drop policy if exists "Responsables delete programs" on public.meeting_programs;
create policy "Responsables delete programs" on public.meeting_programs for delete to authenticated
  using (private.is_chef() and private.is_event_responsible(event_id));
grant select, insert, update, delete on public.meeting_programs to authenticated;

-- Abonnements Web Push : une ligne par appareil, supprimée avec le compte.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Own push subscriptions" on public.push_subscriptions;
create policy "Own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Clés VAPID générées automatiquement par la fonction notify-program : jamais lisibles depuis le navigateur.
create table if not exists public.push_config (
  id int primary key check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

revoke all on public.meeting_programs, public.push_subscriptions from anon;
-- Le « programme » d'une réunion devient simplement le document de l'événement (nom, lien, note) :
-- on supprime la table meeting_programs (texte + jeux) au profit de calendar_events.file_name / file_url / notes.
-- L'écriture passe par une fonction qui vérifie que l'appelant est responsable de la réunion.

drop table if exists public.meeting_programs;
alter table public.calendar_events add column if not exists program_notified_at timestamptz;

create or replace function public.post_event_program(p_event uuid, p_file_name text, p_file_url text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé au staff'; end if;
  if not exists (select 1 from public.calendar_events where id = p_event) then raise exception 'Événement introuvable'; end if;
  if not private.is_event_responsible(p_event) then raise exception 'Réservé aux responsables de la réunion'; end if;
  if p_file_url is null or p_file_url !~* '^https?://' then raise exception 'Lien du fichier invalide'; end if;
  update public.calendar_events set
    file_name = nullif(trim(coalesce(p_file_name, '')), ''),
    file_url = trim(p_file_url),
    notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes)
  where id = p_event;
end $$;
revoke all on function public.post_event_program(uuid, text, text, text) from public, anon;
grant execute on function public.post_event_program(uuid, text, text, text) to authenticated;
-- Le lien du fichier devient facultatif : il suffit d'un nom de fichier ou d'un lien.
create or replace function public.post_event_program(p_event uuid, p_file_name text, p_file_url text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text := nullif(trim(coalesce(p_file_name, '')), ''); v_url text := nullif(trim(coalesce(p_file_url, '')), '');
begin
  if not private.is_chef() then raise exception 'Accès réservé au staff'; end if;
  if not exists (select 1 from public.calendar_events where id = p_event) then raise exception 'Événement introuvable'; end if;
  if not private.is_event_responsible(p_event) then raise exception 'Réservé aux responsables de la réunion'; end if;
  if v_name is null and v_url is null then raise exception 'Indique au moins un nom de fichier ou un lien'; end if;
  if v_url is not null and v_url !~* '^https?://' then raise exception 'Lien du fichier invalide'; end if;
  update public.calendar_events set
    file_name = v_name, file_url = v_url,
    notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes)
  where id = p_event;
end $$;

-- 1) Audience d'un événement : tout le staff (par défaut, liste vide) ou une ou plusieurs personnes précises.
-- 2) Abonnement calendrier personnel : un lien secret par personne (au lieu d'un lien unique partagé).
-- Un événement personnel n'est visible que par les personnes ciblées et par son créateur (règle appliquée par la base).

alter table public.calendar_events add column if not exists audience_ids uuid[] not null default '{}';

create or replace function private.can_see_event(p_audience uuid[], p_created_by uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    coalesce(cardinality(p_audience), 0) = 0
    or (select auth.uid()) = any (p_audience)
    or p_created_by = (select auth.uid())
  );
$$;

drop policy if exists "Chefs only" on public.calendar_events;
drop policy if exists "Chefs read visible events" on public.calendar_events;
drop policy if exists "Chefs create events" on public.calendar_events;
drop policy if exists "Chefs update visible events" on public.calendar_events;
drop policy if exists "Chefs delete visible events" on public.calendar_events;
create policy "Chefs read visible events" on public.calendar_events for select to authenticated
  using (private.can_see_event(audience_ids, created_by));
create policy "Chefs create events" on public.calendar_events for insert to authenticated
  with check (private.is_chef());
create policy "Chefs update visible events" on public.calendar_events for update to authenticated
  using (private.can_see_event(audience_ids, created_by)) with check (private.is_chef());
create policy "Chefs delete visible events" on public.calendar_events for delete to authenticated
  using (private.can_see_event(audience_ids, created_by));

-- Liens d'abonnement personnels : supprimés avec le compte, inopérants si la personne n'est plus chef.
create table if not exists public.calendar_feed_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique,
  rotated_at timestamptz not null default now()
);
alter table public.calendar_feed_tokens enable row level security;
alter table public.calendar_feed_tokens force row level security;
revoke all on public.calendar_feed_tokens from anon, authenticated, public;

create or replace function public.get_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select token into t from public.calendar_feed_tokens where user_id = (select auth.uid());
  if t is null then
    insert into public.calendar_feed_tokens(user_id, token) values ((select auth.uid()), private.new_feed_token())
    returning token into t;
  end if;
  return t;
end $$;

create or replace function public.rotate_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := private.new_feed_token();
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  insert into public.calendar_feed_tokens(user_id, token) values ((select auth.uid()), t)
  on conflict (user_id) do update set token = excluded.token, rotated_at = now();
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'calendar_feed_tokens', 'rotate');
  return t;
end $$;

create or replace function public.calendar_feed_events(p_token text)
returns table (id uuid, title text, starts_at date, ends_at date, starts_time time, ends_time time,
               all_day boolean, location text, notes text, file_name text, file_url text, responsible_names text[])
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'invalid_token' using errcode = '28000'; end if;
  select t.user_id into v_user from public.calendar_feed_tokens t
    join public.profiles p on p.id = t.user_id and p.role = 'chef'
    where t.token = p_token;
  if v_user is null then raise exception 'invalid_token' using errcode = '28000'; end if;
  return query
    select e.id, e.title, e.starts_at, e.ends_at, e.starts_time, e.ends_time, e.all_day, e.location, e.notes,
           e.file_name, e.file_url, e.responsible_names
    from public.calendar_events e
    where coalesce(e.ends_at, e.starts_at) >= current_date - 60
      and (cardinality(e.audience_ids) = 0 or v_user = any (e.audience_ids) or e.created_by = v_user)
    order by e.starts_at, e.starts_time;
end $$;

drop table if exists public.calendar_feed;
revoke all on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token(), public.calendar_feed_events(text) from public;
grant execute on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token() to authenticated;
grant execute on function public.calendar_feed_events(text) to anon, authenticated;

-- Code d'accès du staff : la personne qui s'inscrit avec le bon code devient chef sans validation manuelle.
-- Le code est stocké côté serveur (public.app_secrets, illisible depuis le navigateur) ; seuls les chefs le lisent ou le changent.
-- La validation manuelle reste possible pour qui n'a pas le code. Les essais sont limités (5 erreurs / 15 minutes).

create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

create table if not exists public.join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_attempts_user_at_idx on public.join_attempts (user_id, at);
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated, public;

insert into public.app_secrets (name, value)
values ('staff_join_code', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
on conflict (name) do nothing;

create or replace function public.join_staff(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_code text;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if (select count(*) from public.join_attempts where user_id = v_uid and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Trop d’essais : réessaie dans quelques minutes';
  end if;
  select value into v_code from public.app_secrets where name = 'staff_join_code';
  if v_code is not null and length(trim(coalesce(p_code, ''))) > 0 and upper(trim(p_code)) = v_code then
    update public.profiles set role = 'chef' where id = v_uid and role = 'member';
    delete from public.join_attempts where user_id = v_uid;
    insert into public.audit_log(actor, action, table_name, row_id) values (v_uid, 'update', 'profiles', 'join_with_code');
    return true;
  end if;
  insert into public.join_attempts(user_id) values (v_uid);
  return false;
end $$;

create or replace function public.get_staff_join_code() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  return (select value from public.app_secrets where name = 'staff_join_code');
end $$;

-- Sans argument : nouveau code aléatoire. Avec argument : code choisi (8 caractères minimum).
create or replace function public.set_staff_join_code(p_code text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v text := nullif(upper(trim(coalesce(p_code, ''))), '');
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  if v is null then v := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)); end if;
  if length(v) < 8 or length(v) > 40 then raise exception 'Le code doit faire entre 8 et 40 caractères'; end if;
  insert into public.app_secrets(name, value) values ('staff_join_code', v)
  on conflict (name) do update set value = excluded.value;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'app_secrets', 'staff_join_code');
  return v;
end $$;

revoke all on function public.join_staff(text), public.get_staff_join_code(), public.set_staff_join_code(text) from public, anon;
grant execute on function public.join_staff(text), public.get_staff_join_code(), public.set_staff_join_code(text) to authenticated;


-- ── Plan de camp (Intendance) : migration 20270104_camp_plans.sql ──
-- Plan de camp (Intendance) : dates du camp, intendants de l'année, effectifs par jour et repas par créneau.
-- Les repas pointent vers les recettes existantes (role_recipes, quantités par personne) ; les quantités à acheter sont calculées côté application.
-- Réservé aux chefs. Les téléphones des intendants sont facultatifs et supprimés avec le plan (cascade).

create table if not exists public.camp_plans (
  id uuid primary key default gen_random_uuid(),
  season text,
  title text not null check (length(trim(title)) between 1 and 120),
  start_date date not null,
  end_date date not null,
  default_chefs int not null default 0 check (default_chefs >= 0),
  notes text,
  aisle_overrides jsonb not null default '{}'::jsonb check (jsonb_typeof(aisle_overrides) = 'object'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 60)
);

create table if not exists public.camp_stewards (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.camp_plans(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (phone is null or length(phone) <= 30),
  present_from date,
  present_to date,
  created_at timestamptz not null default now(),
  check (present_from is null or present_to is null or present_to >= present_from)
);
create index if not exists camp_stewards_plan_idx on public.camp_stewards(plan_id);

create table if not exists public.camp_days (
  plan_id uuid not null references public.camp_plans(id) on delete cascade,
  day date not null,
  label text,
  chefs int check (chefs is null or chefs >= 0),
  scouts int not null default 0 check (scouts >= 0),
  others int not null default 0 check (others >= 0),
  vegetarians int not null default 0 check (vegetarians >= 0),
  stewards_override int check (stewards_override is null or stewards_override >= 0),
  notes text,
  primary key (plan_id, day)
);

create table if not exists public.camp_meals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  day date not null,
  slot text not null check (length(slot) between 1 and 30),
  position int not null default 0,
  recipe_id uuid references public.role_recipes(id) on delete restrict,
  label text,
  people int check (people is null or people >= 0),
  notes text,
  extra_items jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_items) = 'array'),
  updated_at timestamptz not null default now(),
  foreign key (plan_id, day) references public.camp_days(plan_id, day) on delete cascade on update cascade
);
create index if not exists camp_meals_plan_day_idx on public.camp_meals(plan_id, day, slot, position);
create index if not exists camp_meals_recipe_idx on public.camp_meals(recipe_id);

do $$
declare t text;
begin
  foreach t in array array['camp_plans','camp_stewards','camp_days','camp_meals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "Chefs only" on public.%I', t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;


-- ── Plan de camp : fournisseurs (migration 20270105_camp_suppliers.sql) ──
-- Plan de camp : fournisseurs par catégorie d'achat (ex. boucherie : nom + contact), saisis par plan.
alter table public.camp_plans add column if not exists suppliers jsonb not null default '{}'::jsonb;
alter table public.camp_plans drop constraint if exists camp_plans_suppliers_check;
alter table public.camp_plans add constraint camp_plans_suppliers_check check (jsonb_typeof(suppliers) = 'object');


-- ── Plan de camp : présence des 4e / de tout le monde (migration 20270106_camp_presence.sql) ──
-- Plan de camp : effectifs calculés. Dates d'arrivée des 4e (ECLAI-4) puis de tout le monde (ECLAI-*) ;
-- le nombre de scouts par jour devient facultatif (vide = calculé), le nombre de chefs vient des chefs de la saison.
alter table public.camp_plans add column if not exists fourth_from date;
alter table public.camp_plans add column if not exists all_from date;
alter table public.camp_days alter column scouts drop not null;
alter table public.camp_days alter column scouts drop default;
update public.camp_days set scouts = null where scouts = 0;


-- ── Coffre des réseaux sociaux + correctif des fonctions de droits (migration 20270108_social_vault.sql) ──
-- 1) Correctif : les fonctions de droits utilisaient encore profiles.staff_member_id (colonne supprimée par la fusion des profils).
--    Elles échouaient pour tout chef qui n'est pas web developer. Une personne = une ligne de profiles : on compare avec profiles.id.
create or replace function private.can_manage_role(target_role_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer()
    or exists (select 1 from public.staff_roles r where r.id = target_role_id and r.name = 'Staff' and private.is_chef())
    or (private.is_chef() and exists (
      select 1 from public.role_assignments a
      where a.staff_member_id = (select auth.uid())
        and a.role_id = target_role_id
        and a.season = case
          when extract(month from current_date) >= 8 then
            (extract(year from current_date)::int)::text || '-' || (extract(year from current_date)::int + 1)::text
          else
            (extract(year from current_date)::int - 1)::text || '-' || (extract(year from current_date)::int)::text
        end
    ));
$$;

create or replace function private.can_access_task_progress(target_task_id uuid, target_staff_member_id uuid, target_season text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.staff_seasons ss on ss.staff_member_id = p.id and ss.season = target_season
    join public.tasks t on t.id = target_task_id and coalesce(t.season, target_season) = target_season and t.role_id is not null
    join public.staff_roles r on r.id = t.role_id
    where p.id = (select auth.uid()) and p.role = 'chef'
      and p.id = target_staff_member_id
      and (
        r.name = 'Staff'
        or exists (select 1 from public.role_assignments a where a.role_id = t.role_id and a.staff_member_id = p.id and a.season = target_season)
      )
  );
$$;

create or replace function private.has_permission(p text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    private.is_web_developer() or exists (
      select 1
      from public.role_assignments ra
      join public.role_permissions rp on rp.role_id = ra.role_id
      where ra.staff_member_id = (select auth.uid()) and rp.permission = p
        and ra.season = (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end))::text
                        || '-' || (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) + 1)::text
    )
  );
$$;

-- 2) Coffre des réseaux sociaux. Les identifiants (e-mail, mot de passe, notes) sont chiffrés DANS LE NAVIGATEUR
--    avec une phrase secrète que la base ne voit jamais : même une fuite de la base ne les expose pas.
--    Seuls les responsables du rôle (saison en cours) et le web developer accèdent aux données chiffrées.
create table if not exists public.social_vault_meta (
  role_id uuid primary key references public.staff_roles(id) on delete cascade,
  salt text not null check (length(salt) between 16 and 200),
  verifier text not null check (length(verifier) between 16 and 500),
  iterations int not null check (iterations >= 100000),
  updated_at timestamptz not null default now()
);

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  network text not null check (length(trim(network)) between 1 and 60),
  url text check (url is null or (length(url) <= 500 and url ~* '^https?://')),
  payload text not null check (length(payload) between 16 and 20000),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists social_accounts_role_idx on public.social_accounts(role_id);

do $$
declare t text;
begin
  foreach t in array array['social_vault_meta', 'social_accounts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "Role managers" on public.%I', t);
    execute format('create policy "Role managers" on public.%I for all to authenticated using ((select private.can_manage_role(role_id))) with check ((select private.can_manage_role(role_id)))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;

-- Changement de phrase secrète : tout est rechiffré côté navigateur, puis remplacé en une seule transaction.
create or replace function public.rotate_social_vault(p_role uuid, p_salt text, p_verifier text, p_iterations int, p_accounts jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_expected int; v_done int;
begin
  if not private.can_manage_role(p_role) then raise exception 'Accès refusé'; end if;
  if jsonb_typeof(p_accounts) <> 'array' then raise exception 'Liste invalide'; end if;
  select count(*) into v_expected from public.social_accounts where role_id = p_role;
  if v_expected <> jsonb_array_length(p_accounts) then raise exception 'Le coffre a changé : recharge la page puis recommence.'; end if;
  update public.social_accounts a set payload = x.payload, updated_at = now()
    from jsonb_to_recordset(p_accounts) as x(id uuid, payload text)
    where a.id = x.id and a.role_id = p_role;
  get diagnostics v_done = row_count;
  if v_done <> v_expected then raise exception 'Mise à jour incomplète, rien n’a été modifié.'; end if;
  update public.social_vault_meta set salt = p_salt, verifier = p_verifier, iterations = p_iterations, updated_at = now() where role_id = p_role;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'social_vault_meta', p_role::text);
end $$;
revoke all on function public.rotate_social_vault(uuid, text, text, int, jsonb) from public, anon;
grant execute on function public.rotate_social_vault(uuid, text, text, int, jsonb) to authenticated;
-- ── Plan de hike (migration 20270107_hike_plans.sql) ──
-- Plan de hike : même principe que le plan de camp, mais avec un nombre de personnes fixe.
alter table public.camp_plans add column if not exists kind text not null default 'camp';
alter table public.camp_plans drop constraint if exists camp_plans_kind_check;
alter table public.camp_plans add constraint camp_plans_kind_check check (kind in ('camp', 'hike'));
alter table public.camp_plans add column if not exists people int;
alter table public.camp_plans drop constraint if exists camp_plans_people_check;
alter table public.camp_plans add constraint camp_plans_people_check check (people is null or people >= 0);

-- 20270109_parent_contact_kinds
-- Type de parent normalisé dans parent_contacts.relationship : papa, maman ou np (non précisé).
-- La table est protégée par la permission « parent_contacts » (rôle Communication) et ne contenait aucune ligne à la date de la migration.
alter table public.parent_contacts drop constraint if exists parent_contacts_relationship_check;
alter table public.parent_contacts add constraint parent_contacts_relationship_check
  check (relationship is null or relationship in ('papa', 'maman', 'np'));

-- 20270110_parent_emails_to_contacts
-- Les adresses e-mail des parents vivent désormais dans public.parent_contacts (type maman / papa / np).
-- Cette migration y recopie les anciennes colonnes scouts.parent_email_1/2 :
--  - une adresse déjà présente pour le même scout et la même saison (déjà classée papa/maman) n'est pas dupliquée ;
--  - toute autre adresse est ajoutée avec le type « np » (non précisé).
-- Les colonnes parent_email_1/2 ne sont PAS supprimées (sauvegarde, archives) : l'application ne les lit plus que pour les archives.
insert into public.parent_contacts (scout_id, season, parent_name, email, relationship)
select distinct s.id, s.season, 'Parent', lower(trim(x)), 'np'
from public.scouts s
cross join lateral regexp_split_to_table(coalesce(s.parent_email_1, '') || ' ' || coalesce(s.parent_email_2, ''), '[;,\s]+') as x
where s.season is not null
  and x ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
on conflict (scout_id, season, email) do nothing;

-- 20270111_staff_contacts
-- Chefs dans le listing de la communication : leurs parents (maman / papa / NP) sont stockés comme ceux des scouts,
-- y compris pour un co-staffeur qui n'a pas encore de compte. Même permission que parent_contacts (rôle Communication).
create table if not exists public.staff_contacts (
  id uuid primary key default gen_random_uuid(),
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  profile_id uuid references public.profiles(id) on delete set null,
  first_name text not null default '' check (length(first_name) <= 80),
  last_name text not null default '' check (length(last_name) <= 80),
  totem text check (totem is null or length(totem) <= 80),
  email text check (email is null or length(email) <= 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (season, profile_id)
);
create index if not exists staff_contacts_season_idx on public.staff_contacts(season);

alter table public.staff_contacts enable row level security;
alter table public.staff_contacts force row level security;
drop policy if exists "Role permission" on public.staff_contacts;
create policy "Role permission" on public.staff_contacts for all to authenticated
  using ((select private.has_permission('parent_contacts'))) with check ((select private.has_permission('parent_contacts')));
grant select, insert, update, delete on public.staff_contacts to authenticated;
revoke all on public.staff_contacts from anon, public;

-- Un contact parent appartient soit à un scout, soit à un chef.
alter table public.parent_contacts alter column scout_id drop not null;
alter table public.parent_contacts add column if not exists staff_contact_id uuid references public.staff_contacts(id) on delete cascade;
alter table public.parent_contacts drop constraint if exists parent_contacts_owner_check;
alter table public.parent_contacts add constraint parent_contacts_owner_check check ((scout_id is not null) <> (staff_contact_id is not null));
alter table public.parent_contacts drop constraint if exists parent_contacts_staff_unique;
alter table public.parent_contacts add constraint parent_contacts_staff_unique unique (staff_contact_id, season, email);

drop trigger if exists audit_staff_contacts on public.staff_contacts;
create trigger audit_staff_contacts after insert or update or delete on public.staff_contacts for each row execute function private.audit_row();
-- Carnet des membres de staff d'autres sections (nom, totem, téléphone, note libre, ex. « chef Pio 1 »).
-- Données personnelles : lecture et écriture réservées aux chefs, modifications tracées par l'audit (noms de colonnes uniquement).
create table if not exists public.external_staff_contacts (
  id uuid primary key default gen_random_uuid(),
  first_name text not null default '' check (length(first_name) <= 80),
  last_name text not null default '' check (length(last_name) <= 80),
  totem text check (totem is null or length(totem) <= 80),
  phone text check (phone is null or length(phone) <= 40),
  note text check (note is null or length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (length(trim(first_name || last_name)) > 0)
);
alter table public.external_staff_contacts enable row level security;
alter table public.external_staff_contacts force row level security;
drop policy if exists "Chefs manage" on public.external_staff_contacts;
create policy "Chefs manage" on public.external_staff_contacts for all to authenticated
  using ((select private.is_chef())) with check ((select private.is_chef()));
grant select, insert, update, delete on public.external_staff_contacts to authenticated;
revoke all on public.external_staff_contacts from anon, public;
drop trigger if exists audit_external_staff_contacts on public.external_staff_contacts;
create trigger audit_external_staff_contacts after insert or update or delete on public.external_staff_contacts for each row execute function private.audit_row();
-- Logo et photo d'en-tête du portail : bucket PRIVÉ (la photo peut montrer des mineurs), lecture réservée aux comptes
-- connectés (URL signées), écriture réservée aux chefs. Images uniquement, 5 Mo max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "branding read" on storage.objects;
create policy "branding read" on storage.objects for select to authenticated using (bucket_id = 'branding');
drop policy if exists "branding chefs insert" on storage.objects;
create policy "branding chefs insert" on storage.objects for insert to authenticated with check (bucket_id = 'branding' and (select private.is_chef()));
drop policy if exists "branding chefs update" on storage.objects;
create policy "branding chefs update" on storage.objects for update to authenticated using (bucket_id = 'branding' and (select private.is_chef())) with check (bucket_id = 'branding' and (select private.is_chef()));
drop policy if exists "branding chefs delete" on storage.objects;
create policy "branding chefs delete" on storage.objects for delete to authenticated using (bucket_id = 'branding' and (select private.is_chef()));
-- Validation des km du défi vélo (autre projet Supabase « Alezan cycling ») depuis ce portail.
-- Droit : permission « cycling_validation » (cochée pour le rôle Site, modifiable par un Web developer).
-- L'Edge Function du site vélo appelle cycling_validator() avec le jeton de l'utilisateur pour vérifier ce droit.
alter table public.role_permissions drop constraint if exists role_permissions_permission_check;
alter table public.role_permissions add constraint role_permissions_permission_check
  check (permission in ('parent_contacts','attendance','cycling_validation'));

insert into public.role_permissions (role_id, permission)
select id, 'cycling_validation' from public.staff_roles where slug = 'site'
on conflict do nothing;

create or replace function public.cycling_validator()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'allowed', private.has_permission('cycling_validation'),
    'label', coalesce((select nullif(trim(coalesce(display_name, '') || case when coalesce(totem, '') <> '' then ' (' || totem || ')' else '' end), '')
                       from public.profiles where id = (select auth.uid())), 'Staff')
  );
$$;
revoke all on function public.cycling_validator() from public, anon;
grant execute on function public.cycling_validator() to authenticated;

-- Photos de profil des chefs : bucket privé, visible des chefs approuvés uniquement.
-- Chacun ne peut envoyer que dans son propre dossier (<id du profil>/<horodatage>.jpg).
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[0-9]{10,16}\.jpg$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars chefs read" on storage.objects;
create policy "avatars chefs read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_chef()));
drop policy if exists "avatars own insert" on storage.objects;
create policy "avatars own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (select private.is_chef()) and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Suppression par la personne elle-même, ou par un Web developer quand un chef quitte le staff.
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_web_developer())));

-- Échéance liée à un événement : « faire X, une semaine avant la Semaine vélo ».
-- La date suit l'événement quand il est déplacé. Un modèle annuel retrouve l'événement de l'année par son nom.
alter table public.tasks add column if not exists event_id uuid references public.calendar_events(id) on delete set null;
alter table public.tasks add column if not exists event_offset_days integer not null default 0;
alter table public.tasks drop constraint if exists tasks_event_offset_days_check;
alter table public.tasks add constraint tasks_event_offset_days_check check (event_offset_days between 0 and 365);
create index if not exists tasks_event_idx on public.tasks (event_id) where event_id is not null;
alter table public.task_templates add column if not exists event_title text;
alter table public.task_templates add column if not exists event_offset_days integer not null default 0;
alter table public.task_templates drop constraint if exists task_templates_event_offset_days_check;
alter table public.task_templates add constraint task_templates_event_offset_days_check check (event_offset_days between 0 and 365);

-- Même événement d'une année à l'autre : casse, espaces, ponctuation, emojis et année (20xx) ignorés.
-- Même règle que eventKey() dans src/lib/task-event.js.
create or replace function private.event_key(p_title text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(lower(coalesce(p_title, '')), '20[0-9][0-9]', '', 'g'), '[^a-z0-9àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ]+', '', 'g');
$$;

-- Droits du propriétaire : celui qui déplace un événement n'a pas forcément le droit de modifier chaque tâche liée.
create or replace function private.sync_event_tasks()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_start integer;
begin
  if tg_op = 'UPDATE' then
    update public.tasks set due_date = new.starts_at - event_offset_days
      where event_id = new.id and status <> 'done' and due_date is distinct from new.starts_at - event_offset_days;
  end if;
  -- Seules les tâches annuelles sans date attendent leur événement : une date choisie à la main est gardée.
  -- Un événement personnel ne fixe jamais la date d'une tâche annuelle du staff.
  if cardinality(coalesce(new.audience_ids, '{}')) = 0 and private.event_key(new.title) <> '' then
    v_start := extract(year from new.starts_at)::integer - case when extract(month from new.starts_at) >= 8 then 0 else 1 end;
    update public.tasks t set event_id = new.id, event_offset_days = tpl.event_offset_days, due_date = new.starts_at - tpl.event_offset_days
      from public.task_templates tpl
      where t.recurring_template_id = tpl.id and t.event_id is null and t.due_date is null and t.status <> 'done' and tpl.event_title is not null
        and t.season = v_start || '-' || (v_start + 1) and private.event_key(tpl.event_title) = private.event_key(new.title);
  end if;
  return null;
end;
$$;
revoke all on function private.event_key(text), private.sync_event_tasks() from public, anon;
drop trigger if exists calendar_events_sync_tasks on public.calendar_events;
create trigger calendar_events_sync_tasks after insert or update of starts_at, title, audience_ids on public.calendar_events
  for each row execute function private.sync_event_tasks();
