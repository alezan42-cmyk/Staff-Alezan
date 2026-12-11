// Fusion d'un export Google Contacts avec les scouts : aperçu à valider, puis écriture dans parent_contacts.
// Le fichier est lu dans le navigateur ; seules les lignes cochées sont envoyées à la base à la validation.
import { esc } from '../lib/escape-html.js';
import { parseGoogleContacts, buildContactPreview, toParentContactRows } from '../lib/google-contacts.js';
import { PARENT_CONTACT_LABEL, PARENT_KINDS } from '../config/staff.config.js';

const scoutLabel = scout => esc([scout.first_name, scout.last_name].filter(Boolean).join(' ') + (scout.totem ? ` (${scout.totem})` : '') + (scout.isStaff ? ' · chef' : ''));

export function parentContactsImportCard() {
  return `<section class="card parent-import"><div class="list-head"><div><h3>Fusionner un export Google Contacts</h3><p class="subheading">Charge le CSV exporté depuis Google Contacts. Les contacts de l’étiquette de la saison sont rattachés aux scouts et aux chefs (nom de famille ou totem) et classés papa / maman / NP d’après leur nom, tu vérifies l’aperçu avant d’enregistrer.</p></div><div class="page-actions"><button class="button secondary" type="button" id="parent-import-pick">Choisir le CSV Google Contacts</button><input id="parent-import-file" type="file" accept=".csv,text/csv" hidden></div></div><div id="parent-import-preview" aria-live="polite"></div></section>`;
}

export function mountParentContactsImport({ root, supabase, getScouts, season, userId, onDone, resolveStaff }) {
  const pick = root.querySelector('#parent-import-pick'), file = root.querySelector('#parent-import-file'), out = root.querySelector('#parent-import-preview');
  let items = [], scouts = [];
  pick.onclick = () => file.click();

  file.onchange = async () => {
    const chosen = file.files?.[0]; if (!chosen) return;
    try {
      scouts = getScouts();
      const preview = buildContactPreview(parseGoogleContacts(await chosen.text()), scouts, { label: PARENT_CONTACT_LABEL(season) });
      items = preview.items;
      render(preview.skipped);
    } catch (error) { out.innerHTML = `<p class="notice">${esc(error.message || 'Lecture du CSV impossible.')}</p>`; }
    file.value = '';
  };

  function render(skipped) {
    if (!items.length) { out.innerHTML = `<p class="notice">Aucun contact avec l’étiquette « ${esc(PARENT_CONTACT_LABEL(season))} » et une adresse e-mail.</p>`; return; }
    const matched = items.filter(item => item.scoutIds.length).length;
    const scoutOptions = `<option value="">— choisir un scout —</option>${scouts.map(scout => `<option value="${esc(scout.id)}">${scoutLabel(scout)}</option>`).join('')}`;
    const rows = items.map((item, i) => {
      const names = item.scoutIds.map(id => scouts.find(scout => scout.id === id)).filter(Boolean);
      const target = names.length ? names.map(scoutLabel).join(', ') + (item.reason === 'totem' ? ' <small>(totem)</small>' : names.length > 1 ? ' <small>(fratrie)</small>' : '') : `<select class="field" data-assign="${i}">${scoutOptions}</select>`;
      return `<tr data-row="${i}"><td><input type="checkbox" data-use="${i}" ${names.length ? 'checked' : ''} aria-label="Importer ${esc(item.email)}"></td><td>${esc(item.name || '—')}<br><small>${esc(item.email)}</small></td><td><select class="field" data-kind="${i}">${Object.entries(PARENT_KINDS).map(([value, label]) => `<option value="${value}" ${item.relationship === value ? 'selected' : ''}>${label}</option>`).join('')}</select></td><td>${target}</td></tr>`;
    }).join('');
    out.innerHTML = `<p class="subheading">${items.length} adresse(s) dans l’étiquette · ${matched} rattachée(s) automatiquement · ${items.length - matched} à rattacher à la main · ${skipped.noEmail} contact(s) sans e-mail · ${skipped.duplicate} doublon(s) · ${skipped.otherSeason} contact(s) d’une autre saison ignoré(s)</p><div class="table-scroll"><table class="data-table"><thead><tr><th></th><th>Contact</th><th>Type</th><th>Scout(s)</th></tr></thead><tbody>${rows}</tbody></table></div><div class="page-actions"><button class="button" type="button" data-parent-import-save>Enregistrer la sélection</button><button class="button secondary" type="button" data-parent-import-cancel>Annuler</button></div><div class="notice" data-parent-import-notice></div>`;
  }

  out.addEventListener('change', event => {
    const target = event.target;
    if (target.dataset.kind !== undefined) items[Number(target.dataset.kind)].relationship = target.value;
    if (target.dataset.assign !== undefined) {
      const i = Number(target.dataset.assign);
      items[i].scoutIds = target.value ? [target.value] : [];
      items[i].reason = 'manuel';
      const box = out.querySelector(`[data-use="${i}"]`); if (box) box.checked = Boolean(target.value);
    }
  });

  out.addEventListener('click', async event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.matches('[data-parent-import-cancel]')) { items = []; out.innerHTML = ''; return; }
    if (!button.matches('[data-parent-import-save]')) return;
    const notice = out.querySelector('[data-parent-import-notice]');
    const chosen = items.filter((item, i) => out.querySelector(`[data-use="${i}"]`)?.checked && item.scoutIds.length);
    if (!chosen.length) { notice.textContent = 'Aucun contact sélectionné.'; return; }
    button.disabled = true; notice.textContent = 'Enregistrement…';
    const rows = toParentContactRows(chosen, season, userId);
    try {
      // Les chefs sont rattachés via staff_contacts (créé au besoin) ; les scouts via scout_id.
      for (const row of rows) {
        const person = scouts.find(item => item.id === row.scout_id);
        if (person?.isStaff) { row.staff_contact_id = await resolveStaff(person); delete row.scout_id; }
      }
      for (const [field, group] of [['scout_id', rows.filter(row => row.scout_id)], ['staff_contact_id', rows.filter(row => row.staff_contact_id)]]) {
        if (!group.length) continue;
        const { error } = await supabase.from('parent_contacts').upsert(group, { onConflict: `${field},season,email` });
        if (error) throw new Error(error.message);
      }
    } catch (error) { button.disabled = false; notice.textContent = error.message; return; }
    button.disabled = false;
    notice.textContent = `${chosen.length} adresse(s) enregistrée(s) pour ${new Set(rows.map(row => row.scout_id || row.staff_contact_id)).size} personne(s).`;
    items = [];
    await onDone?.();
  });
}
