-- Albums photo partagés (rôle Photos) : un lien d'album partagé par hike, par camp, un pour l'année et un « chefs uniquement ».
-- La base ne stocke que des liens (https) et des dates : aucune photo. Les liens donnent accès à des photos de mineurs :
-- table réservée aux chefs (RLS). Les types d'album sont du texte libre, réglés dans src/config/staff.config.js.

create table if not exists public.photo_albums (
  id uuid primary key default gen_random_uuid(),
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  kind text not null check (length(trim(kind)) between 1 and 30),
  title text not null check (length(trim(title)) between 1 and 120),
  url text check (url is null or (url ~* '^https://' and length(url) <= 600)),
  event_start date,
  event_end date,
  notes text check (notes is null or length(notes) <= 1000),
  last_added_on date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (event_end is null or event_start is null or event_end >= event_start)
);
create index if not exists photo_albums_season_idx on public.photo_albums(season, kind);

alter table public.photo_albums enable row level security;
alter table public.photo_albums force row level security;
drop policy if exists "Chefs only" on public.photo_albums;
create policy "Chefs only" on public.photo_albums for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()));
grant select, insert, update, delete on public.photo_albums to authenticated;
revoke all on public.photo_albums from anon, public;
revoke truncate, references, trigger on public.photo_albums from authenticated, anon;
