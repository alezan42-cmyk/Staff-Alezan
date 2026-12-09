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
