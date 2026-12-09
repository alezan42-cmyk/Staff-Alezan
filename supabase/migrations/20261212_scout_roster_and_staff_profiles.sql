-- Staff profile information and the yearly scout/patrol roster.
alter table public.staff_members add column if not exists first_name text;
alter table public.staff_members add column if not exists last_name text;
alter table public.staff_members add column if not exists birth_date date;
update public.staff_members
set first_name = coalesce(first_name, split_part(name, ' ', 1)),
    last_name = coalesce(last_name, nullif(substr(name, length(split_part(name, ' ', 1)) + 2), ''))
where first_name is null or last_name is null;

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
alter table public.patrols enable row level security;
alter table public.scouts enable row level security;
drop policy if exists "Chefs only" on public.patrols;
create policy "Chefs only" on public.patrols for all to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs only" on public.scouts;
create policy "Chefs only" on public.scouts for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.patrols, public.scouts to authenticated;
