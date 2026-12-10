-- Programme de réunion (posté par les responsables de l'événement) + abonnements aux notifications Web Push.
-- Migration additive : l'ancien code continue de fonctionner.

create table if not exists public.meeting_programs (
  event_id uuid primary key references public.calendar_events(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  games jsonb not null default '[]'::jsonb check (jsonb_typeof(games) = 'array' and jsonb_array_length(games) <= 30),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table public.meeting_programs enable row level security;

create or replace function private.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch_meeting_programs on public.meeting_programs;
create trigger touch_meeting_programs before update on public.meeting_programs
  for each row execute function private.touch_updated_at();

-- Responsable d'un événement = chef dont le totem (ou, à défaut, le nom affiché) figure dans responsible_names.
create or replace function private.is_event_responsible(target_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_web_developer() or exists (
    select 1 from public.calendar_events e
    join public.profiles p on p.id = (select auth.uid()) and p.role = 'chef'
    where e.id = target_event
      and coalesce(nullif(trim(p.totem), ''), p.display_name) = any (e.responsible_names)
  );
$$;

drop policy if exists "Chefs read programs" on public.meeting_programs;
create policy "Chefs read programs" on public.meeting_programs for select to authenticated using (private.is_chef());
drop policy if exists "Responsables write programs" on public.meeting_programs;
create policy "Responsables write programs" on public.meeting_programs for insert to authenticated
  with check (private.is_chef() and private.is_event_responsible(event_id));
drop policy if exists "Responsables update programs" on public.meeting_programs;
create policy "Responsables update programs" on public.meeting_programs for update to authenticated
  using (private.is_chef() and private.is_event_responsible(event_id))
  with check (private.is_chef() and private.is_event_responsible(event_id));
drop policy if exists "Responsables delete programs" on public.meeting_programs;
create policy "Responsables delete programs" on public.meeting_programs for delete to authenticated
  using (private.is_chef() and private.is_event_responsible(event_id));
grant select, insert, update, delete on public.meeting_programs to authenticated;

-- Abonnements Web Push : une ligne par appareil, supprimée avec le compte.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Own push subscriptions" on public.push_subscriptions;
create policy "Own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Clés VAPID générées automatiquement par la fonction notify-program : jamais lisibles depuis le navigateur.
create table if not exists public.push_config (
  id int primary key check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

revoke all on public.meeting_programs, public.push_subscriptions from anon;
