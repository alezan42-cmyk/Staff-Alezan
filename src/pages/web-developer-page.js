import { renderLatexDescription } from '../lib/latex.js';

export function webDeveloperPage({ roles, esc }) {
  const active = roles.filter(role => role.is_active !== false);
  return `<section class="card"><div class="role-page-heading"><div><span class="eyebrow">Accès avancé</span><h2>Web developer</h2><p class="role-description">Accès à toutes les pages de rôle. Les responsables de chaque rôle gardent aussi la main sur leur description et leurs tâches.</p></div></div><section class="card"><h3>Donner l’accès Web developer</h3><p>Dans le SQL Editor Supabase, le compte doit déjà exister. Exécute les deux commandes ci-dessous après la migration 20261218.</p><pre class="sql-snippet"><code>update public.profiles
set role = 'chef'
where lower(email) = lower('baudeletgauthier@gmail.com');

insert into public.web_developers (user_id)
select id from auth.users
where lower(email) = lower('baudeletgauthier@gmail.com')
on conflict (user_id) do nothing;</code></pre><button class="button secondary" id="copy-webdeveloper-sql">Copier le SQL</button><div class="notice" id="webdeveloper-notice" aria-live="polite"></div></section><h3>Tous les rôles</h3><div class="webdeveloper-role-list">${active.map(role => `<button class="member-row" data-role-view="${role.id}"><span class="row-main"><strong>${esc(role.name)}</strong><span class="role-summary-description">${renderLatexDescription(role.description || 'Description à compléter', esc)}</span></span><span aria-hidden="true">Ouvrir →</span></button>`).join('') || '<p class="empty">Aucun rôle actif.</p>'}</div></section>`;
}
