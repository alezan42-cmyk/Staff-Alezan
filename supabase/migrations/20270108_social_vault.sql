-- 1) Correctif : les fonctions de droits utilisaient encore profiles.staff_member_id (colonne supprimée par la fusion des profils).
--    Elles échouaient pour tout chef qui n'est pas web developer. Une personne = une ligne de profiles : on compare avec profiles.id.
create or replace function private.can_manage_role(target_role_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer()
    or exists (select 1 from public.staff_roles r where r.id = target_role_id and r.name = 'Staff' and private.is_chef())
    or (private.is_chef() and exists (
      select 1 from public.role_assignments a
      where a.staff_member_id = (select auth.uid())
        and a.role_id = target_role_id
        and a.season = case
          when extract(month from current_date) >= 8 then
            (extract(year from current_date)::int)::text || '-' || (extract(year from current_date)::int + 1)::text
          else
            (extract(year from current_date)::int - 1)::text || '-' || (extract(year from current_date)::int)::text
        end
    ));
$$;

create or replace function private.can_access_task_progress(target_task_id uuid, target_staff_member_id uuid, target_season text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.staff_seasons ss on ss.staff_member_id = p.id and ss.season = target_season
    join public.tasks t on t.id = target_task_id and coalesce(t.season, target_season) = target_season and t.role_id is not null
    join public.staff_roles r on r.id = t.role_id
    where p.id = (select auth.uid()) and p.role = 'chef'
      and p.id = target_staff_member_id
      and (
        r.name = 'Staff'
        or exists (select 1 from public.role_assignments a where a.role_id = t.role_id and a.staff_member_id = p.id and a.season = target_season)
      )
  );
$$;

create or replace function private.has_permission(p text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    private.is_web_developer() or exists (
      select 1
      from public.role_assignments ra
      join public.role_permissions rp on rp.role_id = ra.role_id
      where ra.staff_member_id = (select auth.uid()) and rp.permission = p
        and ra.season = (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end))::text
                        || '-' || (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) + 1)::text
    )
  );
$$;

-- 2) Coffre des réseaux sociaux. Les identifiants (e-mail, mot de passe, notes) sont chiffrés DANS LE NAVIGATEUR
--    avec une phrase secrète que la base ne voit jamais : même une fuite de la base ne les expose pas.
--    Seuls les responsables du rôle (saison en cours) et le web developer accèdent aux données chiffrées.
create table if not exists public.social_vault_meta (
  role_id uuid primary key references public.staff_roles(id) on delete cascade,
  salt text not null check (length(salt) between 16 and 200),
  verifier text not null check (length(verifier) between 16 and 500),
  iterations int not null check (iterations >= 100000),
  updated_at timestamptz not null default now()
);

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  network text not null check (length(trim(network)) between 1 and 60),
  url text check (url is null or (length(url) <= 500 and url ~* '^https?://')),
  payload text not null check (length(payload) between 16 and 20000),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists social_accounts_role_idx on public.social_accounts(role_id);

do $$
declare t text;
begin
  foreach t in array array['social_vault_meta', 'social_accounts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "Role managers" on public.%I', t);
    execute format('create policy "Role managers" on public.%I for all to authenticated using ((select private.can_manage_role(role_id))) with check ((select private.can_manage_role(role_id)))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;

-- Changement de phrase secrète : tout est rechiffré côté navigateur, puis remplacé en une seule transaction.
create or replace function public.rotate_social_vault(p_role uuid, p_salt text, p_verifier text, p_iterations int, p_accounts jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_expected int; v_done int;
begin
  if not private.can_manage_role(p_role) then raise exception 'Accès refusé'; end if;
  if jsonb_typeof(p_accounts) <> 'array' then raise exception 'Liste invalide'; end if;
  select count(*) into v_expected from public.social_accounts where role_id = p_role;
  if v_expected <> jsonb_array_length(p_accounts) then raise exception 'Le coffre a changé : recharge la page puis recommence.'; end if;
  update public.social_accounts a set payload = x.payload, updated_at = now()
    from jsonb_to_recordset(p_accounts) as x(id uuid, payload text)
    where a.id = x.id and a.role_id = p_role;
  get diagnostics v_done = row_count;
  if v_done <> v_expected then raise exception 'Mise à jour incomplète, rien n’a été modifié.'; end if;
  update public.social_vault_meta set salt = p_salt, verifier = p_verifier, iterations = p_iterations, updated_at = now() where role_id = p_role;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'social_vault_meta', p_role::text);
end $$;
revoke all on function public.rotate_social_vault(uuid, text, text, int, jsonb) from public, anon;
grant execute on function public.rotate_social_vault(uuid, text, text, int, jsonb) to authenticated;
