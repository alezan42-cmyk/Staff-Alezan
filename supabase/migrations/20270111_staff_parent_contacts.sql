-- Parents des chefs (même principe que public.parent_contacts pour les scouts) : maman / papa / np, plusieurs adresses possibles.
-- Un chef avec compte est lié par profile_id ; un chef sans compte (pas encore inscrit) est identifié par person_name / person_totem.
-- Même protection que parent_contacts : permission « parent_contacts » (rôle Communication) et web developers.
create table if not exists public.staff_parent_contacts (
  id uuid primary key default gen_random_uuid(),
  season text not null,
  profile_id uuid references public.profiles(id) on delete cascade,
  person_name text check (person_name is null or length(trim(person_name)) between 1 and 120),
  person_totem text check (person_totem is null or length(person_totem) <= 60),
  parent_name text not null default 'Parent',
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 254),
  relationship text check (relationship is null or relationship in ('papa', 'maman', 'np')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (profile_id is not null or person_name is not null)
);
create unique index if not exists staff_parent_contacts_unique
  on public.staff_parent_contacts (season, coalesce(profile_id::text, lower(person_name)), lower(email));
create index if not exists staff_parent_contacts_season_idx on public.staff_parent_contacts (season);

alter table public.staff_parent_contacts enable row level security;
alter table public.staff_parent_contacts force row level security;
drop policy if exists "Role permission" on public.staff_parent_contacts;
create policy "Role permission" on public.staff_parent_contacts for all to authenticated
  using ((select private.has_permission('parent_contacts'))) with check ((select private.has_permission('parent_contacts')));
grant select, insert, update, delete on public.staff_parent_contacts to authenticated;
revoke all on public.staff_parent_contacts from anon, public;

drop trigger if exists audit_staff_parent_contacts on public.staff_parent_contacts;
create trigger audit_staff_parent_contacts after insert or update or delete on public.staff_parent_contacts
  for each row execute function private.audit_row();
