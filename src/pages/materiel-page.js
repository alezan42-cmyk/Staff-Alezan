// Page du rôle « Centrale - Matos » : objets manquants, malles (check-lists) et tentes.
// Données : equipment_trunks / equipment_items / equipment_tents (réservées aux chefs, voir la migration 20270117).
import { esc } from '../lib/escape-html.js';
import { loadXlsxLibrary } from '../lib/xlsx-loader.js';
import { printCamp } from '../lib/camp-export.js';
import { TENT_KINDS, TRUNK_COLORS } from '../config/staff.config.js';
import {
  trunkProgress, missingByTrunk, totalMissing, missingCount, isComplete, sortItems, byName, parseBulkItems, toggledFound, clampFound,
  tentsByKind, buildExportModel, buildWorkbookSheets, printHtml, exportFileName, formatDate
} from '../lib/materiel.js';

const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';
const ICON_TENT = '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 7 5 40h38Z"/><path d="M24 7v33"/><path d="M24 40 16 40M24 40l8 0"/></svg>';
const ICON_TENT_EVENT = '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20 24 9l19 11"/><path d="M8 20v20h32V20"/><path d="M19 40V28h10v12"/></svg>';
const SAFE_COLOR = color => (/^#[0-9a-f]{6}$/i.test(color || '') ? color : TRUNK_COLORS[0]);

let lastTab = 'missing';
let lastOpen = new Set();

export async function mountMateriel({ root, supabase, staffName = '' }) {
  let trunks = [], items = [], tents = [], notice = '';
  let tab = lastTab;
  const open = lastOpen;

  async function load() {
    const [t, i, k] = await Promise.all([
      supabase.from('equipment_trunks').select('*').order('position').order('name'),
      supabase.from('equipment_items').select('*').order('position').order('label'),
      supabase.from('equipment_tents').select('*').order('name')
    ]);
    const error = t.error || i.error || k.error;
    if (error) { root.innerHTML = `<section class="card"><h3>Centrale - Matos</h3><p class="subheading">Impossible de charger le matériel (accès réservé aux chefs).</p><p class="notice">${esc(error.message)}</p></section>`; return false; }
    trunks = t.data || []; items = i.data || []; tents = k.data || []; return true;
  }

  // ── Affichage ──────────────────────────────────────────────────────────────
  const iconButton = (act, id, label, icon, extra = '') => `<button type="button" class="icon-button ${extra}" data-act="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;

  function itemRow(item, { showTrunk = false } = {}) {
    const done = isComplete(item), partial = !done && item.found > 0;
    const trunk = showTrunk ? trunks.find(t => t.id === item.trunk_id) : null;
    return `<li class="mat-item ${done ? 'is-done' : ''}"><label class="mat-check"><input type="checkbox" data-toggle-item="${esc(item.id)}" ${done ? 'checked' : ''} aria-label="${esc(item.label)}"><span class="mat-label">${esc(item.label)}</span></label>${item.quantity > 1 || partial ? `<span class="mat-qty ${partial ? 'is-partial' : ''}">${partial ? `${item.found}/${item.quantity}` : `×${item.quantity}`}</span>` : ''}${trunk ? `<span class="mat-where">${esc(trunk.name)}</span>` : ''}${iconButton('edit-item', item.id, `Modifier ${item.label}`, ICON_EDIT)}</li>`;
  }

  function missingTab() {
    const groups = missingByTrunk(trunks, items);
    const count = totalMissing(items);
    const body = groups.length
      ? groups.map(g => `<section class="mat-missing-group"><h4><span class="mat-dot" style="--c:${g.trunk ? SAFE_COLOR(g.trunk.color) : '#8a949e'}"></span>${esc(g.trunk ? g.trunk.name : 'Hors malle')}<span class="recipe-count">${g.items.length}</span></h4><ul class="mat-list">${g.items.map(item => `<li class="mat-item"><label class="mat-check"><input type="checkbox" data-toggle-item="${esc(item.id)}" aria-label="Marquer ${esc(item.label)} comme retrouvé"><span class="mat-label">${esc(item.label)}</span></label><span class="mat-qty is-missing">manque ${missingCount(item)}${item.quantity > 1 ? ` / ${item.quantity}` : ''}</span>${iconButton('edit-item', item.id, `Modifier ${item.label}`, ICON_EDIT)}</li>`).join('')}</ul></section>`).join('')
      : `<p class="empty">${trunks.length || items.length ? 'Rien ne manque : toutes les check-lists sont complètes. 🎉' : 'Aucune malle pour le moment. Crée ta première malle dans l’onglet « Malles ».'}</p>`;
    return `<div class="mat-tab-head"><p class="subheading">${count ? `${count} objet${count > 1 ? 's' : ''} à retrouver ou à racheter. Coche un objet quand il est retrouvé.` : 'Les objets non cochés dans les malles apparaissent ici.'}</p><button class="button small" data-act="add-loose">+ Objet manquant</button></div>${body}`;
  }

  function trunkCard(trunk) {
    const list = sortItems(items.filter(i => i.trunk_id === trunk.id));
    const p = trunkProgress(list);
    const color = SAFE_COLOR(trunk.color);
    return `<details class="mat-trunk" data-trunk="${esc(trunk.id)}" style="--c:${color}" ${open.has(trunk.id) ? 'open' : ''}><summary class="mat-lid"><span class="mat-lid-name">${esc(trunk.name)}</span>${trunk.location ? `<span class="mat-lid-place"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(trunk.location)}</span>` : ''}<span class="mat-lid-meta">${p.lines ? (p.missing ? `${p.missing} manquant${p.missing > 1 ? 's' : ''}` : 'Complète ✓') : 'Vide'}</span><span class="mat-clasp" aria-hidden="true"></span></summary><div class="mat-body"><div class="mat-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}" aria-label="Progression de ${esc(trunk.name)}"><span style="width:${p.percent}%"></span></div><div class="mat-progress-meta"><span>${p.found} / ${p.total} objets</span><span>${p.percent} %</span></div>${trunk.notes ? `<p class="mat-notes">${esc(trunk.notes)}</p>` : ''}${list.length ? `<ul class="mat-list">${list.map(item => itemRow(item)).join('')}</ul>` : '<p class="empty small">Check-list vide : ajoute ce que la malle doit contenir.</p>'}<div class="mat-actions"><button class="button small" data-act="add-item" data-id="${esc(trunk.id)}">+ Objet</button><button class="button secondary small" data-act="bulk-items" data-id="${esc(trunk.id)}">+ Plusieurs</button>${list.some(i => i.found > 0) ? `<button class="button secondary small" data-act="uncheck-all" data-id="${esc(trunk.id)}">Tout décocher</button>` : ''}${list.some(i => !isComplete(i)) ? `<button class="button secondary small" data-act="check-all" data-id="${esc(trunk.id)}">Tout cocher</button>` : ''}<span class="mat-spacer"></span>${iconButton('edit-trunk', trunk.id, `Modifier la malle ${trunk.name}`, ICON_EDIT)}${iconButton('delete-trunk', trunk.id, `Supprimer la malle ${trunk.name}`, ICON_TRASH, 'danger')}</div></div></details>`;
  }

  function trunksTab() {
    const sorted = [...trunks].sort((a, b) => (a.position - b.position) || byName(a, b));
    return `<div class="mat-tab-head"><p class="subheading">Une malle = une check-list de ce qu’elle doit contenir.</p><button class="button small" data-act="add-trunk">+ Malle</button></div>${sorted.length ? `<div class="mat-trunk-grid">${sorted.map(trunkCard).join('')}</div>` : '<p class="empty">Aucune malle enregistrée.</p>'}`;
  }

  function tentsTab() {
    const groups = tentsByKind(tents, TENT_KINDS);
    const icon = kind => (kind === 't-event' ? ICON_TENT_EVENT : ICON_TENT);
    return `<div class="mat-tab-head"><p class="subheading">${tents.length} tente${tents.length > 1 ? 's' : ''} enregistrée${tents.length > 1 ? 's' : ''}.</p><button class="button small" data-act="add-tent">+ Tente</button></div>${groups.length ? groups.map(g => `<section class="mat-tent-group"><h4>${esc(g.label)}<span class="recipe-count">${g.items.length}</span></h4><div class="mat-tent-grid">${g.items.map(t => `<article class="mat-tent"><span class="mat-tent-icon">${icon(t.kind)}</span><div class="mat-tent-main"><strong>${esc(t.name)}</strong><span class="mat-tent-kind">${esc(g.label)}</span>${t.notes ? `<p>${esc(t.notes)}</p>` : '<p class="muted">Pas de note.</p>'}</div><div class="mat-tent-actions">${iconButton('edit-tent', t.id, `Modifier ${t.name}`, ICON_EDIT)}${iconButton('delete-tent', t.id, `Supprimer ${t.name}`, ICON_TRASH, 'danger')}</div></article>`).join('')}</div></section>`).join('') : '<p class="empty">Aucune tente enregistrée.</p>'}`;
  }

  function paint() {
    const missing = totalMissing(items);
    const tabs = [['missing', `Objets manquants${missing ? ` (${missing})` : ''}`], ['trunks', `Malles (${trunks.length})`], ['tents', `Tentes (${tents.length})`]];
    root.innerHTML = `<section class="card mat-root"><div class="mat-top"><div class="segmented mat-tabs" role="tablist" aria-label="Matériel">${tabs.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${tab === id}" class="${id === 'missing' && missing ? 'has-missing' : ''}">${esc(label)}</button>`).join('')}</div><div class="mat-export"><button class="button secondary small" data-act="export-pdf">PDF daté</button><button class="button secondary small" data-act="export-xlsx">Excel daté</button></div></div>${notice ? `<p class="notice" role="alert">${esc(notice)}</p>` : ''}<div class="mat-panel">${tab === 'trunks' ? trunksTab() : tab === 'tents' ? tentsTab() : missingTab()}</div></section>`;
    root.querySelectorAll('details.mat-trunk').forEach(d => d.addEventListener('toggle', () => { d.open ? open.add(d.dataset.trunk) : open.delete(d.dataset.trunk); }));
  }

  // ── Formulaires (fenêtre modale légère, mêmes styles que le reste du site) ──
  function dialog(title, fields, onSave, { submit = 'Enregistrer' } = {}) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="mat-modal-title"><h2 id="mat-modal-title">${esc(title)}</h2><div class="form-grid">${fields}</div><div class="notice" data-modal-error></div><div class="modal-actions"><button type="button" class="button secondary" data-cancel>Annuler</button><button class="button">${esc(submit)}</button></div></form>`;
    document.body.append(backdrop);
    const close = () => { document.removeEventListener('keydown', onKey); backdrop.remove(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    backdrop.querySelector('[data-cancel]').onclick = close;
    backdrop.onclick = e => { if (e.target === backdrop) close(); };
    backdrop.querySelector('input:not([type=radio]),textarea,select')?.focus();
    backdrop.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const button = e.target.querySelector('.modal-actions .button:not(.secondary)');
      button.disabled = true;
      try { await onSave(Object.fromEntries(new FormData(e.target))); close(); await refresh(); }
      catch (error) { backdrop.querySelector('[data-modal-error]').textContent = error.message || 'Enregistrement impossible.'; button.disabled = false; }
    };
  }

  const check = ({ error }) => { if (error) throw new Error(error.message); };
  const trunkOptions = selected => `<option value="">Hors malle</option>${[...trunks].sort((a, b) => (a.position - b.position) || byName(a, b)).map(t => `<option value="${esc(t.id)}" ${t.id === selected ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}`;
  const nextPosition = list => (list.length ? Math.max(...list.map(x => x.position || 0)) + 1 : 0);

  function trunkForm(trunk) {
    const color = SAFE_COLOR(trunk?.color || TRUNK_COLORS[trunks.length % TRUNK_COLORS.length]);
    dialog(trunk ? 'Modifier la malle' : 'Nouvelle malle', `<div class="wide"><label>Nom de la malle<input class="field" name="name" value="${esc(trunk?.name || '')}" required maxlength="80" placeholder="Ex. Malle cuisine"></label></div><div class="wide"><label>Lieu de stockage<input class="field" name="location" value="${esc(trunk?.location || '')}" maxlength="200" placeholder="Ex. Local scout, armoire du fond"></label></div><fieldset class="wide chip-fieldset"><legend>Couleur</legend><div class="chip-group">${TRUNK_COLORS.map(c => `<label class="chip-choice mat-swatch"><input type="radio" name="color" value="${c}" ${c.toLowerCase() === color.toLowerCase() ? 'checked' : ''}><span style="--c:${c}" aria-label="${c}"></span></label>`).join('')}</div></fieldset><div class="wide"><label>Description de la malle<textarea class="field" name="notes" rows="3" maxlength="1000" placeholder="À quoi sert-elle, ce qu'elle contient en gros, particularités…">${esc(trunk?.notes || '')}</textarea></label></div>`, async v => {
      const row = { name: v.name.trim(), color: v.color, location: (v.location || '').trim() || null, notes: (v.notes || '').trim() || null, updated_at: new Date().toISOString() };
      if (!row.name) throw new Error('Donne un nom à la malle.');
      if (trunk) check(await supabase.from('equipment_trunks').update(row).eq('id', trunk.id));
      else { const { data, error } = await supabase.from('equipment_trunks').insert({ ...row, position: nextPosition(trunks) }).select('id').single(); check({ error }); open.add(data.id); }
    });
  }

  function itemForm(item, trunkId = null) {
    dialog(item ? 'Modifier l’objet' : 'Nouvel objet', `<div class="wide"><label>Objet<input class="field" name="label" value="${esc(item?.label || '')}" required maxlength="160" placeholder="Ex. Casserole 10 L"></label></div><div><label>Quantité voulue<input class="field" name="quantity" type="number" min="1" max="999" value="${esc(item?.quantity ?? 1)}" required></label></div><div><label>Quantité présente<input class="field" name="found" type="number" min="0" max="999" value="${esc(item?.found ?? 0)}" required></label></div><div class="wide"><label>Malle<select name="trunk_id">${trunkOptions(item ? item.trunk_id : trunkId)}</select></label></div>`, async v => {
      const label = v.label.trim();
      if (!label) throw new Error('Donne un nom à l’objet.');
      const { quantity, found } = clampFound(v.quantity, v.found);
      const trunk_id = v.trunk_id || null;
      const row = { label, quantity, found, trunk_id, updated_at: new Date().toISOString() };
      if (item) check(await supabase.from('equipment_items').update(row).eq('id', item.id));
      else check(await supabase.from('equipment_items').insert({ ...row, position: nextPosition(items.filter(i => i.trunk_id === trunk_id)) }));
      if (trunk_id) open.add(trunk_id);
    });
  }

  function bulkForm(trunkId) {
    dialog('Ajouter plusieurs objets', `<div class="wide"><label>Malle<select name="trunk_id">${trunkOptions(trunkId)}</select></label></div><div class="wide"><label>Un objet par ligne<textarea class="field" name="lines" rows="8" placeholder="3 casseroles&#10;2x louches&#10;planche à découper" required></textarea></label><small class="muted">Un nombre au début donne la quantité voulue (« 3 casseroles », « 2x louches »). Les objets sont ajoutés comme manquants : coche-les au fur et à mesure.</small></div>`, async v => {
      const parsed = parseBulkItems(v.lines);
      if (!parsed.length) throw new Error('Écris au moins un objet.');
      const trunk_id = v.trunk_id || null;
      let position = nextPosition(items.filter(i => i.trunk_id === trunk_id));
      check(await supabase.from('equipment_items').insert(parsed.map(p => ({ trunk_id, label: p.label, quantity: p.quantity, found: 0, position: position++ }))));
      if (trunk_id) open.add(trunk_id);
    }, { submit: 'Ajouter' });
  }

  function tentForm(tent) {
    const kind = tent?.kind || TENT_KINDS[0][0];
    const kinds = TENT_KINDS.some(([v]) => v === kind) ? TENT_KINDS : [...TENT_KINDS, [kind, kind]];
    dialog(tent ? 'Modifier la tente' : 'Nouvelle tente', `<div class="wide"><label>Nom de la tente<input class="field" name="name" value="${esc(tent?.name || '')}" required maxlength="80" placeholder="Ex. Tente 7"></label></div><fieldset class="wide chip-fieldset"><legend>Type</legend><div class="chip-group">${kinds.map(([value, label]) => `<label class="chip-choice"><input type="radio" name="kind" value="${esc(value)}" ${value === kind ? 'checked' : ''}><span>${esc(label)}</span></label>`).join('')}</div></fieldset><div class="wide"><label>Notes<textarea class="field" name="notes" rows="4" maxlength="2000" placeholder="État, pièces manquantes, particularités…">${esc(tent?.notes || '')}</textarea></label></div>`, async v => {
      const row = { name: v.name.trim(), kind: v.kind, notes: (v.notes || '').trim() || null, updated_at: new Date().toISOString() };
      if (!row.name) throw new Error('Donne un nom à la tente.');
      if (tent) check(await supabase.from('equipment_tents').update(row).eq('id', tent.id));
      else check(await supabase.from('equipment_tents').insert(row));
    });
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  async function refresh() { if (await load()) paint(); }
  const model = () => buildExportModel({ trunks, items, tents, kinds: TENT_KINDS, date: new Date() });

  async function exportXlsx() {
    const XLSX = await loadXlsxLibrary();
    const m = model();
    const wb = XLSX.utils.book_new();
    for (const sheet of buildWorkbookSheets(m, staffName)) {
      const ws = XLSX.utils.aoa_to_sheet(sheet.aoa);
      ws['!cols'] = sheet.widths.map(wch => ({ wch }));
      XLSX.utils.book_append_sheet(wb, ws, sheet.title);
    }
    XLSX.writeFileXLSX(wb, exportFileName(staffName, m.date, 'xlsx'));
  }

  const actions = {
    'add-trunk': () => trunkForm(null),
    'edit-trunk': id => trunkForm(trunks.find(t => t.id === id)),
    'delete-trunk': async id => {
      const trunk = trunks.find(t => t.id === id), count = items.filter(i => i.trunk_id === id).length;
      if (!trunk || !confirm(`Supprimer la malle « ${trunk.name} »${count ? ` et ses ${count} objet${count > 1 ? 's' : ''}` : ''} ? Cette action est définitive.`)) return;
      check(await supabase.from('equipment_trunks').delete().eq('id', id)); open.delete(id);
    },
    'add-item': id => itemForm(null, id),
    'add-loose': () => itemForm(null, null),
    'bulk-items': id => bulkForm(id),
    'edit-item': id => itemForm(items.find(i => i.id === id)),
    'uncheck-all': async id => {
      if (!confirm('Tout décocher dans cette malle ? Les objets repasseront en « manquants ». Utile pour recommencer un inventaire.')) return;
      check(await supabase.from('equipment_items').update({ found: 0, updated_at: new Date().toISOString() }).eq('trunk_id', id).gt('found', 0));
    },
    'check-all': async id => {
      for (const item of items.filter(i => i.trunk_id === id && !isComplete(i))) check(await supabase.from('equipment_items').update({ found: item.quantity, updated_at: new Date().toISOString() }).eq('id', item.id));
    },
    'add-tent': () => tentForm(null),
    'edit-tent': id => tentForm(tents.find(t => t.id === id)),
    'delete-tent': async id => {
      const tent = tents.find(t => t.id === id);
      if (!tent || !confirm(`Supprimer la tente « ${tent.name} » ?`)) return;
      check(await supabase.from('equipment_tents').delete().eq('id', id));
    },
    'export-pdf': () => { printCamp(printHtml(model(), staffName)); return false; },
    'export-xlsx': async () => { await exportXlsx(); return false; }
  };

  root.addEventListener('click', async e => {
    const tabButton = e.target.closest('[data-tab]');
    if (tabButton) { tab = lastTab = tabButton.dataset.tab; paint(); return; }
    const button = e.target.closest('[data-act]');
    if (!button) return;
    try {
      notice = '';
      const result = await actions[button.dataset.act]?.(button.dataset.id);
      if (result !== false && !document.querySelector('.modal-backdrop')) await refresh();
    } catch (error) { notice = error.message || 'Action impossible.'; paint(); }
  });

  root.addEventListener('change', async e => {
    const box = e.target.closest('[data-toggle-item]');
    if (!box) return;
    const item = items.find(i => i.id === box.dataset.toggleItem);
    if (!item) return;
    const found = toggledFound(item), before = item.found;
    item.found = found; paint();
    const { error } = await supabase.from('equipment_items').update({ found, updated_at: new Date().toISOString() }).eq('id', item.id);
    if (error) { item.found = before; notice = error.message; paint(); }
  });

  if (await load()) paint();
}
