-- Parent addresses belong on the scout record; recipes are maintained by Intendance.
alter table public.scouts add column if not exists parent_email_1 text;
alter table public.scouts add column if not exists parent_email_2 text;

create table if not exists public.role_recipes (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.staff_roles(id) on delete cascade,
  title text not null,
  description text,
  ingredients_per_person jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients_per_person) = 'array'),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists role_recipes_role_idx on public.role_recipes(role_id, title);
alter table public.role_recipes enable row level security;
alter table public.role_recipes force row level security;
drop policy if exists "Chefs only" on public.role_recipes;
create policy "Chefs only" on public.role_recipes for all to authenticated using (private.is_chef()) with check (private.is_chef());
grant select, insert, update, delete on public.role_recipes to authenticated;
revoke all on public.role_recipes from anon, public;
