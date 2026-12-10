// Construit les deux commandes SQL qui donnent l'accès Web developer à un compte existant.
// L'adresse vient du compte connecté : aucune adresse n'est codée dans l'application.
export function buildWebDeveloperSql(email) {
  const safe = String(email || '').trim().replace(/'/g, "''");
  return `update public.profiles
set role = 'chef'
where lower(email) = lower('${safe}');

insert into public.web_developers (user_id)
select id from auth.users
where lower(email) = lower('${safe}')
on conflict (user_id) do nothing;`;
}
