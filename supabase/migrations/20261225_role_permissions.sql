-- Moindre privilège : les contacts parents et les présences ne sont plus visibles par tous les chefs,
-- mais par les chefs inscrits cette saison à un rôle qui porte la permission, et par les Web developers.
-- Dépend de 20261223_role_slug.sql.

create table if not exists public.role_permissions (
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  permission text not null check (permission in ('parent_contacts','attendance')),
  primary key (role_id, permission)
);
alter table public.role_permissions enable row level security;
alter table public.role_permissions force row level security;
revoke all on public.role_permissions from anon, public;
grant select, insert, delete on public.role_permissions to authenticated;

create or replace function private.is_web_developer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.web_developers where user_id = (select auth.uid()));
$$;

-- Saison courante côté base : de août à juillet (même règle que l'application par défaut).
create or replace function private.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_chef() and (
    private.is_web_developer() or exists (
      select 1
      from public.profiles pr
      join public.role_assignments ra on ra.staff_member_id = pr.staff_member_id
      join public.role_permissions rp on rp.role_id = ra.role_id
      where pr.id = (select auth.uid()) and rp.permission = p
        and ra.season = (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end))::text
                        || '-' || (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) + 1)::text
    )
  );
$$;
revoke all on function private.is_web_developer(), private.has_permission(text) from public, anon;
grant execute on function private.is_web_developer(), private.has_permission(text) to authenticated;

drop policy if exists "Read permissions" on public.role_permissions;
create policy "Read permissions" on public.role_permissions for select to authenticated using (private.is_chef());
drop policy if exists "Web developers manage permissions" on public.role_permissions;
create policy "Web developers manage permissions" on public.role_permissions for insert to authenticated with check (private.is_web_developer());
drop policy if exists "Web developers remove permissions" on public.role_permissions;
create policy "Web developers remove permissions" on public.role_permissions for delete to authenticated using (private.is_web_developer());

-- Valeurs par défaut (modifiables ensuite par un Web developer).
insert into public.role_permissions (role_id, permission)
select id, 'parent_contacts' from public.staff_roles where slug = 'communication'
on conflict do nothing;
insert into public.role_permissions (role_id, permission)
select id, 'attendance' from public.staff_roles where slug = 'presence'
on conflict do nothing;

drop policy if exists "Chefs only" on public.parent_contacts;
create policy "Role permission" on public.parent_contacts for all to authenticated
  using (private.has_permission('parent_contacts')) with check (private.has_permission('parent_contacts'));
drop policy if exists "Chefs only" on public.scout_attendance;
create policy "Role permission" on public.scout_attendance for all to authenticated
  using (private.has_permission('attendance')) with check (private.has_permission('attendance'));
