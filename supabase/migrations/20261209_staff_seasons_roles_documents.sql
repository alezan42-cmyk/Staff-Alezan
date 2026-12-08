-- Seasonal membership, role workspaces and the shared document register.
alter table public.tasks add column if not exists season text;
alter table public.task_templates add column if not exists source_key text;
alter table public.task_templates add column if not exists schedule_hint text;
create unique index if not exists task_templates_source_key_unique on public.task_templates(source_key);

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

alter table public.staff_seasons enable row level security;
alter table public.role_workspaces enable row level security;
alter table public.role_notes enable row level security;
alter table public.staff_documents enable row level security;

drop policy if exists "Chefs only" on public.staff_seasons;
create policy "Chefs only" on public.staff_seasons for all to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs only" on public.role_workspaces;
create policy "Chefs only" on public.role_workspaces for all to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs can read role notes" on public.role_notes;
create policy "Chefs can read role notes" on public.role_notes for select to authenticated using (private.is_chef());
drop policy if exists "Chefs can add role notes" on public.role_notes;
create policy "Chefs can add role notes" on public.role_notes for insert to authenticated with check (private.is_chef() and author_id = (select auth.uid()));
drop policy if exists "Chefs only" on public.staff_documents;
create policy "Chefs only" on public.staff_documents for all to authenticated using (private.is_chef()) with check (private.is_chef());

grant select, insert, update, delete on public.staff_seasons, public.role_workspaces, public.staff_documents to authenticated;
grant select, insert on public.role_notes to authenticated;

-- Imported TODO entries belong to Alezan 2026-2027. Do not alter their progress.
update public.tasks set season='2026-2027' where source_key like 'alezan-task-%' and season is null;

-- Annual task models from the source workbook's "Tâches" sheet.
insert into public.staff_roles (name) values ('Staff') on conflict (name) do nothing;
insert into public.task_templates (source_key, title, role_id, due_month, due_day, schedule_hint, priority)
select v.source_key, v.title, r.id, v.due_month, v.due_day, v.schedule_hint, 'normal'
from (values
  ('alezan-template-01','T-shirt orange 24h','Vêtements',2,1,'Début février'),
  ('alezan-template-02','Vêtement de staff','Vêtements',null,null,null),
  ('alezan-template-03','Vêtement de vélo (+form)','Vêtements',null,null,null),
  ('alezan-template-04','Pré-Inscription 24h','24h',10,1,'Début octobre'),
  ('alezan-template-05','Listing 24h','24h',10,1,'Octobre'),
  ('alezan-template-06','Contacter les pio pour vente','24h',10,1,'Début octobre'),
  ('alezan-template-07','Inscription 24h','24h',11,1,'Début novembre'),
  ('alezan-template-08','Organiser réunion staff fin février','24h',2,15,'Mi-février'),
  ('alezan-template-09','Groupe Whatsapp 4e','Staff',9,1,'Septembre'),
  ('alezan-template-10','Canal Whatsapp','Staff',9,1,'Septembre'),
  ('alezan-template-11','Malle Intendance : nettoyage + checklist','Intendance',6,1,'Juin - avant le camp')
) as v(source_key,title,role_name,due_month,due_day,schedule_hint)
join public.staff_roles r on r.name=v.role_name
on conflict (source_key) do update set title=excluded.title, role_id=excluded.role_id,
  due_month=excluded.due_month, due_day=excluded.due_day, schedule_hint=excluded.schedule_hint,
  active=true;
