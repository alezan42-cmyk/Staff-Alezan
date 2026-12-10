-- Code d'accès du staff : la personne qui s'inscrit avec le bon code devient chef sans validation manuelle.
-- Le code est stocké côté serveur (public.app_secrets, illisible depuis le navigateur) ; seuls les chefs le lisent ou le changent.
-- La validation manuelle reste possible pour qui n'a pas le code. Les essais sont limités (5 erreurs / 15 minutes).

create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

create table if not exists public.join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_attempts_user_at_idx on public.join_attempts (user_id, at);
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated, public;

insert into public.app_secrets (name, value)
values ('staff_join_code', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
on conflict (name) do nothing;

create or replace function public.join_staff(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_code text;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if (select count(*) from public.join_attempts where user_id = v_uid and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Trop d’essais : réessaie dans quelques minutes';
  end if;
  select value into v_code from public.app_secrets where name = 'staff_join_code';
  if v_code is not null and length(trim(coalesce(p_code, ''))) > 0 and upper(trim(p_code)) = v_code then
    update public.profiles set role = 'chef' where id = v_uid and role = 'member';
    delete from public.join_attempts where user_id = v_uid;
    insert into public.audit_log(actor, action, table_name, row_id) values (v_uid, 'update', 'profiles', 'join_with_code');
    return true;
  end if;
  insert into public.join_attempts(user_id) values (v_uid);
  return false;
end $$;

create or replace function public.get_staff_join_code() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  return (select value from public.app_secrets where name = 'staff_join_code');
end $$;

-- Sans argument : nouveau code aléatoire. Avec argument : code choisi (8 caractères minimum).
create or replace function public.set_staff_join_code(p_code text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v text := nullif(upper(trim(coalesce(p_code, ''))), '');
begin
  if not private.is_chef() then raise exception 'Accès réservé aux chefs'; end if;
  if v is null then v := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)); end if;
  if length(v) < 8 or length(v) > 40 then raise exception 'Le code doit faire entre 8 et 40 caractères'; end if;
  insert into public.app_secrets(name, value) values ('staff_join_code', v)
  on conflict (name) do update set value = excluded.value;
  insert into public.audit_log(actor, action, table_name, row_id) values ((select auth.uid()), 'update', 'app_secrets', 'staff_join_code');
  return v;
end $$;

revoke all on function public.join_staff(text), public.get_staff_join_code(), public.set_staff_join_code(text) from public, anon;
grant execute on function public.join_staff(text), public.get_staff_join_code(), public.set_staff_join_code(text) to authenticated;
