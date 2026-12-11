// Communication : (1) les chefs et leurs parents (maman / papa / NP), y compris un co-staffeur sans compte ;
// (2) l'export CSV au format Google Contacts de tout le listing (scouts + chefs) pour créer l'étiquette « Parents 20XX-20XX ».
import { esc } from '../lib/escape-html.js';
import { PARENT_KIND_ORDER, parentsForScout, parseEmailList } from '../lib/parent-emails.js';
import { buildParentExport, serializeGoogleContacts } from '../lib/google-export.js';
import { PARENT_CONTACT_LABEL } from '../config/staff.config.js';

const KIND_TITLE = { maman: 'Maman', papa: 'Papa', np: 'NP' };
export const chefDisplayName = person => `${String(person.last_name || '').toLocaleUpperCase('fr-BE')} ${person.first_name || ''}`.trim() + (person.totem ? ` (${person.totem})` : '');

export function staffContactsCard({ season }) {
  return `<section class="card staff-contacts"><div class="list-head"><div><h3>Chefs et leurs parents · ${esc(season)}</h3><p class="subheading">Les chefs font partie du listing exporté. Renseigne les adresses de leurs parents (plusieurs possibles, une par ligne). Un co-staffeur sans compte peut être ajouté ici.</p></div><div class="page-actions"><button class="button secondary" type="button" data-add-chef>Ajouter un chef sans compte</button></div></div><div id="staff-contacts-table"></div><div class="notice" id="staff-contacts-notice" aria-live="polite"></div></section>`;
}

export function exportCard({ nextSeason, seasons, currentSeason }) {
  return `<section class="card google-export"><div class="list-head"><div><h3>Exporter pour Google Contacts</h3><p class="subheading">Crée un CSV à importer dans Google Contacts : un contact par parent « NOM Prénom (Totem) - Maman / Papa / NP » (frères et sœurs regroupés : « NOM Prénom1 et Prénom2 »), avec toutes ses adresses, et l'étiquette de la nouvelle année.</p></div></div><div class="form-grid"><label>Étiquette Google<input class="field" id="export-label" value="${esc(PARENT_CONTACT_LABEL(nextSeason))}" maxlength="60"></label><label>Parents de la saison<select class="field" id="export-season">${seasons.map(season => `<option value="${esc(season)}" ${season === currentSeason ? 'selected' : ''}>${esc(season)}</option>`).join('')}</select></label><label class="profile-role"><input type="checkbox" id="export-own-emails" checked><span>Ajouter aussi l’adresse des chefs (contacts « - Chef »)</span></label></div><div class="page-actions"><button class="button" type="button" id="export-google">Télécharger le CSV Google Contacts</button></div><div class="notice" id="export-notice" aria-live="polite"></div></section>`;
}

export function mountExport({ root, getPersons, getContacts }) {
  root.querySelector('#export-google').onclick = () => {
    const notice = root.querySelector('#export-notice'), season = root.querySelector('#export-season').value, label = root.querySelector('#export-label').value.trim();
    if (!label) { notice.textContent = 'Indique l’étiquette Google.'; return; }
    const rows = buildParentExport(getPersons(season), getContacts(), { includeOwnEmails: root.querySelector('#export-own-emails').checked });
    if (!rows.length) { notice.textContent = 'Aucune adresse à exporter pour cette saison.'; return; }
    const url = URL.createObjectURL(new Blob([serializeGoogleContacts(rows, label)], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `Contacts-Google-${label.replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-')}.csv` });
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice.textContent = `${rows.length} contact(s) exportés avec l’étiquette « ${label} ». Dans Google Contacts : Importer → choisis ce fichier. Ne partage pas ce fichier (données de mineurs).`;
  };
}

export function mountStaffContacts({ root, season, getPersons, getContacts, onSave, onAdd, onDelete }) {
  const table = root.querySelector('#staff-contacts-table'), notice = root.querySelector('#staff-contacts-notice');
  const persons = () => getPersons(season);
  function paint() {
    const list = persons();
    table.innerHTML = list.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Chef</th>${PARENT_KIND_ORDER.map(kind => `<th>E-mails ${KIND_TITLE[kind].toLowerCase() === 'np' ? 'NP' : KIND_TITLE[kind].toLowerCase()}</th>`).join('')}<th></th></tr></thead><tbody>${list.map((person, i) => {
      const groups = parentsForScout(person, getContacts());
      return `<tr data-chef="${i}"><td>${esc(chefDisplayName(person) || '—')}<br><small>${esc(person.email || (person.profile_id ? '' : 'sans compte'))}</small></td>${PARENT_KIND_ORDER.map(kind => `<td><textarea class="field" data-chef-kind="${kind}" rows="2" spellcheck="false" aria-label="${KIND_TITLE[kind]} de ${esc(chefDisplayName(person))}">${esc(groups[kind].join('\n'))}</textarea></td>`).join('')}<td><button class="button small" type="button" data-chef-save="${i}">Enregistrer</button>${!person.profile_id && person.saved ? ` <button class="button secondary small" type="button" data-chef-delete="${i}">Supprimer</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<p class="empty">Aucun chef pour cette saison.</p>';
  }
  paint();
  root.querySelector('[data-add-chef]').onclick = () => onAdd();
  table.addEventListener('click', async event => {
    const save = event.target.closest('[data-chef-save]'), del = event.target.closest('[data-chef-delete]');
    if (!save && !del) return;
    const person = persons()[Number((save || del).dataset.chefSave ?? (save || del).dataset.chefDelete)];
    try {
      if (save) {
        const row = save.closest('tr'), desired = Object.fromEntries(PARENT_KIND_ORDER.map(kind => [kind, parseEmailList(row.querySelector(`[data-chef-kind="${kind}"]`).value)]));
        save.disabled = true; await onSave(person, desired); notice.textContent = `Adresses de ${chefDisplayName(person)} enregistrées.`;
      } else if (confirm(`Supprimer ${chefDisplayName(person)} et ses adresses parents de cette saison ?`)) { await onDelete(person); notice.textContent = 'Chef supprimé.'; }
    } catch (error) { notice.textContent = error.message || 'Enregistrement impossible.'; }
    paint();
  });
  return { paint };
}
