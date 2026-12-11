-- Plan de camp : fournisseurs par catégorie d'achat (ex. boucherie : nom + contact), saisis par plan.
alter table public.camp_plans add column if not exists suppliers jsonb not null default '{}'::jsonb;
alter table public.camp_plans drop constraint if exists camp_plans_suppliers_check;
alter table public.camp_plans add constraint camp_plans_suppliers_check check (jsonb_typeof(suppliers) = 'object');
