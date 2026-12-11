-- Plan de camp : effectifs calculés. Dates d'arrivée des 4e (ECLAI-4) puis de tout le monde (ECLAI-*) ;
-- le nombre de scouts par jour devient facultatif (vide = calculé), le nombre de chefs vient des chefs de la saison.
alter table public.camp_plans add column if not exists fourth_from date;
alter table public.camp_plans add column if not exists all_from date;
alter table public.camp_days alter column scouts drop not null;
alter table public.camp_days alter column scouts drop default;
update public.camp_days set scouts = null where scouts = 0;
