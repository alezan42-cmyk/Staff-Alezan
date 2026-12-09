-- Staff announcements shown on the home page. Only approved staff accounts can view or manage them.
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null check (char_length(trim(body)) between 1 and 3000),
  color text not null default 'green' check (color in ('green','blue','yellow','pink','coral','purple')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
alter table public.announcements force row level security;
revoke all on public.announcements from anon, public;
grant select, insert, update, delete on public.announcements to authenticated;
drop policy if exists "Chefs can manage announcements" on public.announcements;
create policy "Chefs can manage announcements" on public.announcements
  for all to authenticated using (private.is_chef()) with check (private.is_chef());
