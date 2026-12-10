-- RGPD : journal d'audit, export/effacement par personne, purge selon la durée de conservation.
-- Le journal ne stocke JAMAIS le contenu des fiches : seulement qui, quoi, quand et quels champs.

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,           -- insert | update | delete | export | erase | purge
  table_name text,
  row_id text,
  changed_columns text[]
);
create index if not exists audit_log_at_idx on public.audit_log(at desc);
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
revoke all on public.audit_log from anon, public;
grant select on public.audit_log to authenticated;
drop policy if exists "Chefs read audit log" on public.audit_log;
create policy "Chefs read audit log" on public.audit_log for select to authenticated using (private.is_chef());
-- Aucune policy d'écriture : seules les fonctions SECURITY DEFINER ci-dessous écrivent dans le journal.

create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cols text[]; rid text;
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key) into cols from jsonb_each(to_jsonb(new)) n
      where n.value is distinct from (to_jsonb(old) -> n.key) and n.key not in ('updated_at','saved_at');
    if cols is null then return new; end if;
  end if;
  rid := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', '');
  insert into public.audit_log(actor, action, table_name, row_id, changed_columns)
  values ((select auth.uid()), lower(tg_op), tg_table_name, rid, cols);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['scouts','parent_contacts','scout_attendance','scout_year_records','staff_members'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function private.audit_row()', t);
  end loop;
end $$;

-- Droit d'accès / portabilité : toutes les données d'un scout en JSON.
create or replace function public.gdpr_export_scout(p_scout_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  select jsonb_build_object(
    'scout', to_jsonb(s),
    'parent_contacts', coalesce((select jsonb_agg(to_jsonb(p)) from public.parent_contacts p where p.scout_id = s.id), '[]'),
    'year_records', coalesce((select jsonb_agg(to_jsonb(r)) from public.scout_year_records r where r.scout_id = s.id), '[]'),
    'attendance', coalesce((select jsonb_agg(to_jsonb(a)) from public.scout_attendance a where a.scout_id = s.id), '[]'),
    'exported_at', now()
  ) into result from public.scouts s where s.id = p_scout_id;
  if result is null then raise exception 'Scout introuvable'; end if;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'export', 'scouts', p_scout_id::text);
  return result;
end $$;

-- Droit à l'effacement : supprime la fiche et tout ce qui y est rattaché (cascade).
create or replace function public.gdpr_erase_scout(p_scout_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  delete from public.scouts where id = p_scout_id;
  if not found then raise exception 'Scout introuvable'; end if;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'erase', 'scouts', p_scout_id::text);
end $$;

-- Durée de conservation : compte les fiches dont la dernière saison est trop ancienne (p_apply = false)
-- ou les supprime (p_apply = true). Aucune purge automatique : un chef la lance explicitement.
create or replace function public.gdpr_purge_expired(p_retention_years int, p_apply boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare cutoff int; n int;
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  if p_retention_years is null or p_retention_years < 1 then raise exception 'Durée de conservation invalide'; end if;
  cutoff := extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) - p_retention_years;
  if p_apply then
    delete from public.scouts s where (split_part(s.season, '-', 1))::int <= cutoff;
    get diagnostics n = row_count;
    insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'purge', 'scouts', n::text);
  else
    select count(*) into n from public.scouts s where (split_part(s.season, '-', 1))::int <= cutoff;
  end if;
  return n;
end $$;

revoke all on function public.gdpr_export_scout(uuid), public.gdpr_erase_scout(uuid), public.gdpr_purge_expired(int, boolean) from public, anon;
grant execute on function public.gdpr_export_scout(uuid), public.gdpr_erase_scout(uuid), public.gdpr_purge_expired(int, boolean) to authenticated;
