-- Validation des km du défi vélo (autre projet Supabase « Alezan cycling ») depuis ce portail.
-- Droit : permission « cycling_validation » (cochée pour le rôle Site, modifiable par un Web developer).
-- L'Edge Function du site vélo appelle cycling_validator() avec le jeton de l'utilisateur pour vérifier ce droit.
alter table public.role_permissions drop constraint if exists role_permissions_permission_check;
alter table public.role_permissions add constraint role_permissions_permission_check
  check (permission in ('parent_contacts','attendance','cycling_validation'));

insert into public.role_permissions (role_id, permission)
select id, 'cycling_validation' from public.staff_roles where slug = 'site'
on conflict do nothing;

create or replace function public.cycling_validator()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'allowed', private.has_permission('cycling_validation'),
    'label', coalesce((select nullif(trim(coalesce(display_name, '') || case when coalesce(totem, '') <> '' then ' (' || totem || ')' else '' end), '')
                       from public.profiles where id = (select auth.uid())), 'Staff')
  );
$$;
revoke all on function public.cycling_validator() from public, anon;
grant execute on function public.cycling_validator() to authenticated;
