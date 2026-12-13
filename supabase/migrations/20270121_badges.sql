-- Badges (rôle Badges) : choix du badge personnel et vote pour le badge de patrouille (réponses du formulaire),
-- badge retenu par patrouille, et actions réalisées par scout (avec leurs degrés).
-- Le catalogue des badges et de leurs actions vit dans l'application (src/config/badges.catalog.js), pas en base :
-- il change d'une année à l'autre sans migration. Données de mineurs : réservées aux chefs, supprimées avec la fiche du scout.

create table if not exists public.badge_choices (
  scout_id uuid not null references public.scouts(id) on delete cascade,
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  personal_badge text check (personal_badge is null or length(personal_badge) <= 40),
  patrol_vote text check (patrol_vote is null or length(patrol_vote) <= 40),
  updated_at timestamptz not null default now(),
  primary key (scout_id, season)
);

create table if not exists public.badge_patrol_choices (
  patrol_id uuid not null references public.patrols(id) on delete cascade,
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  badge text not null check (length(badge) between 1 and 40),
  updated_at timestamptz not null default now(),
  primary key (patrol_id, season)
);

create table if not exists public.badge_actions (
  scout_id uuid not null references public.scouts(id) on delete cascade,
  season text not null check (season ~ '^\d{4}-\d{4}$'),
  badge text not null check (length(badge) between 1 and 40),
  action_key text not null check (length(action_key) between 1 and 60),
  label text check (label is null or length(label) <= 300),
  degrees int not null check (degrees between 1 and 360),
  done_on date not null default current_date,
  primary key (scout_id, season, badge, action_key)
);

do $$
declare t text;
begin
  foreach t in array array['badge_choices','badge_patrol_choices','badge_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated, anon', t);
  end loop;
end $$;

-- Droit d'accès : les badges font partie de l'export d'un scout.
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
    'badge_choices', coalesce((select jsonb_agg(to_jsonb(b)) from public.badge_choices b where b.scout_id = s.id), '[]'),
    'badge_actions', coalesce((select jsonb_agg(to_jsonb(b)) from public.badge_actions b where b.scout_id = s.id), '[]'),
    'exported_at', now()
  ) into result from public.scouts s where s.id = p_scout_id;
  if result is null then raise exception 'Scout introuvable'; end if;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'export', 'scouts', p_scout_id::text);
  return result;
end $$;
