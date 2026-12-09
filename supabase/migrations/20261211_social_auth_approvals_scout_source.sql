-- Keep an email on each app profile so authorized staff can identify signup requests.
alter table public.profiles add column if not exists email text;
update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is distinct from u.email;

create or replace function private.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.email,
    'member'
  );
  return new;
end;
$$;
revoke all on function private.create_profile_for_new_user() from public, anon, authenticated;

create or replace function private.sync_profile_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke all on function private.sync_profile_email() from public, anon, authenticated;
drop trigger if exists on_auth_user_updated_email on auth.users;
create trigger on_auth_user_updated_email after update of email on auth.users
for each row execute procedure private.sync_profile_email();

-- CSV scout register mirrors the fields shown in the Documents section.
alter table public.scout_lists add column if not exists source text;
