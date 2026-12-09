-- Reversible scout promotions, annual patrol leaders, scout contacts and role note management.
alter table public.scouts add column if not exists scout_phone text;
alter table public.scouts add column if not exists contact_1 text;
alter table public.scouts add column if not exists contact_2 text;
update public.scouts set scout_phone = contact where scout_phone is null and contact is not null;

create table if not exists public.scout_year_changes (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  scout_id uuid not null references public.scouts(id) on delete cascade,
  previous_season text not null,
  previous_year_group text,
  next_season text not null,
  next_year_group text,
  change_type text not null check (change_type in ('promotion','correction')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);
create index if not exists scout_year_changes_batch_idx on public.scout_year_changes(batch_id, created_at desc);
alter table public.scout_year_changes enable row level security;
drop policy if exists "Chefs only" on public.scout_year_changes;
create policy "Chefs only" on public.scout_year_changes for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.scout_year_changes to authenticated;

create table if not exists public.patrol_leaders (
  patrol_id uuid not null references public.patrols(id) on delete cascade,
  season text not null,
  staff_member_id uuid references public.staff_members(id) on delete set null,
  primary key (patrol_id, season)
);
alter table public.patrol_leaders enable row level security;
drop policy if exists "Chefs only" on public.patrol_leaders;
create policy "Chefs only" on public.patrol_leaders for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.patrol_leaders to authenticated;

alter table public.role_notes add column if not exists position integer not null default 0;
with ordered as (
  select id, row_number() over(partition by role_id, season order by created_at desc, id) - 1 as pos
  from public.role_notes
)
update public.role_notes n set position = ordered.pos from ordered where ordered.id = n.id;
drop policy if exists "Chefs can update role notes" on public.role_notes;
create policy "Chefs can update role notes" on public.role_notes for update to authenticated using (private.is_chef()) with check (private.is_chef());
drop policy if exists "Chefs can delete role notes" on public.role_notes;
create policy "Chefs can delete role notes" on public.role_notes for delete to authenticated using (private.is_chef());
grant update, delete on public.role_notes to authenticated;

alter table public.staff_roles add column if not exists is_active boolean not null default true;
alter table public.staff_documents add column if not exists scout_id uuid references public.scouts(id) on delete set null;
alter table public.scout_lists add column if not exists roster_scout_id uuid references public.scouts(id) on delete set null;

-- Merge the duplicate vélo role into the canonical 24h role, retaining history and links.
do $$
declare target_id uuid; source_id uuid;
begin
  select id into target_id from public.staff_roles where lower(name) = '24h' limit 1;
  select id into source_id from public.staff_roles where lower(name) = '24h vélo' limit 1;
  if target_id is not null and source_id is not null and target_id <> source_id then
    insert into public.role_assignments(role_id, staff_member_id, season)
      select target_id, staff_member_id, season from public.role_assignments where role_id=source_id
      on conflict (role_id, staff_member_id, season) do nothing;
    delete from public.role_assignments where role_id=source_id;
    update public.tasks set role_id=target_id where role_id=source_id;
    update public.task_templates set role_id=target_id where role_id=source_id;
    update public.staff_documents set role_id=target_id where role_id=source_id;
    update public.role_notes set role_id=target_id where role_id=source_id;
    delete from public.role_workspaces old where old.role_id=source_id and exists (
      select 1 from public.role_workspaces keep where keep.role_id=target_id and keep.season=old.season
    );
    update public.role_workspaces set role_id=target_id where role_id=source_id;
    update public.staff_roles set is_active=false where id=source_id;
  end if;
end $$;

-- Correct the mistaken 2027-2028 numeric promotion from the uploaded 2027 workbook.
-- Keep an audit trail so the restoration remains explicit and verifiable.
do $$
declare batch uuid := gen_random_uuid();
begin
  insert into public.scout_year_changes(batch_id, scout_id, previous_season, previous_year_group,
    next_season, next_year_group, change_type, reversed_at)
  select batch, id, '2026-2027', case year_group
      when 'ECLAI-2' then 'ECLAI-1'
      when 'ECLAI-3' then 'ECLAI-2'
      when 'ECLAI-4' then 'ECLAI-3'
      when 'ECLAI-5' then 'ECLAI-4'
    end, season, year_group, 'correction', now()
  from public.scouts
  where season='2027-2028' and source_file='Listing Troupe + Pios + Chefs 2027.xlsx'
    and year_group in ('ECLAI-2','ECLAI-3','ECLAI-4','ECLAI-5');

  update public.scouts set
    season='2026-2027',
    year_group=case year_group
      when 'ECLAI-2' then 'ECLAI-1'
      when 'ECLAI-3' then 'ECLAI-2'
      when 'ECLAI-4' then 'ECLAI-3'
      when 'ECLAI-5' then 'ECLAI-4'
    end,
    updated_at=now()
  where season='2027-2028' and source_file='Listing Troupe + Pios + Chefs 2027.xlsx'
    and year_group in ('ECLAI-2','ECLAI-3','ECLAI-4','ECLAI-5');
end $$;
