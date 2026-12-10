import { scoutTable } from '../pages/patrols-page.js';
import { roleSection, summaryPills } from '../components/role-layout.js';

export function communicationRolePage({ season, scouts, patrols = [], esc }) {
  const summary = summaryPills([[scouts.length, 'scouts inscrits'], [patrols.filter(p => p.is_active !== false).length, 'patrouilles']]);
  return `${roleSection({
    title: 'Listing des scouts',
    subtitle: `Tous les scouts de la saison ${esc(season)}, quelle que soit leur section, avec coordonnées et e-mails des parents. Les coordonnées sont des données sensibles : n’exporte que ce dont tu as besoin.`,
    actions: '<button class="button secondary small" id="import-scout-parent-emails">Importer les e-mails parents (CSV)</button><input id="scout-parent-emails-file" type="file" accept=".csv,text/csv" hidden>',
    body: `${summary}<p class="setup">Colonnes d’import : Scout ou Totem, E-mail parent 1, E-mail parent 2. L’export XLSX permet de choisir les colonnes.</p><div class="notice" id="parent-contact-notice" aria-live="polite"></div>${scoutTable(scouts, patrols, esc, { filters: true })}`
  })}`;
}
