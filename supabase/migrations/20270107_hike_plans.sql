-- Plan de hike : même principe que le plan de camp, mais avec un nombre de personnes fixe.
alter table public.camp_plans add column if not exists kind text not null default 'camp';
alter table public.camp_plans drop constraint if exists camp_plans_kind_check;
alter table public.camp_plans add constraint camp_plans_kind_check check (kind in ('camp', 'hike'));
alter table public.camp_plans add column if not exists people int;
alter table public.camp_plans drop constraint if exists camp_plans_people_check;
alter table public.camp_plans add constraint camp_plans_people_check check (people is null or people >= 0);
