alter table public.calendar_events add column if not exists all_day boolean not null default false;
alter table public.role_recipes add column if not exists category text not null default 'souper';
alter table public.role_recipes drop constraint if exists role_recipes_category_check;
alter table public.role_recipes add constraint role_recipes_category_check check (category in ('petit dej','diner','souper','gouter','5e bouffe'));
