-- Restore spreadsheet-style assignments: one task can target roles and people.

create or replace function private.can_manage_role(target_role_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer()
    or exists (
      select 1 from public.staff_roles r
      where r.id=target_role_id and r.name='Staff' and private.is_chef()
    )
    or exists (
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
        select 1 from public.profiles p join public.staff_members m on m.id=p.staff_member_id
        where p.id=(select auth.uid()) and p.role='chef' and (
          lower(trim(m.name)) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or lower(trim(coalesce(m.totem,''))) = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.team,''), ',') as token))
          or 'staff' = any(array(select lower(trim(token)) from regexp_split_to_table(coalesce(t.assignee,''), ',') as token))
        )
      )
    )
  );
$$;
revoke all on function private.can_manage_task(uuid) from public, anon;
grant execute on function private.can_manage_task(uuid) to authenticated;

drop policy if exists "Role managers can update tasks" on public.tasks;
drop policy if exists "Assigned chefs can update tasks" on public.tasks;
create policy "Assigned chefs can update tasks" on public.tasks for update to authenticated
  using (private.is_chef() and private.can_manage_task(id))
  with check (private.is_chef() and private.can_manage_task(id));

drop policy if exists "Role managers can add monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can update monthly todos" on public.task_monthly_todos;
drop policy if exists "Role managers can delete monthly todos" on public.task_monthly_todos;
create policy "Role managers can add monthly todos" on public.task_monthly_todos for insert to authenticated
  with check (private.is_chef() and private.can_manage_task(task_id));
create policy "Role managers can update monthly todos" on public.task_monthly_todos for update to authenticated
  using (private.is_chef() and private.can_manage_task(task_id))
  with check (private.is_chef() and private.can_manage_task(task_id));
create policy "Role managers can delete monthly todos" on public.task_monthly_todos for delete to authenticated
  using (private.is_chef() and private.can_manage_task(task_id));
