alter table public.calendar_events
  add column if not exists ends_at date;

alter table public.calendar_events
  drop constraint if exists calendar_events_valid_date_range;

alter table public.calendar_events
  add constraint calendar_events_valid_date_range
  check (ends_at is null or ends_at >= starts_at);
