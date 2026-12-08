-- The workbook uses "Staff" as a team-wide bucket, not a person role.
insert into public.staff_roles (name) values ('Staff') on conflict (name) do nothing;

insert into public.task_templates (source_key, title, role_id, due_month, due_day, schedule_hint, priority)
select v.source_key, v.title, r.id, v.due_month, v.due_day, v.schedule_hint, 'normal'
from (values
  ('alezan-template-09','Groupe Whatsapp 4e','Staff',9,1,'Septembre'),
  ('alezan-template-10','Canal Whatsapp','Staff',9,1,'Septembre')
) as v(source_key,title,role_name,due_month,due_day,schedule_hint)
join public.staff_roles r on r.name=v.role_name
on conflict (source_key) do update set title=excluded.title, role_id=excluded.role_id,
  due_month=excluded.due_month, due_day=excluded.due_day, schedule_hint=excluded.schedule_hint,
  active=true;
