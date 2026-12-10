-- Identifiant stable par rôle : sa page dédiée et son URL ne dépendent plus du nom affiché.
alter table public.staff_roles add column if not exists slug text;

create or replace function private.slugify(value text) returns text
language sql immutable set search_path = '' as $$
  select trim(both '-' from regexp_replace(lower(translate(coalesce(value,''),
    'àâäçéèêëîïôöùûüÿñÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸÑ','aaaceeeeiioouuuynAAACEEEEIIOOUUUYN')), '[^a-z0-9]+', '-', 'g'));
$$;

update public.staff_roles set slug = private.slugify(name) where slug is null;

create unique index if not exists staff_roles_slug_key on public.staff_roles(slug);

-- À l'insertion, le slug est dérivé du nom ; il n'est jamais recalculé ensuite.
create or replace function private.set_role_slug() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.slug is null or new.slug = '' then new.slug := private.slugify(new.name); end if;
  return new;
end $$;

drop trigger if exists staff_roles_set_slug on public.staff_roles;
create trigger staff_roles_set_slug before insert on public.staff_roles
  for each row execute function private.set_role_slug();
