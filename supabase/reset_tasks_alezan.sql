-- Reset and rebuild the Alezan tasks from TODO Alezan 26-27 - Staff.xlsx.
-- Destructive: removes every task and its monthly checklists, notes, and personal progress.
-- Role templates created by this project are refreshed from the workbook's Tâches sheet.
begin;

insert into public.staff_roles (name) values
  ('Staff'), ('24h'), ('Badges'), ('Calendrier'), ('Centrale - Matos'),
  ('Chef Proxi'), ('Communication'), ('Intendance'), ('Logistique'),
  ('Photos'), ('Présence'), ('Réseau sociaux'), ('Scribe'),
  ('Trésorerie'), ('Vêtements'), ('Actiky'), ('Drive'), ('Site')
on conflict (name) do nothing;

delete from public.tasks;
delete from public.task_templates where source_key like 'alezan-template-%';

insert into public.tasks
  (source_key, title, team, assignee, status, priority, due_date, work_location,
   progress_note, source_link, role_id, season, completed_at, created_by)
select v.source_key, v.title, v.team, v.assignee, v.status, v.priority, v.due_date,
       v.work_location, v.progress_note, v.source_link, role_row.id, '2026-2027',
       case when v.status='done' then '2026-12-08 22:07:00+01'::timestamptz else null end,
       null
from (values
  ('alezan-task-001','Listing 24h - Alezane','24h','Aquila','done','urgent','2026-11-29'::date,'En ligne','Finie le 08/12/2026','410123'),
  ('alezan-task-002','Listing 24h - Alezan','24h','Aquila','done','urgent','2026-11-29'::date,'En ligne','Finie le 08/12/2026','410122'),
  ('alezan-task-003','Faire un excel - TODO','Centrale - Matos','Aquila','done','urgent','2026-12-04'::date,'En ligne','Finie le 08/12/2026','TODO Alezan 26-27'),
  ('alezan-task-004','FInaliser les calendriers','Calendrier','Luwak','done','urgent','2026-12-05'::date,'Sur place','Finie le 08/12/2026',null),
  ('alezan-task-005','Mail pour les badges','Badges','Sajou','done','urgent','2026-12-06'::date,'En ligne','Finie le 08/12/2026',null),
  ('alezan-task-006','Partager le lien du whatsapp à sa patrouille de proxi','Chef Proxi','Staff','doing','urgent','2026-12-06'::date,'En ligne','Avancée le 08/12/2026','Lien whatsapp'),
  ('alezan-task-007','Vêtement Vélo','Vêtements','Asio','doing','normal','2027-03-20'::date,'En ligne','Avancée le 08/12/2026',null),
  ('alezan-task-008','Malle intendance : checklist + nettoyage','Intendance','Aquila, Asio','todo','normal','2027-06-27'::date,'Central','Pas encore commencée',null),
  ('alezan-task-009','Vêtement de staff - faire doc','Vêtements','Asio','doing','normal','2026-12-03'::date,'En ligne','Avancée le 08/12/2026',null),
  ('alezan-task-010','Partager l’horaire du Q2','Chef Proxi, Staff','Staff','todo','urgent','2026-12-31'::date,'Autres','Pas encore commencée',null),
  ('alezan-task-011','Commande T-shirt Orange 24h','Vêtements','Asio','todo','normal','2027-03-20'::date,'En ligne','Pas encore commencée',null),
  ('alezan-task-012','Ranger la centrale (prendre Douc ou Aquila pour aider au tri)','Centrale - Matos','Otsoa, Sajou','todo','normal','2027-02-28'::date,'Central','Pas encore commencée',null),
  ('alezan-task-013','Préparer la réunion 24h - mi-février','24h','Aquila','todo','normal','2027-02-07'::date,'En ligne','Pas encore commencée',null),
  ('alezan-task-014','Gestion du drive','Drive','Aquila, Gecko','done','normal',null,'En ligne','Finie le 08/12/2026','ALEZAN'),
  ('alezan-task-015','Gestion Actiky','Actiky','Gecko','done','normal',null,'En ligne','Finie le 08/12/2026',null),
  ('alezan-task-016','Gestion du site','Site','Aquila, Douc','doing','normal',null,'En ligne','Avancée le 08/12/2026','Site Alezan'),
  ('alezan-task-017','Préparer CU staff','Staff','Douc','done','urgent','2026-12-05'::date,'En ligne','Finie le 08/12/2026',null)
) as v(source_key,title,team,assignee,status,priority,due_date,work_location,progress_note,source_link)
left join lateral (
  select r.id from public.staff_roles r
  where lower(r.name)=lower(trim(split_part(v.team,',',1)))
  limit 1
) as role_row on true;

insert into public.task_templates
  (source_key, title, role_id, team, due_month, due_day, schedule_hint, priority, active)
select v.source_key, v.title, r.id, r.name, v.due_month, v.due_day, v.schedule_hint, 'normal', true
from (values
  ('alezan-template-01','T-shirt orange 24h','Vêtements',2,1,'Début février'),
  ('alezan-template-02','Vêtement de staff','Vêtements',null::integer,null::integer,null::text),
  ('alezan-template-03','Vêtement de vélo (+form)','Vêtements',null::integer,null::integer,null::text),
  ('alezan-template-04','Pré-Inscription 24h','24h',10,1,'Début octobre'),
  ('alezan-template-05','Listing 24h','24h',10,1,'Octobre'),
  ('alezan-template-06','Contacter les pio pour vente','24h',10,1,'Début octobre'),
  ('alezan-template-07','Inscription 24h','24h',11,1,'Début novembre'),
  ('alezan-template-08','Organiser réunion staff fin février','24h',2,15,'Mi-février'),
  ('alezan-template-09','Groupe Whatsapp 4e','Staff',9,1,'Septembre'),
  ('alezan-template-10','Canal Whatsapp','Staff',9,1,'Septembre'),
  ('alezan-template-11','Malle Intendance : nettoyage + checklist','Intendance',6,1,'Juin - avant le camp')
) as v(source_key,title,role_name,due_month,due_day,schedule_hint)
join public.staff_roles r on r.name=v.role_name;

update public.tasks set role_id=(
  select r.id from public.staff_roles r
  where lower(r.name)=lower(trim(split_part(tasks.team,',',1))) limit 1
) where source_key like 'alezan-task-%';

do $$
begin
  if (select count(*) from public.tasks where source_key like 'alezan-task-%') <> 17 then
    raise exception 'Le reset doit créer exactement 17 tâches ponctuelles.';
  end if;
  if (select count(*) from public.task_templates where source_key like 'alezan-template-%') <> 11 then
    raise exception 'Le reset doit créer exactement 11 modèles annuels.';
  end if;
end $$;

commit;
