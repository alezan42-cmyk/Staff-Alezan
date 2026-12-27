-- Photos de profil des chefs : bucket privé, visible des chefs approuvés uniquement.
-- Chacun ne peut envoyer que dans son propre dossier (<id du profil>/<horodatage>.jpg).
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[0-9]{10,16}\.jpg$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars chefs read" on storage.objects;
create policy "avatars chefs read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_chef()));
drop policy if exists "avatars own insert" on storage.objects;
create policy "avatars own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (select private.is_chef()) and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Suppression par la personne elle-même, ou par un Web developer quand un chef quitte le staff.
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_web_developer())));
