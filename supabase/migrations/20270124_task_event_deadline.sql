-- Échéance liée à un événement : « faire X, une semaine avant la Semaine vélo ».
-- La date suit l'événement quand il est déplacé. Un modèle annuel retrouve l'événement de l'année par son nom.
alter table public.tasks add column if not exists event_id uuid references public.calendar_events(id) on delete set null;
alter table public.tasks add column if not exists event_offset_days integer not null default 0;
alter table public.tasks drop constraint if exists tasks_event_offset_days_check;
alter table public.tasks add constraint tasks_event_offset_days_check check (event_offset_days between 0 and 365);
create index if not exists tasks_event_idx on public.tasks (event_id) where event_id is not null;
alter table public.task_templates add column if not exists event_title text;
alter table public.task_templates add column if not exists event_offset_days integer not null default 0;
alter table public.task_templates drop constraint if exists task_templates_event_offset_days_check;
alter table public.task_templates add constraint task_templates_event_offset_days_check check (event_offset_days between 0 and 365);

-- Même événement d'une année à l'autre : casse, espaces, ponctuation, emojis et année (20xx) ignorés.
-- Même règle que eventKey() dans src/lib/task-event.js.
create or replace function private.event_key(p_title text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(lower(coalesce(p_title, '')), '20[0-9][0-9]', '', 'g'), '[^a-z0-9àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ]+', '', 'g');
$$;

-- Droits du propriétaire : celui qui déplace un événement n'a pas forcément le droit de modifier chaque tâche liée.
create or replace function private.sync_event_tasks()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_start integer;
begin
  if tg_op = 'UPDATE' then
    update public.tasks set due_date = new.starts_at - event_offset_days
      where event_id = new.id and status <> 'done' and due_date is distinct from new.starts_at - event_offset_days;
  end if;
  -- Seules les tâches annuelles sans date attendent leur événement : une date choisie à la main est gardée.
  -- Un événement personnel ne fixe jamais la date d'une tâche annuelle du staff.
  if cardinality(coalesce(new.audience_ids, '{}')) = 0 and private.event_key(new.title) <> '' then
    v_start := extract(year from new.starts_at)::integer - case when extract(month from new.starts_at) >= 8 then 0 else 1 end;
    update public.tasks t set event_id = new.id, event_offset_days = tpl.event_offset_days, due_date = new.starts_at - tpl.event_offset_days
      from public.task_templates tpl
      where t.recurring_template_id = tpl.id and t.event_id is null and t.due_date is null and t.status <> 'done' and tpl.event_title is not null
        and t.season = v_start || '-' || (v_start + 1) and private.event_key(tpl.event_title) = private.event_key(new.title);
  end if;
  return null;
end;
$$;
revoke all on function private.event_key(text), private.sync_event_tasks() from public, anon;
drop trigger if exists calendar_events_sync_tasks on public.calendar_events;
create trigger calendar_events_sync_tasks after insert or update of starts_at, title, audience_ids on public.calendar_events
  for each row execute function private.sync_event_tasks();
