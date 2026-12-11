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
