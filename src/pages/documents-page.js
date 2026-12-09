import { esc } from '../lib/escape-html.js';

export function documentsPage({ drive, catalog, scouts }) {
  return `${drive}${catalog}${scouts}`;
}

export function scoutRegisterPage({ scouts, esc }) {
  return `<section class="card scout-register"><div class="list-head"><div><h2>Liste scout</h2><p class="subheading" style="margin-top:5px">Importe ou télécharge le tableau au format CSV. Les lignes importées sont enregistrées dans Supabase.</p></div><div class="page-actions"><button class="button secondary" id="export-scouts">Télécharger le CSV</button><button class="button secondary" id="import-scouts">Importer un CSV</button><input id="scout-csv-file" type="file" accept=".csv,text/csv" hidden><button class="button" id="add-scout">+ Ajouter un scout</button></div></div><p class="setup">Colonnes acceptées : Nom, Patrouille, Source, Statut, Notes. Le CSV téléchargé inclut un identifiant pour réimporter les mises à jour.</p><div id="scout-import-notice" class="notice" aria-live="polite"></div>${scouts.length ? `<div class="table-wrap"><table class="scout-table"><thead><tr><th>Scout</th><th>Patrouille</th><th>Source</th><th>Statut</th><th>Notes</th><th></th></tr></thead><tbody>${scouts.map(s => `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.patrol || '—')}</td><td>${esc(s.source || '—')}</td><td>${esc(s.status)}</td><td>${esc(s.notes || '—')}</td><td><button class="button secondary small" data-scout="${s.id}">Modifier</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">La liste scout est vide. Importe un CSV ou ajoute un scout.</div>'}</section>`;
}
