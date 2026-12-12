-- Horaires visibles par les scouts : un événement peut être « partagé aux scouts » avec uniquement
-- son type, sa date, son heure, son lieu et une note. Page publique protégée par un lien secret
-- (aucune connexion), révocable en le régénérant. Aucune donnée personnelle n'est exposée.

alter table public.calendar_events
  add column if not exists scout_visible boolean not null default false,
  add column if not exists scout_kind text,
  add column if not exists scout_note text;

alter table public.calendar_events drop constraint if exists calendar_events_scout_share_valid;
alter table public.calendar_events add constraint calendar_events_scout_share_valid check (
  (not scout_visible or (scout_kind is not null and length(btrim(scout_kind)) between 1 and 40 and cardinality(audience_ids) = 0))
  and (scout_note is null or length(scout_note) <= 1500)
);

create table if not exists public.scout_share (
  id boolean primary key default true check (id),
  token text not null unique,
  rotated_at timestamptz not null default now()
);
alter table public.scout_share enable row level security;
alter table public.scout_share force row level security;
revoke all on public.scout_share from anon, authenticated, public;

create or replace function public.get_scout_share_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select token into t from public.scout_share;
  if t is null then
    insert into public.scout_share(token) values (private.new_feed_token()) returning token into t;
  end if;
  return t;
end $$;

create or replace function public.rotate_scout_share_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := private.new_feed_token();
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  insert into public.scout_share(id, token) values (true, t)
  on conflict (id) do update set token = excluded.token, rotated_at = now();
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'scout_share', 'rotate');
  return t;
end $$;

-- Lecture publique : uniquement type, dates, heures, lieu, note ; uniquement à partir d'aujourd'hui.
create or replace function public.scout_schedule(p_token text)
returns table (kind text, starts_at date, ends_at date, starts_time time, ends_time time, all_day boolean, location text, note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 32
     or not exists (select 1 from public.scout_share s where s.token = p_token) then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  return query
    select e.scout_kind, e.starts_at, coalesce(e.ends_at, e.starts_at), e.starts_time, e.ends_time, e.all_day,
           nullif(btrim(e.location), ''), nullif(btrim(e.scout_note), '')
    from public.calendar_events e
    where e.scout_visible and cardinality(e.audience_ids) = 0
      and coalesce(e.ends_at, e.starts_at) >= current_date - 1
    order by e.starts_at, e.starts_time nulls first;
end $$;

revoke all on function public.get_scout_share_token(), public.rotate_scout_share_token(), public.scout_schedule(text) from public;
revoke execute on function public.get_scout_share_token(), public.rotate_scout_share_token(), public.get_calendar_feed_token(), public.rotate_calendar_feed_token() from anon;
grant execute on function public.get_scout_share_token(), public.rotate_scout_share_token() to authenticated;
grant execute on function public.scout_schedule(text) to anon, authenticated;
