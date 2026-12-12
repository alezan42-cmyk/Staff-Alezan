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
