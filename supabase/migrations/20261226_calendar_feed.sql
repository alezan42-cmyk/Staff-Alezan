-- Abonnement calendrier (iOS, Google Agenda, Outlook…) : un lien secret et révocable donne accès
-- en lecture seule aux événements via la fonction Edge « calendar-feed ». Le lien ne donne accès
-- à aucune autre donnée. Régénérer le lien invalide l'ancien immédiatement.

create table if not exists public.calendar_feed (
  singleton boolean primary key default true check (singleton),
  token text not null,
  rotated_at timestamptz not null default now(),
  rotated_by uuid references auth.users(id) on delete set null
);
alter table public.calendar_feed enable row level security;
alter table public.calendar_feed force row level security;
revoke all on public.calendar_feed from anon, authenticated, public;
-- Aucune policy : la table n'est lue/écrite que par les fonctions SECURITY DEFINER ci-dessous.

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

-- Lecture publique par jeton (appelée par la fonction Edge avec la clé anon).
-- Jeton invalide : erreur (la fonction Edge répond 404). Jeton valide : uniquement les colonnes utiles
-- à l'agenda, pour les événements des 60 derniers jours et à venir.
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
