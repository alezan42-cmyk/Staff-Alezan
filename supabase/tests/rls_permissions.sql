-- Test des règles d'accès (à exécuter dans le SQL Editor Supabase). Tout est annulé à la fin (rollback).
-- Attendu : rows_total = 1, chef_without_permission = 0, chef_with_permission = 1.
-- Remplace :chef_id par l'id d'un compte chef qui n'est pas Web developer (ou supprime-le ci-dessous dans la transaction).
begin;
insert into public.parent_contacts(scout_id, season, parent_name, email)
  select id, (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end))::text
         || '-' || (extract(year from now())::int - (case when extract(month from now()) < 8 then 1 else 0 end) + 1)::text,
         'TEST', 't@example.invalid' from public.scouts limit 1;
create temp table res(step text, n bigint);
grant all on res to authenticated;
insert into res select 'rows_total', count(*) from public.parent_contacts;
delete from public.web_developers where user_id = ':chef_id';
select set_config('request.jwt.claims', '{"sub":":chef_id","role":"authenticated"}', true);
set local role authenticated;
insert into res select 'chef_without_permission', count(*) from public.parent_contacts;
reset role;
insert into public.role_permissions
  select ra.role_id, 'parent_contacts' from public.role_assignments ra
  join public.profiles p on p.staff_member_id = ra.staff_member_id where p.id = ':chef_id' limit 1;
select set_config('request.jwt.claims', '{"sub":":chef_id","role":"authenticated"}', true);
set local role authenticated;
insert into res select 'chef_with_permission', count(*) from public.parent_contacts;
reset role;
select * from res;
rollback;
