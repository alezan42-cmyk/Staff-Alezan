-- Rappel quotidien aux responsables d'une réunion dont le programme n'est pas encore posté (dans les 7 jours).
-- pg_cron appelle la fonction remind-programs ; l'appel est authentifié par un secret propre à la base (jamais dans le code).

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

alter table public.calendar_events add column if not exists program_reminded_at timestamptz;

create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets (name, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

-- Adresse de la fonction : à renseigner une fois par projet (voir README) :
--   insert into public.app_secrets values ('functions_url', 'https://<ref>.supabase.co/functions/v1/remind-programs')
--   on conflict (name) do update set value = excluded.value;

-- Chaque jour à 07:00 UTC (08:00 en hiver, 09:00 en été, heure de Bruxelles).
select cron.schedule('program-reminders', '0 7 * * *', $cron$
  select net.http_post(
    url := (select value from public.app_secrets where name = 'functions_url'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.app_secrets where name = 'cron_secret')),
    body := '{}'::jsonb
  )
  where exists (select 1 from public.app_secrets where name = 'functions_url');
$cron$);
