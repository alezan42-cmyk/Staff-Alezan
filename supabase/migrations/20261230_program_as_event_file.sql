-- Le « programme » d'une réunion devient simplement le document de l'événement (nom, lien, note) :
-- on supprime la table meeting_programs (texte + jeux) au profit de calendar_events.file_name / file_url / notes.
-- L'écriture passe par une fonction qui vérifie que l'appelant est responsable de la réunion.

drop table if exists public.meeting_programs;
alter table public.calendar_events add column if not exists program_notified_at timestamptz;

create or replace function public.post_event_program(p_event uuid, p_file_name text, p_file_url text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé au staff'; end if;
  if not exists (select 1 from public.calendar_events where id = p_event) then raise exception 'Événement introuvable'; end if;
  if not private.is_event_responsible(p_event) then raise exception 'Réservé aux responsables de la réunion'; end if;
  if p_file_url is null or p_file_url !~* '^https?://' then raise exception 'Lien du fichier invalide'; end if;
  update public.calendar_events set
    file_name = nullif(trim(coalesce(p_file_name, '')), ''),
    file_url = trim(p_file_url),
    notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes)
  where id = p_event;
end $$;
revoke all on function public.post_event_program(uuid, text, text, text) from public, anon;
grant execute on function public.post_event_program(uuid, text, text, text) to authenticated;
