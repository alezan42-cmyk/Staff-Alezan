import { roleSection, summaryPills } from '../components/role-layout.js';

const STATUSES = [['unknown', 'À noter'], ['present', 'Présent'], ['absent', 'Absent'], ['excused', 'Excusé']];

export function presenceRolePage({ season, meetingDate, scouts, attendance, esc }) {
  const byScout = new Map(attendance.map(a => [a.scout_id, a]));
  const count = status => scouts.filter(s => (byScout.get(s.id)?.status || 'unknown') === status).length;
  const summary = summaryPills([
    [count('present'), 'présents', 'ok'], [count('absent'), 'absents', 'bad'], [count('excused'), 'excusés', 'warn'], [count('unknown'), 'à noter']
  ]);
  const rows = scouts.map(s => {
    const a = byScout.get(s.id), status = a?.status || 'unknown';
    const name = [s.first_name, s.last_name].filter(Boolean).join(' ') || s.name;
    return `<tr><td data-label="Scout"><strong>${esc(name)}</strong>${s.totem ? `<span class="cell-sub">${esc(s.totem)}</span>` : ''}</td><td data-label="Année">${esc(s.year_group || '—')}</td><td data-label="Patrouille">${esc(s.patrols?.name || '—')}</td><td data-label="Présence"><select class="status-select status-${status}" name="status::${s.id}" aria-label="Présence de ${esc(name)}">${STATUSES.map(([v, l]) => `<option value="${v}" ${v === status ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td data-label="Note"><input class="field" name="note::${s.id}" value="${esc(a?.note || '')}" placeholder="Facultatif" aria-label="Note pour ${esc(name)}"></td></tr>`;
  }).join('') || '<tr><td colspan="5">Aucun scout concerné par le suivi des présences cette saison.</td></tr>';
  return `${roleSection({
    title: 'Feuille de présence',
    subtitle: `Une feuille par réunion · saison ${esc(season)}. L’historique est conservé par scout et par date.`,
    actions: '<button class="button secondary small" id="attendance-import">Importer un XLSX</button><button class="button secondary small" id="attendance-export">Exporter en XLSX</button><input id="attendance-file" type="file" accept=".xlsx,.xls" hidden>',
    body: `<div class="attendance-toolbar"><label>Date de la réunion<input id="attendance-date" class="field" type="date" value="${esc(meetingDate)}"></label>${summary}</div><div class="notice" id="attendance-notice" aria-live="polite"></div><form id="attendance-form"><div class="table-wrap"><table class="stack-table attendance-table"><thead><tr><th>Scout</th><th>Année</th><th>Patrouille</th><th>Présence</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div><div class="sticky-save"><button class="button" type="submit">Enregistrer les présences</button></div></form>`
  })}<section class="card import-panel" id="attendance-import-panel" hidden><div class="list-head"><div><h3>Importer les présences</h3><p class="subheading">Choisis les colonnes du fichier. Les lignes sont rapprochées par nom et la date sélectionnée ci-dessus.</p></div><button class="button secondary small" type="button" id="close-attendance-import">Fermer</button></div><div id="attendance-import-controls"></div><div id="attendance-import-preview"></div></section>`;
}
