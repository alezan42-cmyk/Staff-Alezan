-- Logo et photo d'en-tête du portail : bucket PRIVÉ (la photo peut montrer des mineurs), lecture réservée aux comptes
-- connectés (URL signées), écriture réservée aux chefs. Images uniquement, 5 Mo max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "branding read" on storage.objects;
create policy "branding read" on storage.objects for select to authenticated using (bucket_id = 'branding');
drop policy if exists "branding chefs insert" on storage.objects;
create policy "branding chefs insert" on storage.objects for insert to authenticated with check (bucket_id = 'branding' and (select private.is_chef()));
drop policy if exists "branding chefs update" on storage.objects;
create policy "branding chefs update" on storage.objects for update to authenticated using (bucket_id = 'branding' and (select private.is_chef())) with check (bucket_id = 'branding' and (select private.is_chef()));
drop policy if exists "branding chefs delete" on storage.objects;
create policy "branding chefs delete" on storage.objects for delete to authenticated using (bucket_id = 'branding' and (select private.is_chef()));
