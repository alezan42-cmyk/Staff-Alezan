-- Une personne = un profil (compte). La table « staff_members » (fiches) disparaît :
-- prénom, nom, totem, contact et date de naissance vivent dans public.profiles.
-- Les colonnes staff_member_id des tables de liaison conservent leur nom mais pointent désormais vers profiles(id).
-- Des copies de sauvegarde sont créées dans le schéma privé (non exposé par l'API) : à supprimer une fois la migration validée.

create schema if not exists private;
create table if not exists private.backup_20261210b_staff_members as select * from public.staff_members;
create table if not exists private.backup_20261210b_profiles as select * from public.profiles;
create table if not exists private.backup_20261210b_role_assignments as select * from public.role_assignments;
create table if not exists private.backup_20261210b_staff_seasons as select * from public.staff_seasons;
create table if not exists private.backup_20261210b_patrol_leaders as select * from public.patrol_leaders;
alter table private.backup_20261210b_staff_members enable row level security;
alter table private.backup_20261210b_profiles enable row level security;
alter table private.backup_20261210b_role_assignments enable row level security;
alter table private.backup_20261210b_staff_seasons enable row level security;
alter table private.backup_20261210b_patrol_leaders enable row level security;

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists totem text,
  add column if not exists birth_date date,
  add column if not exists contact text;

update public.profiles p set
  first_name = m.first_name, last_name = m.last_name, totem = m.totem, birth_date = m.birth_date, contact = m.contact,
  display_name = coalesce(nullif(m.name, ''), p.display_name)
from public.staff_members m where m.id = p.staff_member_id;

-- Les références pointent vers l'identifiant du compte (anciennes contraintes retirées d'abord).
alter table public.role_assignments drop constraint role_assignments_staff_member_id_fkey;
alter table public.staff_seasons drop constraint staff_seasons_staff_member_id_fkey;
alter table public.patrol_leaders drop constraint patrol_leaders_staff_member_id_fkey;
alter table public.task_member_progress drop constraint task_member_progress_staff_member_id_fkey;
alter table public.tasks drop constraint tasks_recurring_assignee_id_fkey;

update public.role_assignments x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.staff_seasons x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.patrol_leaders x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.task_member_progress x set staff_member_id = p.id from public.profiles p where p.staff_member_id = x.staff_member_id;
update public.tasks x set recurring_assignee_id = p.id from public.profiles p where p.staff_member_id = x.recurring_assignee_id;

alter table public.role_assignments add constraint role_assignments_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.staff_seasons add constraint staff_seasons_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.patrol_leaders add constraint patrol_leaders_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete set null;
alter table public.task_member_progress add constraint task_member_progress_staff_member_id_fkey foreign key (staff_member_id) references public.profiles(id) on delete cascade;
alter table public.tasks add constraint tasks_recurring_assignee_id_fkey foreign key (recurring_assignee_id) references public.profiles(id) on delete set null;

create or replace function private.can_manage_task(target_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.tasks t
    where t.id=target_task_id and (
      t.role_id is null or private.can_manage_role(t.role_id)
      or exists (
        select 1 from public.staff_roles r
        where private.can_manage_role(r.id)
          and lower(trim(r.name)) = any(array(
            select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token
          ))
      )
      or exists (
        select 1 from public.profiles p
        where p.id=(select auth.uid()) and p.role='chef' and (
          lower(trim(p.display_name)) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or lower(trim(coalesce(p.totem,''))) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
        )
      )
    )
  );
$$;

-- Les modifications de profils sont journalisées (noms de colonnes uniquement, jamais les contenus).
drop trigger if exists audit_staff_members on public.staff_members;
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after insert or update or delete on public.profiles
  for each row execute function private.audit_row();

alter table public.profiles drop column staff_member_id;
drop table public.staff_members;
