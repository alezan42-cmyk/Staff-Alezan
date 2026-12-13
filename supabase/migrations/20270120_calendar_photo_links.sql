-- Album photo lié à un événement du calendrier : le lien apparaît dans le calendrier des chefs et dans l'agenda des scouts.
-- chef_only : album jamais diffusé aux scouts (un album chefs uniquement ne peut pas être lié à un événement).
alter table public.photo_albums add column if not exists event_id uuid references public.calendar_events(id) on delete set null;
alter table public.photo_albums add column if not exists chef_only boolean not null default false;
alter table public.photo_albums add constraint photo_albums_chef_only_unlinked check (not (chef_only and event_id is not null));
create index if not exists photo_albums_event_idx on public.photo_albums(event_id) where event_id is not null;

-- Calendrier des chefs : mêmes colonnes que calendar_feed_events + le lien de l'album.
create or replace function public.calendar_feed_events_v2(p_token text)
returns table (id uuid, title text, starts_at date, ends_at date, starts_time time, ends_time time,
               all_day boolean, location text, notes text, file_name text, file_url text, responsible_names text[], photo_url text)
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'invalid_token' using errcode = '28000'; end if;
  select t.user_id into v_user from public.calendar_feed_tokens t
    join public.profiles p on p.id = t.user_id and p.role = 'chef'
    where t.token = p_token;
  if v_user is null then raise exception 'invalid_token' using errcode = '28000'; end if;
  return query
    select e.id, e.title, e.starts_at, e.ends_at, e.starts_time, e.ends_time, e.all_day, e.location, e.notes,
           e.file_name, e.file_url, e.responsible_names,
           (select a.url from public.photo_albums a where a.event_id = e.id and a.url is not null order by a.created_at limit 1)
    from public.calendar_events e
    where coalesce(e.ends_at, e.starts_at) >= current_date - 60
      and (cardinality(e.audience_ids) = 0 or v_user = any (e.audience_ids) or e.created_by = v_user)
    order by e.starts_at, e.starts_time;
end $$;
revoke all on function public.calendar_feed_events_v2(text) from public;
grant execute on function public.calendar_feed_events_v2(text) to anon, authenticated;

-- Agenda des scouts : même lecture limitée + le lien de l'album (jamais un album « chefs uniquement »).
create or replace function public.scout_schedule_feed_v2(p_token text, p_days_back int default 60)
returns table (uid text, kind text, starts_at date, ends_at date, starts_time time, ends_time time, all_day boolean, location text, note text, photo_url text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 32
     or not exists (select 1 from public.scout_share s where s.token = p_token) then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  return query
    select md5('scout:' || e.id::text),
           e.scout_kind, e.starts_at, coalesce(e.ends_at, e.starts_at), e.starts_time, e.ends_time, e.all_day,
           nullif(btrim(e.location), ''), nullif(btrim(e.scout_note), ''),
           (select a.url from public.photo_albums a where a.event_id = e.id and a.url is not null and not a.chef_only order by a.created_at limit 1)
    from public.calendar_events e
    where e.scout_visible and cardinality(e.audience_ids) = 0
      and coalesce(e.ends_at, e.starts_at) >= current_date - least(greatest(coalesce(p_days_back, 60), 0), 90)
    order by e.starts_at, e.starts_time nulls first;
end $$;
revoke all on function public.scout_schedule_feed_v2(text, int) from public;
grant execute on function public.scout_schedule_feed_v2(text, int) to anon, authenticated;
