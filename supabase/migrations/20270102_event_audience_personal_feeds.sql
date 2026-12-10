-- 1) Audience d'un événement : tout le staff (par défaut, liste vide) ou une ou plusieurs personnes précises.
-- 2) Abonnement calendrier personnel : un lien secret par personne (au lieu d'un lien unique partagé).
-- Un événement personnel n'est visible que par les personnes ciblées et par son créateur (règle appliquée par la base).

alter table public.calendar_events add column if not exists audience_ids uuid[] not null default '{}';

create or replace function private.can_see_event(p_audience uuid[], p_created_by uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    coalesce(cardinality(p_audience), 0) = 0
    or (select auth.uid()) = any (p_audience)
    or p_created_by = (select auth.uid())
  );
$$;

drop policy if exists "Chefs only" on public.calendar_events;
drop policy if exists "Chefs read visible events" on public.calendar_events;
drop policy if exists "Chefs create events" on public.calendar_events;
drop policy if exists "Chefs update visible events" on public.calendar_events;
drop policy if exists "Chefs delete visible events" on public.calendar_events;
create policy "Chefs read visible events" on public.calendar_events for select to authenticated
  using (private.can_see_event(audience_ids, created_by));
create policy "Chefs create events" on public.calendar_events for insert to authenticated
  with check (private.is_chef());
create policy "Chefs update visible events" on public.calendar_events for update to authenticated
  using (private.can_see_event(audience_ids, created_by)) with check (private.is_chef());
create policy "Chefs delete visible events" on public.calendar_events for delete to authenticated
  using (private.can_see_event(audience_ids, created_by));

-- Liens d'abonnement personnels : supprimés avec le compte, inopérants si la personne n'est plus chef.
create table if not exists public.calendar_feed_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique,
  rotated_at timestamptz not null default now()
);
alter table public.calendar_feed_tokens enable row level security;
alter table public.calendar_feed_tokens force row level security;
revoke all on public.calendar_feed_tokens from anon, authenticated, public;

create or replace function public.get_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select token into t from public.calendar_feed_tokens where user_id = (select auth.uid());
  if t is null then
    insert into public.calendar_feed_tokens(user_id, token) values ((select auth.uid()), private.new_feed_token())
    returning token into t;
  end if;
  return t;
end $$;

create or replace function public.rotate_calendar_feed_token() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := private.new_feed_token();
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  insert into public.calendar_feed_tokens(user_id, token) values ((select auth.uid()), t)
  on conflict (user_id) do update set token = excluded.token, rotated_at = now();
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'calendar_feed_tokens', 'rotate');
  return t;
end $$;

create or replace function public.calendar_feed_events(p_token text)
returns table (id uuid, title text, starts_at date, ends_at date, starts_time time, ends_time time,
               all_day boolean, location text, notes text, file_name text, file_url text, responsible_names text[])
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
           e.file_name, e.file_url, e.responsible_names
    from public.calendar_events e
    where coalesce(e.ends_at, e.starts_at) >= current_date - 60
      and (cardinality(e.audience_ids) = 0 or v_user = any (e.audience_ids) or e.created_by = v_user)
    order by e.starts_at, e.starts_time;
end $$;

drop table if exists public.calendar_feed;
revoke all on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token(), public.calendar_feed_events(text) from public;
grant execute on function public.get_calendar_feed_token(), public.rotate_calendar_feed_token() to authenticated;
grant execute on function public.calendar_feed_events(text) to anon, authenticated;
