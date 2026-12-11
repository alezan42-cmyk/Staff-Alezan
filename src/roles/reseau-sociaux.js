// Page du rôle « Réseaux sociaux » (Instagram, Facebook, TikTok…). Distincte du rôle Communication (e-mails, listings).
// Le contenu sensible (identifiants) est monté par src/pages/social-vault-page.js dans #social-vault-root.
export function reseauxSociauxRolePage({ role, season, esc }) {
  return `<section class="card"><div class="role-page-heading"><div><span class="eyebrow">Espace de rôle · ${esc(season)}</span><h2>${esc(role.name)}</h2><p class="role-description">Comptes des réseaux sociaux du staff (Instagram, Facebook, TikTok…) : liens, e-mails de connexion et mots de passe, chiffrés. Les e-mails aux parents relèvent du rôle Communication.</p></div></div></section><div id="social-vault-root"></div>`;
}
