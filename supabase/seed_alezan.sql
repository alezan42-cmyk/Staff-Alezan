-- Données initiales d'Alezan issues du CSV staff et de l'onglet TODO.
-- À exécuter une seule fois après schema.sql. Les téléphones ne sont pas importés.
insert into public.patrols (name, gender, color, position) values
('Jaguars','boys','#397ba4',1),('Bisons','boys','#397ba4',2),('Cougars','boys','#397ba4',3),('Faucons','boys','#397ba4',4),('Condors','boys','#397ba4',5),
('Girafes','girls','#b76585',6),('Gazelles','girls','#b76585',7),('Lynx','girls','#b76585',8),('Marmottes','girls','#b76585',9)
on conflict (name) do update set gender=excluded.gender,color=excluded.color;

insert into public.staff_members (source_key, name, totem, patrols, roles, task_urgent, task_todo, task_doing, task_done) values
('alezan-member-aquila','Gauthier','Aquila',array['Condors','Faucons'],'Intendance, 24h, Chef Proxi, Drive, Site',0,2,1,4),
('alezan-member-asio','Joséphine','Asio',array['Bisons'],'Intendance, Photos, Vêtements, Trésorerie, Chef Proxi',0,2,2,0),
('alezan-member-douc','Bastien','Douc',array['Girafes','Jaguars'],'Logistique, Trésorerie, Chef Proxi, Site',0,0,1,1),
('alezan-member-falabella','Alizée','Falabella',array[]::text[],'Pharmacie - infirmerie, Chef Proxi',0,0,0,0),
('alezan-member-gecko','Elisa','Gecko',array['Gazelles'],'Communication, Réseau sociaux, Chef Proxi, Actiky, Drive',0,0,0,2),
('alezan-member-luwak','Touane','Luwak',array['Lynx'],'Logistique, 24h, Calendrier, Présence, Chef Proxi',0,0,0,1),
('alezan-member-otsoa','Victor','Otsoa',array['Marmottes'],'Centrale - Matos, Logistique, 24h, Scribe, Chef Proxi',0,1,0,0),
('alezan-member-sajou','Teo','Sajou',array['Cougars'],'Centrale - Matos, 24h, Chef Proxi, Badges',0,1,0,1)
on conflict (source_key) do update set
  name=excluded.name, totem=excluded.totem, patrols=excluded.patrols, roles=excluded.roles,
  task_urgent=excluded.task_urgent, task_todo=excluded.task_todo,
  task_doing=excluded.task_doing, task_done=excluded.task_done;

-- Convert the CSV role lists to reusable role records and 2026-2027 assignments.
insert into public.staff_roles (name)
select distinct trim(role_name)
from public.staff_members m
cross join lateral unnest(string_to_array(coalesce(m.roles,''), ',')) as roles(role_name)
where m.source_key like 'alezan-member-%' and trim(role_name) <> ''
on conflict (name) do nothing;

-- Descriptions de référence tirées de « Carnet de bord Alezan 26-27 ».
insert into public.staff_roles (name, description) values
('Centrale - Matos','Gestion de la centrale et rangement. Les responsables préparent le matériel nécessaire aux réunions. Le carnet conseille de confier ce rôle à une personne véhiculée et habitant à proximité.'),
('Intendance','Suivi des goûters préparés par les patrouilles, rappel hebdomadaire et intendance des hikes et du camp.'),
('Pharmacie - infirmerie','Garder la pharmacie en ordre et approvisionnée; être la personne de référence en cas de visite à l’hôpital ou de besoin médical.'),
('Logistique','Réserver les transports et les lieux pour les activités, hikes et camps; prévoir le camion pour les 24h vélo et le camp, ainsi que les perches et les cordes.'),
('Communication','Gérer la boîte mail de la troupe, les annonces et les relations avec les parents.'),
('Photos','Gérer l’appareil photo, le rapporter à certaines réunions, organiser le Drive photos et être responsable des dias.'),
('24h','Organiser les 24h vélo : planning, réservations, matériel nécessaire et révision des vélos.'),
('24h vélo','Organiser les 24h vélo : planning, réservations, matériel nécessaire et révision des vélos.'),
('Vêtements','Concevoir et commander les vêtements du staff suffisamment tôt; gérer le t-shirt orange des 24h vélo et les vêtements du camp.'),
('Calendrier','Organiser la vente des calendriers scouts.'),
('Trésorerie','Gérer le budget du staff et des patrouilles, rappeler les budgets aux scouts en début d’année et suivre leurs dépenses.'),
('Présence','Noter les présences et absences, et sensibiliser à l’importance d’être présent aux réunions en vue du camp.'),
('Réseau sociaux','Gérer Instagram et Facebook : rappels des réunions et publications de teasing.'),
('Scribe','Prendre les notes pendant les réunions et les partager ensuite.')
on conflict (name) do update set description=excluded.description;

insert into public.role_assignments (role_id, staff_member_id, season)
select r.id, m.id, '2026-2027'
from public.staff_members m
cross join lateral unnest(string_to_array(coalesce(m.roles,''), ',')) as roles(role_name)
join public.staff_roles r on r.name = trim(role_name)
where m.source_key like 'alezan-member-%' and trim(role_name) <> ''
on conflict (role_id, staff_member_id, season) do nothing;

insert into public.tasks
  (source_key, title, team, assignee, status, priority, due_date, work_location, progress_note, source_link, created_at, completed_at)
values
('alezan-task-001','Listing 24h - Alezane','24h','Aquila','done','urgent','2026-11-29','En ligne','Finie le 08/12/2026 22:07','410123','2026-12-03 18:47:00+01','2026-12-08 22:07:00+01'),
('alezan-task-002','Listing 24h - Alezan','24h','Aquila','done','urgent','2026-11-29','En ligne','Finie le 08/12/2026 22:07','410122','2026-12-04 12:44:00+01','2026-12-08 22:07:00+01'),
('alezan-task-003','Faire un excel - TODO','Centrale - Matos','Aquila','done','urgent','2026-12-04','En ligne','Finie le 08/12/2026 22:07','TODO Alezan 26-27','2026-12-03 18:35:00+01','2026-12-08 22:07:00+01'),
('alezan-task-004','FInaliser les calendriers','Calendrier','Luwak','done','urgent','2026-12-05','Sur place','Finie le 08/12/2026 22:07',null,'2026-12-03 18:56:00+01','2026-12-08 22:07:00+01'),
('alezan-task-005','Mail pour les badges','Badges','Sajou','done','urgent','2026-12-06','En ligne','Finie le 08/12/2026 22:07',null,'2026-12-03 18:39:00+01','2026-12-08 22:07:00+01'),
('alezan-task-006','Partager le lien du whatsapp à sa patrouille de proxi','Chef Proxi','Staff','doing','urgent','2026-12-06','En ligne','Avancée le 08/12/2026 22:07','Lien whatsapp','2026-12-03 18:51:00+01',null),
('alezan-task-007','Vêtement Vélo','Vêtements','Asio','doing','normal','2027-03-20','En ligne','Avancée le 08/12/2026 22:07',null,'2026-12-03 18:36:00+01',null),
('alezan-task-008','Malle intendance : checklist + nettoyage','Intendance','Aquila, Asio','todo','normal','2027-06-27','Central','Pas encore commencée',null,'2026-12-03 18:37:00+01',null),
('alezan-task-009','Vêtement de staff - faire doc','Vêtements','Asio','doing','normal','2026-12-03','En ligne','Avancée le 08/12/2026 22:07',null,'2026-12-03 18:36:00+01',null),
('alezan-task-010','Partager l’horaire du Q2','Chef Proxi, Staff','Staff','todo','urgent','2026-12-31','Autres','Pas encore commencée',null,'2026-12-03 18:58:00+01',null),
('alezan-task-011','Commande T-shirt Orange 24h','Vêtements','Asio','todo','normal','2027-03-20','En ligne','Pas encore commencée',null,'2026-12-03 18:36:00+01',null),
('alezan-task-012','Ranger la centrale (prendre Douc ou Aquila pour aider au tri)','Centrale - Matos','Otsoa, Sajou','todo','normal','2027-02-28','Central','Pas encore commencée',null,'2026-12-03 19:21:00+01',null),
('alezan-task-013','Préparer la réunion 24h - mi-février','24h','Aquila','todo','normal','2027-02-07','En ligne','Pas encore commencée',null,'2026-12-03 19:21:00+01',null),
('alezan-task-014','Gestion du drive','Drive','Aquila, Gecko','done','normal',null,'En ligne','Finie le 08/12/2026 22:07','ALEZAN','2026-12-04 12:38:00+01','2026-12-08 22:07:00+01'),
('alezan-task-015','Gestion Actiky','Actiky','Gecko','done','normal',null,'En ligne','Finie le 08/12/2026 22:07',null,'2026-12-04 12:38:00+01','2026-12-08 22:07:00+01'),
('alezan-task-016','Gestion du site','Site','Aquila, Douc','doing','normal',null,'En ligne','Avancée le 08/12/2026 22:07','Site Alezan','2026-12-04 12:38:00+01',null),
('alezan-task-017','Préparer CU staff','Staff','Douc','done','urgent','2026-12-05','En ligne','Finie le 08/12/2026 22:07',null,'2026-12-04 16:48:00+01','2026-12-08 22:07:00+01')
on conflict (source_key) do update set
  title=excluded.title, team=excluded.team, assignee=excluded.assignee, status=excluded.status,
  priority=excluded.priority, due_date=excluded.due_date, work_location=excluded.work_location,
  progress_note=excluded.progress_note, source_link=excluded.source_link,
  created_at=excluded.created_at, completed_at=excluded.completed_at;

-- Relie les tâches importées au rôle équivalent lorsqu’il existe.
update public.tasks t set role_id = r.id
from public.staff_roles r
where t.role_id is null and lower(trim(t.team)) = lower(trim(r.name));
update public.tasks set season='2026-2027' where source_key like 'alezan-task-%';

-- Modèles récurrents repris de l’onglet « Tâches » du classeur Alezan.
insert into public.staff_roles (name) values ('Staff') on conflict (name) do nothing;
insert into public.task_templates (source_key, title, role_id, due_month, due_day, schedule_hint, priority)
select v.source_key, v.title, r.id, v.due_month, v.due_day, v.schedule_hint, 'normal'
from (values
  ('alezan-template-01','T-shirt orange 24h','Vêtements',2,1,'Début février'),
  ('alezan-template-02','Vêtement de staff','Vêtements',null,null,null),
  ('alezan-template-03','Vêtement de vélo (+form)','Vêtements',null,null,null),
  ('alezan-template-04','Pré-Inscription 24h','24h',10,1,'Début octobre'),
  ('alezan-template-05','Listing 24h','24h',10,1,'Octobre'),
  ('alezan-template-06','Contacter les pio pour vente','24h',10,1,'Début octobre'),
  ('alezan-template-07','Inscription 24h','24h',11,1,'Début novembre'),
  ('alezan-template-08','Organiser réunion staff fin février','24h',2,15,'Mi-février'),
  ('alezan-template-09','Groupe Whatsapp 4e','Staff',9,1,'Septembre'),
  ('alezan-template-10','Canal Whatsapp','Staff',9,1,'Septembre'),
  ('alezan-template-11','Malle Intendance : nettoyage + checklist','Intendance',6,1,'Juin - avant le camp')
) as v(source_key,title,role_name,due_month,due_day,schedule_hint)
join public.staff_roles r on r.name=v.role_name
on conflict (source_key) do update set title=excluded.title, role_id=excluded.role_id,
  due_month=excluded.due_month, due_day=excluded.due_day, schedule_hint=excluded.schedule_hint,
  active=true;
