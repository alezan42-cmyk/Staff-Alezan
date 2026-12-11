-- Plan de camp (Intendance) : dates du camp, intendants de l'année, effectifs par jour et repas par créneau.
-- Les repas pointent vers les recettes existantes (role_recipes, quantités par personne) ; les quantités à acheter sont calculées côté application.
-- Réservé aux chefs. Les téléphones des intendants sont facultatifs et supprimés avec le plan (cascade).

create table if not exists public.camp_plans (
  id uuid primary key default gen_random_uuid(),
  season text,
  title text not null check (length(trim(title)) between 1 and 120),
  start_date date not null,
  end_date date not null,
  default_chefs int not null default 0 check (default_chefs >= 0),
  notes text,
  aisle_overrides jsonb not null default '{}'::jsonb check (jsonb_typeof(aisle_overrides) = 'object'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 60)
);

create table if not exists public.camp_stewards (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.camp_plans(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (phone is null or length(phone) <= 30),
  present_from date,
  present_to date,
  created_at timestamptz not null default now(),
  check (present_from is null or present_to is null or present_to >= present_from)
);
create index if not exists camp_stewards_plan_idx on public.camp_stewards(plan_id);

create table if not exists public.camp_days (
  plan_id uuid not null references public.camp_plans(id) on delete cascade,
  day date not null,
  label text,
  chefs int check (chefs is null or chefs >= 0),
  scouts int not null default 0 check (scouts >= 0),
  others int not null default 0 check (others >= 0),
  vegetarians int not null default 0 check (vegetarians >= 0),
  stewards_override int check (stewards_override is null or stewards_override >= 0),
  notes text,
  primary key (plan_id, day)
);

create table if not exists public.camp_meals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  day date not null,
  slot text not null check (length(slot) between 1 and 30),
  position int not null default 0,
  recipe_id uuid references public.role_recipes(id) on delete restrict,
  label text,
  people int check (people is null or people >= 0),
  notes text,
  extra_items jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_items) = 'array'),
  updated_at timestamptz not null default now(),
  foreign key (plan_id, day) references public.camp_days(plan_id, day) on delete cascade on update cascade
);
create index if not exists camp_meals_plan_day_idx on public.camp_meals(plan_id, day, slot, position);
create index if not exists camp_meals_recipe_idx on public.camp_meals(recipe_id);

do $$
declare t text;
begin
  foreach t in array array['camp_plans','camp_stewards','camp_days','camp_meals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "Chefs only" on public.%I', t);
    execute format('create policy "Chefs only" on public.%I for all to authenticated using ((select private.is_chef())) with check ((select private.is_chef()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon, public', t);
  end loop;
end $$;
