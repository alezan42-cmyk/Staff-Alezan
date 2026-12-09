-- One task belongs to a role; each current member tracks their own progress.
create table if not exists public.task_member_progress (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  staff_member_id uuid not null references public.staff_members(id) on delete cascade,
  season text not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(task_id, staff_member_id, season)
);
create index if not exists task_member_progress_member_season_idx
  on public.task_member_progress(staff_member_id, season);

alter table public.task_member_progress enable row level security;
alter table public.task_member_progress force row level security;
revoke all on public.task_member_progress from anon, public;
grant select, insert, update on public.task_member_progress to authenticated;

create or replace function private.can_access_task_progress(target_task_id uuid, target_staff_member_id uuid, target_season text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.staff_seasons ss on ss.staff_member_id = p.staff_member_id and ss.season = target_season
    join public.tasks t on t.id = target_task_id and coalesce(t.season,target_season) = target_season and t.role_id is not null
    join public.staff_roles r on r.id = t.role_id
    where p.id = (select auth.uid()) and p.role = 'chef'
      and p.staff_member_id = target_staff_member_id
      and (
        r.name = 'Staff'
        or exists (select 1 from public.role_assignments a where a.role_id=t.role_id and a.staff_member_id=p.staff_member_id and a.season=target_season)
      )
  );
$$;
revoke all on function private.can_access_task_progress(uuid, uuid, text) from public, anon;
grant execute on function private.can_access_task_progress(uuid, uuid, text) to authenticated;

drop policy if exists "Members read own task progress" on public.task_member_progress;
create policy "Members read own task progress" on public.task_member_progress for select to authenticated
  using (private.can_access_task_progress(task_id, staff_member_id, season));
drop policy if exists "Members add own task progress" on public.task_member_progress;
create policy "Members add own task progress" on public.task_member_progress for insert to authenticated
  with check (private.can_access_task_progress(task_id, staff_member_id, season) and updated_by=(select auth.uid()));
drop policy if exists "Members update own task progress" on public.task_member_progress;
create policy "Members update own task progress" on public.task_member_progress for update to authenticated
  using (private.can_access_task_progress(task_id, staff_member_id, season))
  with check (private.can_access_task_progress(task_id, staff_member_id, season) and updated_by=(select auth.uid()));

-- New yearly tasks have no individual owner. This index makes generation idempotent.
drop index if exists public.tasks_recurring_instance_unique;
create unique index if not exists tasks_recurring_role_instance_unique
  on public.tasks(recurring_template_id, recurring_season)
  where recurring_template_id is not null and recurring_assignee_id is null;
