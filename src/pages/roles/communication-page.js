import { scoutTable } from '../patrols-page.js';

export function communicationRolePage({ role, season, scouts, patrols = [], esc }) {
  return `<section class="card"><div class="role-page-heading"><div><span class="eyebrow">Espace de rôle · ${esc(season)}</span><h2>${esc(role.name)}</h2><p class="role-description">Listing des scouts, de leurs coordonnées et des e-mails de leurs deux parents. Le tableau est aussi disponible dans Patrouilles et Documents.</p></div></div><div class="page-actions"><button class="button secondary" id="import-scout-parent-emails">Importer les e-mails parents (CSV)</button><input id="scout-parent-emails-file" type="file" accept=".csv,text/csv" hidden></div><p class="setup">Colonnes d’import : Scout ou Totem, E-mail parent 1, E-mail parent 2. L’export XLSX permet de choisir les colonnes.</p><div class="notice" id="parent-contact-notice" aria-live="polite"></div>${scoutTable(scouts,patrols,esc,{filters:true})}</section>`;
}
