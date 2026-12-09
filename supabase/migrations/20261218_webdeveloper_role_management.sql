-- Private grants for the Web developer tab. Provision through SQL only.
create table if not exists public.web_developers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null
);
alter table public.web_developers enable row level security;
alter table public.web_developers force row level security;
revoke all on public.web_developers from anon, public;
grant select on public.web_developers to authenticated;
drop policy if exists "Users can read own web developer grant" on public.web_developers;
create policy "Users can read own web developer grant" on public.web_developers
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function private.is_web_developer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.web_developers where user_id = (select auth.uid()));
$$;
revoke all on function private.is_web_developer() from public, anon;
grant execute on function private.is_web_developer() to authenticated;

create or replace function private.can_manage_role(target_role_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1
    from public.role_assignments a
    join public.profiles p on p.staff_member_id = a.staff_member_id
    where p.id = (select auth.uid())
      and a.role_id = target_role_id
      and a.season = case
        when extract(month from current_date) >= 8 then
          (extract(year from current_date)::int)::text || '-' || (extract(year from current_date)::int + 1)::text
        else
          (extract(year from current_date)::int - 1)::text || '-' || (extract(year from current_date)::int)::text
      end
  );
$$;
revoke all on function private.can_manage_role(uuid) from public, anon;
grant execute on function private.can_manage_role(uuid) to authenticated;

-- A role's current owners and Web developers may edit its description and archive it.
drop policy if exists "Chefs only" on public.staff_roles;
drop policy if exists "Chefs can read roles" on public.staff_roles;
drop policy if exists "Chefs can create roles" on public.staff_roles;
drop policy if exists "Role managers can update roles" on public.staff_roles;
drop policy if exists "Role managers can delete roles" on public.staff_roles;
create policy "Chefs can read roles" on public.staff_roles for select to authenticated using (private.is_chef());
create policy "Chefs can create roles" on public.staff_roles for insert to authenticated with check (private.is_chef());
create policy "Role managers can update roles" on public.staff_roles for update to authenticated using (private.is_chef() and private.can_manage_role(id)) with check (private.is_chef() and private.can_manage_role(id));
create policy "Role managers can delete roles" on public.staff_roles for delete to authenticated using (private.is_chef() and private.can_manage_role(id));

-- Role owners can create and maintain unique and annual tasks for their role.
drop policy if exists "Chefs only" on public.tasks;
drop policy if exists "Chefs can read tasks" on public.tasks;
drop policy if exists "Role managers can add tasks" on public.tasks;
drop policy if exists "Role managers can update tasks" on public.tasks;
drop policy if exists "Role managers can delete tasks" on public.tasks;
create policy "Chefs can read tasks" on public.tasks for select to authenticated using (private.is_chef());
create policy "Role managers can add tasks" on public.tasks for insert to authenticated
  with check (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)));
create policy "Role managers can update tasks" on public.tasks for update to authenticated
  using (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)))
  with check (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)));
create policy "Role managers can delete tasks" on public.tasks for delete to authenticated
  using (private.is_chef() and ((role_id is null) or private.can_manage_role(role_id)));

-- Annual templates follow the same role ownership rule.
drop policy if exists "Chefs only" on public.task_templates;
drop policy if exists "Chefs can read task templates" on public.task_templates;
drop policy if exists "Role managers can add task templates" on public.task_templates;
drop policy if exists "Role managers can update task templates" on public.task_templates;
drop policy if exists "Role managers can delete task templates" on public.task_templates;
create policy "Chefs can read task templates" on public.task_templates for select to authenticated using (private.is_chef());
create policy "Role managers can add task templates" on public.task_templates for insert to authenticated
  with check (private.is_chef() and private.can_manage_role(role_id));
create policy "Role managers can update task templates" on public.task_templates for update to authenticated
  using (private.is_chef() and private.can_manage_role(role_id)) with check (private.is_chef() and private.can_manage_role(role_id));
create policy "Role managers can delete task templates" on public.task_templates for delete to authenticated
  using (private.is_chef() and private.can_manage_role(role_id));


-- Monthly checklist items inherit the permissions of their parent task's role.
drop policy if exists "Chefs only" on public.task_monthly_todos;
drop policy if exists "Chefs can read monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can add monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can update monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can delete monthly todos" on public.task_monthly_todos;
create policy "Chefs can read monthly todos" on public.task_monthly_todos for select to authenticated using (private.is_chef());
create policy "Role managers can add monthly todos" on public.task_monthly_todos for insert to authenticated
  with check (private.is_chef() and exists (
    select 1 from public.tasks t where t.id = task_id
      and (t.role_id is null or private.can_manage_role(t.role_id))
  ));
create policy "Role managers can update monthly todos" on public.task_monthly_todos for update to authenticated
  using (private.is_chef() and exists (
    select 1 from public.tasks t where t.id = task_id
      and (t.role_id is null or private.can_manage_role(t.role_id))
  ))
  with check (private.is_chef() and exists (
    select 1 from public.tasks t where t.id = task_id
      and (t.role_id is null or private.can_manage_role(t.role_id))
  ));
create policy "Role managers can delete monthly todos" on public.task_monthly_todos for delete to authenticated
  using (private.is_chef() and exists (
    select 1 from public.tasks t where t.id = task_id
      and (t.role_id is null or private.can_manage_role(t.role_id))
  ));
