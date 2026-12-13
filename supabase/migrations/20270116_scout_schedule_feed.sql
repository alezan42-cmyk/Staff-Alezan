-- Abonnement agenda pour les scouts : même lecture publique limitée que la page « horaires »,
-- avec un identifiant opaque (hash de l'id) pour que les agendas gardent des événements stables
-- et une fenêtre d'historique réglable (bornée à 90 jours). Aucune donnée personnelle.
create or replace function public.scout_schedule_feed(p_token text, p_days_back int default 60)
returns table (uid text, kind text, starts_at date, ends_at date, starts_time time, ends_time time, all_day boolean, location text, note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 32
     or not exists (select 1 from public.scout_share s where s.token = p_token) then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  return query
    select md5('scout:' || e.id::text),
           e.scout_kind, e.starts_at, coalesce(e.ends_at, e.starts_at), e.starts_time, e.ends_time, e.all_day,
           nullif(btrim(e.location), ''), nullif(btrim(e.scout_note), '')
    from public.calendar_events e
    where e.scout_visible and cardinality(e.audience_ids) = 0
      and coalesce(e.ends_at, e.starts_at) >= current_date - least(greatest(coalesce(p_days_back, 60), 0), 90)
    order by e.starts_at, e.starts_time nulls first;
end $$;
revoke all on function public.scout_schedule_feed(text, int) from public;
grant execute on function public.scout_schedule_feed(text, int) to anon, authenticated;
