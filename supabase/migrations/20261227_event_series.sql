-- Événements répétés : un identifiant de série permet de modifier / supprimer « cet événement et les suivants ».
-- Migration additive : aucune donnée existante n'est modifiée.
alter table public.calendar_events add column if not exists series_id uuid;
create index if not exists calendar_events_series_idx on public.calendar_events (series_id, starts_at) where series_id is not null;
