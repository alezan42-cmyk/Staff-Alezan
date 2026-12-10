-- Le lien du fichier devient facultatif : il suffit d'un nom de fichier ou d'un lien.
create or replace function public.post_event_program(p_event uuid, p_file_name text, p_file_url text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text := nullif(trim(coalesce(p_file_name, '')), ''); v_url text := nullif(trim(coalesce(p_file_url, '')), '');
begin
  if not private.is_chef() then raise exception 'Accès réservé au staff'; end if;
  if not exists (select 1 from public.calendar_events where id = p_event) then raise exception 'Événement introuvable'; end if;
  if not private.is_event_responsible(p_event) then raise exception 'Réservé aux responsables de la réunion'; end if;
  if v_name is null and v_url is null then raise exception 'Indique au moins un nom de fichier ou un lien'; end if;
  if v_url is not null and v_url !~* '^https?://' then raise exception 'Lien du fichier invalide'; end if;
  update public.calendar_events set
    file_name = v_name, file_url = v_url,
    notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes)
  where id = p_event;
end $$;
