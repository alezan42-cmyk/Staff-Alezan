// Page du rôle « Centrale - Matos » : objets manquants, malles et objets sans malle (check-lists), listes « à prendre »,
// plan de la centrale et tentes. Données : equipment_* (réservées aux chefs, migrations 20270117 et 20270122).
import { esc } from '../lib/escape-html.js';
import { openDialog } from '../components/dialog.js';
import { downloadXlsx } from '../lib/xlsx-writer.js';
import { printCamp } from '../lib/camp-export.js';
import { TENT_KINDS, TRUNK_COLORS, PACK_LIST_SUGGESTIONS, MATERIEL_ROOM_GRID, ZONE_COLORS } from '../config/staff.config.js';
import {
  trunkProgress, missingByTrunk, totalMissing, missingCount, isComplete, sortItems, byName, parseBulkItems, toggledFound, clampFound,
  tentsByKind, buildExportModel, buildWorkbookSheets, printHtml, exportFileName, looseItems, LOOSE_LABEL
} from '../lib/materiel.js';
import { sortPackItems, sortPackLists, packProgress, buildPackModel, packSheets, packPrintHtml, parseBulkItems as parsePackBulk } from '../lib/pack-lists.js';
import { roomZones, openings, trunksInZone, unplacedTrunks, zoneRow, moveRect, resizeRect, clampOpening, cellsFromPixels, KIND_LABEL, SIDES } from '../lib/materiel-plan.js';

const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';
const ICON_TENT = '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 7 5 40h38Z"/><path d="M24 7v33"/><path d="M24 40 16 40M24 40l8 0"/></svg>';
const ICON_TENT_EVENT = '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20 24 9l19 11"/><path d="M8 20v20h32V20"/><path d="M19 40V28h10v12"/></svg>';
const ICON_PIN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
const ICON_PLAN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h9V3M12 12v9"/></svg>';
const SAFE_ZONE = color => (/^#[0-9a-f]{6}$/i.test(color || '') ? color : ZONE_COLORS[0]);
const SAFE_COLOR = color => (/^#[0-9a-f]{6}$/i.test(color || '') ? color : TRUNK_COLORS[0]);

let lastTab = 'missing';
let lastOpen = new Set();
let lastPackList = null;
let lastEditPlan = false;

export async function mountMateriel({ root, supabase, staffName = '' }) {
  let trunks = [], items = [], tents = [], zones = [], packLists = [], packItems = [], notice = '';
  let tab = lastTab, editPlan = lastEditPlan, packListId = lastPackList;
  const open = lastOpen;

  async function load() {
    const [t, i, k, z, pl, pi] = await Promise.all([
      supabase.from('equipment_trunks').select('*').order('position').order('name'),
      supabase.from('equipment_items').select('*').order('position').order('label'),
      supabase.from('equipment_tents').select('*').order('name'),
      supabase.from('equipment_zones').select('*').order('position').order('name'),
      supabase.from('equipment_pack_lists').select('*').order('position').order('name'),
      supabase.from('equipment_pack_items').select('*').order('position').order('label')
    ]);
    const error = t.error || i.error || k.error || z.error || pl.error || pi.error;
    if (error) { root.innerHTML = `<section class="card"><h3>Centrale - Matos</h3><p class="subheading">Impossible de charger le matériel (accès réservé aux chefs).</p><p class="notice">${esc(error.message)}</p></section>`; return false; }
    trunks = t.data || []; items = i.data || []; tents = k.data || []; zones = z.data || []; packLists = sortPackLists(pl.data || []); packItems = pi.data || [];
    if (!packLists.some(l => l.id === packListId)) packListId = lastPackList = packLists[0]?.id || null;
    return true;
  }

  // ── Affichage ──────────────────────────────────────────────────────────────
  const iconButton = (act, id, label, icon, extra = '') => `<button type="button" class="icon-button ${extra}" data-act="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;

  function itemRow(item, { showTrunk = false } = {}) {
    const done = isComplete(item), partial = !done && item.found > 0;
    const trunk = showTrunk ? trunks.find(t => t.id === item.trunk_id) : null;
    return `<li class="mat-item ${done ? 'is-done' : ''}"><label class="mat-check"><input type="checkbox" data-toggle-item="${esc(item.id)}" ${done ? 'checked' : ''} aria-label="${esc(item.label)}"><span class="mat-label">${esc(item.label)}${item.note ? `<small class="mat-note">${esc(item.note)}</small>` : ''}</span></label>${item.quantity > 1 || partial ? `<span class="mat-qty ${partial ? 'is-partial' : ''}">${partial ? `${item.found}/${item.quantity}` : `×${item.quantity}`}</span>` : ''}${trunk ? `<span class="mat-where">${esc(trunk.name)}</span>` : ''}${iconButton('edit-item', item.id, `Modifier ${item.label}`, ICON_EDIT)}</li>`;
  }

  function missingTab() {
    const groups = missingByTrunk(trunks, items);
    const count = totalMissing(items);
    const body = groups.length
      ? groups.map(g => `<section class="mat-missing-group"><h4><span class="mat-dot" style="--c:${g.trunk ? SAFE_COLOR(g.trunk.color) : '#8a949e'}"></span>${esc(g.trunk ? g.trunk.name : LOOSE_LABEL)}<span class="recipe-count">${g.items.length}</span></h4><ul class="mat-list">${g.items.map(item => `<li class="mat-item"><label class="mat-check"><input type="checkbox" data-toggle-item="${esc(item.id)}" aria-label="Marquer ${esc(item.label)} comme retrouvé"><span class="mat-label">${esc(item.label)}</span></label><span class="mat-qty is-missing">manque ${missingCount(item)}${item.quantity > 1 ? ` / ${item.quantity}` : ''}</span>${iconButton('edit-item', item.id, `Modifier ${item.label}`, ICON_EDIT)}</li>`).join('')}</ul></section>`).join('')
      : `<p class="empty">${trunks.length || items.length ? 'Rien ne manque : toutes les check-lists sont complètes. 🎉' : 'Aucune malle pour le moment. Crée ta première malle dans l’onglet « Malles ».'}</p>`;
    return `<div class="mat-tab-head"><p class="subheading">${count ? `${count} objet${count > 1 ? 's' : ''} à retrouver ou à racheter. Coche un objet quand il est retrouvé.` : 'Les objets non cochés dans les malles apparaissent ici.'}</p><button class="button small" data-act="add-loose">+ Objet manquant</button></div>${body}`;
  }

  // Une « carte » = une check-list : une malle, ou le groupe « Sans malle » (trunk = null).
  function listCard(trunk) {
    const id = trunk ? trunk.id : 'loose';
    const list = sortItems(trunk ? items.filter(i => i.trunk_id === trunk.id) : looseItems(items));
    const p = trunkProgress(list);
    const color = SAFE_COLOR(trunk ? trunk.color : '#8a949e');
    const zone = trunk ? zones.find(z => z.id === trunk.zone_id) : null;
    const place = trunk && trunk.location ? `<span class="mat-lid-place">${ICON_PIN}${esc(trunk.location)}</span>` : '';
    const inZone = zone ? `<span class="mat-lid-place">${ICON_PLAN}${esc(zone.name)}</span>` : '';
    const empty = trunk ? 'Check-list vide : ajoute ce que la malle doit contenir.' : 'Aucun objet sans malle : tables, chaises, groupe électrogène… ajoute-les ici.';
    return `<details class="mat-trunk ${trunk ? '' : 'is-loose'}" data-trunk="${esc(id)}" style="--c:${color}" ${open.has(id) ? 'open' : ''}><summary class="mat-lid"><span class="mat-lid-name">${esc(trunk ? trunk.name : 'Objets sans malle')}</span>${place}${inZone}<span class="mat-lid-meta">${p.lines ? (p.missing ? `${p.missing} manquant${p.missing > 1 ? 's' : ''}` : 'Complet ✓') : 'Vide'}</span><span class="mat-clasp" aria-hidden="true"></span></summary><div class="mat-body"><div class="mat-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}" aria-label="Progression de ${esc(trunk ? trunk.name : 'objets sans malle')}"><span style="width:${p.percent}%"></span></div><div class="mat-progress-meta"><span>${p.found} / ${p.total} objets</span><span>${p.percent} %</span></div>${trunk && trunk.notes ? `<p class="mat-notes">${esc(trunk.notes)}</p>` : ''}${list.length ? `<ul class="mat-list">${list.map(item => itemRow(item)).join('')}</ul>` : `<p class="empty small">${empty}</p>`}<div class="mat-actions"><button class="button small" data-act="add-item" data-id="${esc(trunk ? trunk.id : '')}">+ Objet</button><button class="button secondary small" data-act="bulk-items" data-id="${esc(trunk ? trunk.id : '')}">+ Plusieurs</button>${list.some(i => i.found > 0) ? `<button class="button secondary small" data-act="uncheck-all" data-id="${esc(id)}">Tout décocher</button>` : ''}${list.some(i => !isComplete(i)) ? `<button class="button secondary small" data-act="check-all" data-id="${esc(id)}">Tout cocher</button>` : ''}${trunk ? `<span class="mat-spacer"></span>${iconButton('edit-trunk', trunk.id, `Modifier la malle ${trunk.name}`, ICON_EDIT)}${iconButton('delete-trunk', trunk.id, `Supprimer la malle ${trunk.name}`, ICON_TRASH, 'danger')}` : ''}</div></div></details>`;
  }

  function trunksTab() {
    const sorted = [...trunks].sort((a, b) => (a.position - b.position) || byName(a, b));
    return `<div class="mat-tab-head"><p class="subheading">Une malle = une check-list de ce qu’elle doit contenir. Les objets rangés hors d’une malle ont leur propre liste, en dessous.</p><button class="button small" data-act="add-trunk">+ Malle</button></div>${sorted.length ? `<div class="mat-trunk-grid">${sorted.map(listCard).join('')}</div>` : '<p class="empty">Aucune malle enregistrée.</p>'}<h4 class="mat-section-title">Sans malle</h4><div class="mat-trunk-grid">${listCard(null)}</div>`;
  }

  // ── Listes « à prendre » ────────────────────────────────────────────────────
  function packTab() {
    const list = packLists.find(l => l.id === packListId);
    const chips = packLists.map(l => `<button type="button" class="chip-choice-button" data-pick-list="${esc(l.id)}" aria-pressed="${l.id === packListId}">${esc(l.name)}</button>`).join('');
    const suggestions = PACK_LIST_SUGGESTIONS.filter(n => !packLists.some(l => l.name.toLowerCase() === n.toLowerCase()));
    const head = `<div class="mat-tab-head"><p class="subheading">Ce qu’il faut charger pour un événement (24h vélo, camp…). Coche au fur et à mesure du chargement.</p><button class="button small" data-act="add-pack-list">+ Liste</button></div>`;
    if (!packLists.length) return `${head}<p class="empty">Aucune liste pour le moment. Crée-en une, par exemple :</p><div class="mat-suggest">${suggestions.map(n => `<button type="button" class="button secondary small" data-act="quick-pack-list" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
    const rows = sortPackItems(packItems.filter(i => i.list_id === list.id));
    const p = packProgress(rows);
    return `${head}<div class="mat-pack-picker" role="group" aria-label="Listes">${chips}</div><section class="mat-pack"><header><h4>${esc(list.name)}</h4><span class="mat-lid-meta">${p.lines ? `${p.packed}/${p.lines} chargés` : 'Vide'}</span></header>${list.notes ? `<p class="mat-notes">${esc(list.notes)}</p>` : ''}<div class="mat-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}" aria-label="Chargement de ${esc(list.name)}"><span style="width:${p.percent}%"></span></div>${rows.length ? `<ul class="mat-list">${rows.map(i => `<li class="mat-item ${i.packed ? 'is-done' : ''}"><label class="mat-check"><input type="checkbox" data-toggle-pack="${esc(i.id)}" ${i.packed ? 'checked' : ''} aria-label="${esc(i.label)}"><span class="mat-label">${esc(i.label)}${i.note ? `<small class="mat-note">${esc(i.note)}</small>` : ''}</span></label>${i.quantity > 1 ? `<span class="mat-qty">×${i.quantity}</span>` : ''}${iconButton('edit-pack-item', i.id, `Modifier ${i.label}`, ICON_EDIT)}</li>`).join('')}</ul>` : '<p class="empty small">Liste vide : ajoute les objets à prendre.</p>'}<div class="mat-actions"><button class="button small" data-act="add-pack-item" data-id="${esc(list.id)}">+ Objet</button><button class="button secondary small" data-act="bulk-pack" data-id="${esc(list.id)}">+ Plusieurs</button>${rows.some(i => i.packed) ? `<button class="button secondary small" data-act="uncheck-pack" data-id="${esc(list.id)}">Tout décocher</button>` : ''}${rows.some(i => !i.packed) ? `<button class="button secondary small" data-act="check-pack" data-id="${esc(list.id)}">Tout cocher</button>` : ''}<span class="mat-spacer"></span><button class="button secondary small" data-act="copy-pack-list" data-id="${esc(list.id)}">Dupliquer</button>${iconButton('edit-pack-list', list.id, `Modifier la liste ${list.name}`, ICON_EDIT)}${iconButton('delete-pack-list', list.id, `Supprimer la liste ${list.name}`, ICON_TRASH, 'danger')}</div></section>`;
  }

  // ── Plan de la centrale ─────────────────────────────────────────────────────
  const grid = MATERIEL_ROOM_GRID;
  const pct = (v, total) => `${((v / total) * 100).toFixed(3)}%`;
  const rectStyle = z => `left:${pct(z.x, grid.cols)};top:${pct(z.y, grid.rows)};width:${pct(z.w, grid.cols)};height:${pct(z.h, grid.rows)}`;

  function planTab() {
    const zs = roomZones(zones), ops = openings(zones);
    const free = unplacedTrunks(trunks, zones);
    const tools = editPlan ? `<button class="button small" data-act="add-zone">+ Zone</button><button class="button secondary small" data-act="add-door">+ Porte</button><button class="button secondary small" data-act="add-window">+ Fenêtre</button><button class="button secondary small" data-act="toggle-plan-edit">Terminer</button>` : `<button class="button small" data-act="toggle-plan-edit">Modifier le plan</button>`;
    const zoneHtml = zs.map(z => `<div class="mat-zone" tabindex="0" role="button" data-zone="${esc(z.id)}" aria-label="${esc(z.name)}" style="${rectStyle(z)};--zc:${SAFE_ZONE(z.color)}"><strong>${esc(z.name)}</strong>${trunksInZone(trunks, z).map(t => `<span class="mat-zone-trunk" style="--c:${SAFE_COLOR(t.color)}">${esc(t.name)}</span>`).join('')}${editPlan ? '<span class="mat-handle" data-handle aria-hidden="true"></span>' : ''}</div>`).join('');
    const opHtml = ops.map(o => `<div class="mat-opening is-${o.kind} side-${o.side}" tabindex="0" role="button" data-zone="${esc(o.id)}" aria-label="${esc(o.name)}" style="${rectStyle(o)}"><span>${esc(o.name)}</span>${editPlan ? '<span class="mat-handle" data-handle aria-hidden="true"></span>' : ''}</div>`).join('');
    const rowFor = z => `<li class="mat-item"><span class="mat-label">${z.kind === 'zone' ? `<span class="mat-dot" style="--c:${SAFE_ZONE(z.color)}"></span>` : ''}${esc(z.name)}<small class="mat-note">${KIND_LABEL[z.kind]}${z.kind === 'zone' ? ` · ${trunksInZone(trunks, z).map(t => t.name).join(', ') || 'aucune malle'}` : ''}</small></span>${iconButton('edit-zone', z.id, `Modifier ${z.name}`, ICON_EDIT)}${iconButton('delete-zone', z.id, `Supprimer ${z.name}`, ICON_TRASH, 'danger')}</li>`;
    return `<div class="mat-tab-head"><p class="subheading">${editPlan ? 'Glisse une zone pour la déplacer, tire le coin pour la redimensionner, touche-la pour la renommer et choisir ses malles.' : 'Où chaque malle est rangée dans la centrale. Touche une zone pour voir et changer son contenu.'}</p><div class="mat-plan-tools">${tools}</div></div><div class="mat-plan-wrap"><div class="mat-plan ${editPlan ? 'is-editing' : ''}" data-plan style="--cols:${grid.cols};--rows:${grid.rows};aspect-ratio:${grid.cols}/${grid.rows}">${zoneHtml}${opHtml}${zs.length || ops.length ? '' : '<p class="mat-plan-empty">Plan vide : passe en « Modifier le plan » pour ajouter la première zone.</p>'}</div></div>${free.length ? `<div class="mat-unplaced"><strong>Malles non placées</strong>${free.map(t => `<button type="button" class="mat-zone-trunk" style="--c:${SAFE_COLOR(t.color)}" data-act="edit-trunk" data-id="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>` : ''}${zones.length ? `<details class="fold"><summary>Zones et ouvertures (${zones.length})</summary><ul class="mat-list">${zones.map(rowFor).join('')}</ul></details>` : ''}`;
  }

  function tentsTab() {
    const groups = tentsByKind(tents, TENT_KINDS);
    const icon = kind => (kind === 't-event' ? ICON_TENT_EVENT : ICON_TENT);
    return `<div class="mat-tab-head"><p class="subheading">${tents.length} tente${tents.length > 1 ? 's' : ''} enregistrée${tents.length > 1 ? 's' : ''}.</p><button class="button small" data-act="add-tent">+ Tente</button></div>${groups.length ? groups.map(g => `<section class="mat-tent-group"><h4>${esc(g.label)}<span class="recipe-count">${g.items.length}</span></h4><div class="mat-tent-grid">${g.items.map(t => `<article class="mat-tent"><span class="mat-tent-icon">${icon(t.kind)}</span><div class="mat-tent-main"><strong>${esc(t.name)}</strong><span class="mat-tent-kind">${esc(g.label)}</span>${t.notes ? `<p>${esc(t.notes)}</p>` : '<p class="muted">Pas de note.</p>'}</div><div class="mat-tent-actions">${iconButton('edit-tent', t.id, `Modifier ${t.name}`, ICON_EDIT)}${iconButton('delete-tent', t.id, `Supprimer ${t.name}`, ICON_TRASH, 'danger')}</div></article>`).join('')}</div></section>`).join('') : '<p class="empty">Aucune tente enregistrée.</p>'}`;
  }

  function paint() {
    const missing = totalMissing(items);
    const tabs = [['missing', `Manquants${missing ? ` (${missing})` : ''}`], ['trunks', `Malles (${trunks.length})`], ['pack', `À prendre${packLists.length ? ` (${packLists.length})` : ''}`], ['plan', 'Plan'], ['tents', `Tentes (${tents.length})`]];
    root.innerHTML = `<section class="card mat-root"><div class="mat-top"><div class="segmented mat-tabs" role="tablist" aria-label="Matériel">${tabs.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${tab === id}" class="${id === 'missing' && missing ? 'has-missing' : ''}">${esc(label)}</button>`).join('')}</div><div class="mat-export"><button class="button secondary small" data-act="export-pdf">${tab === 'pack' ? 'PDF de la liste' : 'PDF daté'}</button><button class="button secondary small" data-act="export-xlsx">${tab === 'pack' ? 'Excel de la liste' : 'Excel daté'}</button></div></div>${notice ? `<p class="notice" role="alert">${esc(notice)}</p>` : ''}<div class="mat-panel">${tab === 'trunks' ? trunksTab() : tab === 'pack' ? packTab() : tab === 'plan' ? planTab() : tab === 'tents' ? tentsTab() : missingTab()}</div></section>`;
    root.querySelectorAll('details.mat-trunk').forEach(d => d.addEventListener('toggle', () => { d.open ? open.add(d.dataset.trunk) : open.delete(d.dataset.trunk); }));
  }

  // ── Formulaires (fenêtre modale légère, mêmes styles que le reste du site) ──
  const dialog = (title, fields, onSave, { submit } = {}) => openDialog({ title, fields, onSave, onDone: refresh, submit });

  const check = ({ error }) => { if (error) throw new Error(error.message); };
  const trunkOptions = selected => `<option value="">${LOOSE_LABEL}</option>${[...trunks].sort((a, b) => (a.position - b.position) || byName(a, b)).map(t => `<option value="${esc(t.id)}" ${t.id === selected ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}`;
  const nextPosition = list => (list.length ? Math.max(...list.map(x => x.position || 0)) + 1 : 0);

  function trunkForm(trunk) {
    const color = SAFE_COLOR(trunk?.color || TRUNK_COLORS[trunks.length % TRUNK_COLORS.length]);
    dialog(trunk ? 'Modifier la malle' : 'Nouvelle malle', `<div class="wide"><label>Nom de la malle<input class="field" name="name" value="${esc(trunk?.name || '')}" required maxlength="80" placeholder="Ex. Malle cuisine"></label></div><div class="wide"><label>Lieu de stockage<input class="field" name="location" value="${esc(trunk?.location || '')}" maxlength="200" placeholder="Ex. Local scout, armoire du fond"></label></div><fieldset class="wide chip-fieldset"><legend>Couleur</legend><div class="chip-group">${TRUNK_COLORS.map(c => `<label class="chip-choice mat-swatch"><input type="radio" name="color" value="${c}" ${c.toLowerCase() === color.toLowerCase() ? 'checked' : ''}><span style="--c:${c}" aria-label="${c}"></span></label>`).join('')}</div></fieldset>${roomZones(zones).length ? `<div class="wide"><label>Emplacement dans la centrale<select name="zone_id"><option value="">Non placée</option>${roomZones(zones).map(z => `<option value="${esc(z.id)}" ${trunk?.zone_id === z.id ? 'selected' : ''}>${esc(z.name)}</option>`).join('')}</select></label></div>` : ''}<div class="wide"><label>Description de la malle<textarea class="field" name="notes" rows="3" maxlength="1000" placeholder="À quoi sert-elle, ce qu'elle contient en gros, particularités…">${esc(trunk?.notes || '')}</textarea></label></div>`, async v => {
      const row = { name: v.name.trim(), color: v.color, location: (v.location || '').trim() || null, ...('zone_id' in v ? { zone_id: v.zone_id || null } : {}), notes: (v.notes || '').trim() || null, updated_at: new Date().toISOString() };
      if (!row.name) throw new Error('Donne un nom à la malle.');
      if (trunk) check(await supabase.from('equipment_trunks').update(row).eq('id', trunk.id));
      else { const { data, error } = await supabase.from('equipment_trunks').insert({ ...row, position: nextPosition(trunks) }).select('id').single(); check({ error }); open.add(data.id); }
    });
  }

  function itemForm(item, trunkId = null) {
    dialog(item ? 'Modifier l’objet' : 'Nouvel objet', `<div class="wide"><label>Objet<input class="field" name="label" value="${esc(item?.label || '')}" required maxlength="160" placeholder="Ex. Casserole 10 L"></label></div><div><label>Quantité voulue<input class="field" name="quantity" type="number" min="1" max="999" value="${esc(item?.quantity ?? 1)}" required></label></div><div><label>Quantité présente<input class="field" name="found" type="number" min="0" max="999" value="${esc(item?.found ?? 0)}" required></label></div><div class="wide"><label>Malle<select name="trunk_id">${trunkOptions(item ? item.trunk_id : trunkId)}</select></label></div><div class="wide"><label>Remarque (état, pièce manquante…)<input class="field" name="note" value="${esc(item?.note || '')}" maxlength="300" placeholder="Ex. 1 manque 3 éléments de poteau"></label></div>`, async v => {
      const label = v.label.trim();
      if (!label) throw new Error('Donne un nom à l’objet.');
      const { quantity, found } = clampFound(v.quantity, v.found);
      const trunk_id = v.trunk_id || null;
      const row = { label, quantity, found, trunk_id, note: (v.note || '').trim() || null, updated_at: new Date().toISOString() };
      if (item) check(await supabase.from('equipment_items').update(row).eq('id', item.id));
      else check(await supabase.from('equipment_items').insert({ ...row, position: nextPosition(items.filter(i => i.trunk_id === trunk_id)) }));
      open.add(trunk_id || 'loose');
    });
  }

  function bulkForm(trunkId) {
    dialog('Ajouter plusieurs objets', `<div class="wide"><label>Malle<select name="trunk_id">${trunkOptions(trunkId)}</select></label></div><div class="wide"><label>Un objet par ligne<textarea class="field" name="lines" rows="8" placeholder="3 casseroles&#10;2x louches&#10;planche à découper" required></textarea></label><small class="muted">Un nombre au début donne la quantité voulue (« 3 casseroles », « 2x louches »). Les objets sont ajoutés comme manquants : coche-les au fur et à mesure.</small></div>`, async v => {
      const parsed = parseBulkItems(v.lines);
      if (!parsed.length) throw new Error('Écris au moins un objet.');
      const trunk_id = v.trunk_id || null;
      let position = nextPosition(items.filter(i => i.trunk_id === trunk_id));
      check(await supabase.from('equipment_items').insert(parsed.map(p => ({ trunk_id, label: p.label, quantity: p.quantity, found: 0, position: position++ }))));
      open.add(trunk_id || 'loose');
    }, { submit: 'Ajouter' });
  }

  function packListForm(list, presetName = '') {
    dialog(list ? 'Modifier la liste' : 'Nouvelle liste « à prendre »', `<div class="wide"><label>Nom<input class="field" name="name" value="${esc(list?.name || presetName)}" required maxlength="80" placeholder="Ex. 24h vélo"></label></div><div class="wide"><label>Notes (date, lieu, consignes)<textarea class="field" name="notes" rows="3" maxlength="1000">${esc(list?.notes || '')}</textarea></label></div>`, async v => {
      const row = { name: v.name.trim(), notes: (v.notes || '').trim() || null, updated_at: new Date().toISOString() };
      if (!row.name) throw new Error('Donne un nom à la liste.');
      if (list) check(await supabase.from('equipment_pack_lists').update(row).eq('id', list.id));
      else { const { data, error } = await supabase.from('equipment_pack_lists').insert({ ...row, position: nextPosition(packLists) }).select('id').single(); check({ error }); packListId = lastPackList = data.id; }
    });
  }

  function packItemForm(item, listId) {
    dialog(item ? 'Modifier l’objet' : 'Nouvel objet à prendre', `<div class="wide"><label>Objet<input class="field" name="label" value="${esc(item?.label || '')}" required maxlength="160" placeholder="Ex. Tonnelle"></label></div><div><label>Quantité<input class="field" name="quantity" type="number" min="1" max="999" value="${esc(item?.quantity ?? 1)}" required></label></div><div class="wide"><label>Remarque<input class="field" name="note" value="${esc(item?.note || '')}" maxlength="300" placeholder="Ex. dans la malle jeux"></label></div>`, async v => {
      const label = v.label.trim();
      if (!label) throw new Error('Donne un nom à l’objet.');
      const row = { label, quantity: clampFound(v.quantity, 0).quantity, note: (v.note || '').trim() || null, updated_at: new Date().toISOString() };
      if (item) check(await supabase.from('equipment_pack_items').update(row).eq('id', item.id));
      else check(await supabase.from('equipment_pack_items').insert({ ...row, list_id: listId, packed: false, position: nextPosition(packItems.filter(i => i.list_id === listId)) }));
    });
  }

  function packBulkForm(listId) {
    dialog('Ajouter plusieurs objets', `<div class="wide"><label>Un objet par ligne<textarea class="field" name="lines" rows="8" required placeholder="2 tonnelles&#10;pharmacie&#10;4x tables"></textarea></label><small class="muted">Un nombre au début donne la quantité (« 2 tonnelles », « 4x tables »).</small></div>`, async v => {
      const parsed = parsePackBulk(v.lines);
      if (!parsed.length) throw new Error('Écris au moins un objet.');
      let position = nextPosition(packItems.filter(i => i.list_id === listId));
      check(await supabase.from('equipment_pack_items').insert(parsed.map(p => ({ list_id: listId, label: p.label, quantity: p.quantity, packed: false, position: position++ }))));
    }, { submit: 'Ajouter' });
  }

  function zoneForm(zone, kind = 'zone') {
    kind = zone?.kind || kind;
    const horizontal = z => z === 'top' || z === 'bottom';
    const base = zone || { kind, name: kind === 'door' ? 'Porte' : kind === 'window' ? 'Fenêtre' : '', x: 0, y: 0, w: kind === 'zone' ? 6 : 3, h: kind === 'zone' ? 5 : 3, side: kind === 'zone' ? null : 'right' };
    const color = SAFE_ZONE(base.color);
    const geometry = kind === 'zone'
      ? `<div><label>Colonne (de gauche)<input class="field" name="x" type="number" min="0" max="${grid.cols - 1}" value="${base.x}"></label></div><div><label>Ligne (du haut)<input class="field" name="y" type="number" min="0" max="${grid.rows - 1}" value="${base.y}"></label></div><div><label>Largeur (cases)<input class="field" name="w" type="number" min="1" max="${grid.cols}" value="${base.w}"></label></div><div><label>Hauteur (cases)<input class="field" name="h" type="number" min="1" max="${grid.rows}" value="${base.h}"></label></div>`
      : `<div class="wide"><label>Mur<select name="side">${SIDES.map(sd => `<option value="${sd}" ${sd === base.side ? 'selected' : ''}>${{ top: 'Haut', right: 'Droite', bottom: 'Bas', left: 'Gauche' }[sd]}</option>`).join('')}</select></label></div><div><label>Position le long du mur<input class="field" name="pos" type="number" min="0" max="${Math.max(grid.cols, grid.rows)}" value="${horizontal(base.side) ? base.x : base.y}"></label></div><div><label>Longueur (cases)<input class="field" name="len" type="number" min="1" max="${Math.max(grid.cols, grid.rows)}" value="${horizontal(base.side) ? base.w : base.h}"></label></div>`;
    const colors = kind === 'zone' ? `<fieldset class="wide chip-fieldset"><legend>Couleur</legend><div class="chip-group">${ZONE_COLORS.map(c => `<label class="chip-choice mat-swatch"><input type="radio" name="color" value="${c}" ${c.toLowerCase() === color.toLowerCase() ? 'checked' : ''}><span style="--c:${c}" aria-label="${c}"></span></label>`).join('')}</div></fieldset>` : '';
    const trunkBoxes = kind === 'zone' ? `<fieldset class="wide chip-fieldset"><legend>Malles rangées ici</legend>${trunks.length ? `<div class="mat-checklist">${[...trunks].sort((a, b) => (a.position - b.position) || byName(a, b)).map(t => `<label class="mat-check-row"><input type="checkbox" name="trunk_${esc(t.id)}" ${t.zone_id === zone?.id && zone ? 'checked' : ''}><span class="mat-dot" style="--c:${SAFE_COLOR(t.color)}"></span>${esc(t.name)}${t.zone_id && t.zone_id !== zone?.id ? `<small class="muted"> (aujourd’hui : ${esc(zones.find(z => z.id === t.zone_id)?.name || '—')})</small>` : ''}</label>`).join('')}</div>` : '<p class="muted">Aucune malle enregistrée.</p>'}</fieldset>` : '';
    const title = zone ? `Modifier : ${KIND_LABEL[kind].toLowerCase()}` : `Nouvelle ${KIND_LABEL[kind].toLowerCase()}`;
    dialog(title, `<div class="wide"><label>Nom<input class="field" name="name" value="${esc(base.name)}" required maxlength="120" placeholder="Ex. Malles cuisine"></label></div>${geometry}${colors}${trunkBoxes}<div class="wide"><label>Notes<textarea class="field" name="notes" rows="2" maxlength="500" placeholder="Ex. rien sur les palettes, accès libre devant la porte">${esc(base.notes || '')}</textarea></label></div>`, async v => {
      const geom = kind === 'zone' ? { x: v.x, y: v.y, w: v.w, h: v.h } : (horizontal(v.side) ? { side: v.side, x: v.pos, w: v.len } : { side: v.side, y: v.pos, h: v.len });
      const row = { ...zoneRow({ kind, name: v.name, color: v.color, notes: v.notes, ...geom }, grid), updated_at: new Date().toISOString() };
      let id = zone?.id;
      if (zone) check(await supabase.from('equipment_zones').update(row).eq('id', id));
      else { const { data, error } = await supabase.from('equipment_zones').insert({ ...row, position: nextPosition(zones) }).select('id').single(); check({ error }); id = data.id; }
      if (kind === 'zone') {
        for (const t of trunks) {
          const wanted = `trunk_${t.id}` in v, here = t.zone_id === id;
          if (wanted && !here) check(await supabase.from('equipment_trunks').update({ zone_id: id }).eq('id', t.id));
          if (!wanted && here) check(await supabase.from('equipment_trunks').update({ zone_id: null }).eq('id', t.id));
        }
      }
    });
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
  const model = () => buildExportModel({ trunks, items, tents, zones, kinds: TENT_KINDS, date: new Date() });

  const currentPack = () => packLists.find(l => l.id === packListId);
  const packModel = () => buildPackModel(currentPack(), packItems, new Date());

  function exportXlsx() {
    const palette = { creator: staffName || 'Staff' };
    if (tab === 'pack' && currentPack()) { const m = packModel(); downloadXlsx(packSheets(m, staffName), exportFileName(staffName, m.date, 'xlsx', m.name), palette); return; }
    const m = model();
    downloadXlsx(buildWorkbookSheets(m, staffName), exportFileName(staffName, m.date, 'xlsx'), palette);
  }

  // Plan : glisser / redimensionner à la souris ou au doigt, accroché à la grille.
  function startPlanDrag(event) {
    const el = event.target.closest('[data-zone]');
    const plan = root.querySelector('[data-plan]');
    if (!el || !plan || event.button > 0) return;
    const zone = zones.find(z => z.id === el.dataset.zone);
    if (!zone) return;
    if (!editPlan) return;
    event.preventDefault();
    const box = plan.getBoundingClientRect(), cellW = box.width / grid.cols, cellH = box.height / grid.rows;
    const resizing = Boolean(event.target.closest('[data-handle]'));
    const startX = event.clientX, startY = event.clientY, start = { ...zone };
    let current = { ...zone }, moved = false;
    el.setPointerCapture?.(event.pointerId);
    const fit = next => (next.kind === 'zone' ? next : clampOpening(next, grid));
    const move = e => {
      const dx = cellsFromPixels(e.clientX - startX, cellW), dy = cellsFromPixels(e.clientY - startY, cellH);
      if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 4) moved = true;
      const lockX = zone.kind !== 'zone' && (zone.side === 'left' || zone.side === 'right'), lockY = zone.kind !== 'zone' && (zone.side === 'top' || zone.side === 'bottom');
      const ddx = lockX ? 0 : dx, ddy = lockY ? 0 : dy;
      current = fit(resizing ? resizeRect(start, ddx, ddy, grid) : moveRect(start, ddx, ddy, grid));
      el.style.cssText = `${rectStyle(current)};${zone.kind === 'zone' ? `--zc:${SAFE_ZONE(zone.color)}` : ''}`;
    };
    const finish = async e => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', finish); el.removeEventListener('pointercancel', finish);
      if (!moved) { zoneForm(zone); return; }
      if (e.type === 'pointercancel') { paint(); return; }
      Object.assign(zone, { x: current.x, y: current.y, w: current.w, h: current.h });
      const { error } = await supabase.from('equipment_zones').update({ x: current.x, y: current.y, w: current.w, h: current.h, updated_at: new Date().toISOString() }).eq('id', zone.id);
      if (error) { Object.assign(zone, start); notice = error.message; }
      paint();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', finish); el.addEventListener('pointercancel', finish);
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
      { const q = supabase.from('equipment_items').update({ found: 0, updated_at: new Date().toISOString() }); check(await (id === 'loose' ? q.is('trunk_id', null) : q.eq('trunk_id', id)).gt('found', 0)); }
    },
    'check-all': async id => {
      for (const item of items.filter(i => (id === 'loose' ? !i.trunk_id : i.trunk_id === id) && !isComplete(i))) check(await supabase.from('equipment_items').update({ found: item.quantity, updated_at: new Date().toISOString() }).eq('id', item.id));
    },
    'add-pack-list': () => packListForm(null),
    'quick-pack-list': async name => { const { data, error } = await supabase.from('equipment_pack_lists').insert({ name, position: nextPosition(packLists) }).select('id').single(); check({ error }); packListId = lastPackList = data.id; },
    'edit-pack-list': () => packListForm(currentPack()),
    'delete-pack-list': async () => {
      const list = currentPack(), count = packItems.filter(i => i.list_id === list?.id).length;
      if (!list || !confirm(`Supprimer la liste « ${list.name} »${count ? ` et ses ${count} objet${count > 1 ? 's' : ''}` : ''} ? Cette action est définitive.`)) return;
      check(await supabase.from('equipment_pack_lists').delete().eq('id', list.id));
    },
    'copy-pack-list': async () => {
      const list = currentPack(); if (!list) return;
      const { data, error } = await supabase.from('equipment_pack_lists').insert({ name: `${list.name} (copie)`.slice(0, 80), notes: list.notes, position: nextPosition(packLists) }).select('id').single(); check({ error });
      const rows = sortPackItems(packItems.filter(i => i.list_id === list.id)).map((i, n) => ({ list_id: data.id, label: i.label, quantity: i.quantity, note: i.note, packed: false, position: n }));
      if (rows.length) check(await supabase.from('equipment_pack_items').insert(rows));
      packListId = lastPackList = data.id;
    },
    'add-pack-item': id => packItemForm(null, id),
    'bulk-pack': id => packBulkForm(id),
    'edit-pack-item': id => packItemForm(packItems.find(i => i.id === id)),
    'uncheck-pack': async id => check(await supabase.from('equipment_pack_items').update({ packed: false, updated_at: new Date().toISOString() }).eq('list_id', id).eq('packed', true)),
    'check-pack': async id => check(await supabase.from('equipment_pack_items').update({ packed: true, updated_at: new Date().toISOString() }).eq('list_id', id).eq('packed', false)),
    'toggle-plan-edit': () => { editPlan = lastEditPlan = !editPlan; paint(); return false; },
    'add-zone': () => zoneForm(null, 'zone'),
    'add-door': () => zoneForm(null, 'door'),
    'add-window': () => zoneForm(null, 'window'),
    'edit-zone': id => zoneForm(zones.find(z => z.id === id)),
    'delete-zone': async id => {
      const zone = zones.find(z => z.id === id);
      if (!zone || !confirm(`Supprimer « ${zone.name} » du plan ? Les malles qui y sont rangées deviennent « non placées » (elles ne sont pas supprimées).`)) return;
      check(await supabase.from('equipment_zones').delete().eq('id', id));
    },
    'add-tent': () => tentForm(null),
    'edit-tent': id => tentForm(tents.find(t => t.id === id)),
    'delete-tent': async id => {
      const tent = tents.find(t => t.id === id);
      if (!tent || !confirm(`Supprimer la tente « ${tent.name} » ?`)) return;
      check(await supabase.from('equipment_tents').delete().eq('id', id));
    },
    'export-pdf': () => { printCamp(tab === 'pack' && currentPack() ? packPrintHtml(packModel(), staffName) : printHtml(model(), staffName)); return false; },
    'export-xlsx': () => { exportXlsx(); return false; }
  };

  root.addEventListener('click', async e => {
    const tabButton = e.target.closest('[data-tab]');
    if (tabButton) { tab = lastTab = tabButton.dataset.tab; paint(); return; }
    const pick = e.target.closest('[data-pick-list]');
    if (pick) { packListId = lastPackList = pick.dataset.pickList; paint(); return; }
    const zoneEl = e.target.closest('[data-zone]');
    if (zoneEl && !editPlan) { zoneForm(zones.find(z => z.id === zoneEl.dataset.zone)); return; }
    const button = e.target.closest('[data-act]');
    if (!button) return;
    try {
      notice = '';
      const result = await actions[button.dataset.act]?.(button.dataset.id);
      if (result !== false && !document.querySelector('.modal-backdrop')) await refresh();
    } catch (error) { notice = error.message || 'Action impossible.'; paint(); }
  });

  root.addEventListener('pointerdown', startPlanDrag);
  root.addEventListener('keydown', e => {
    const zoneEl = e.target.closest?.('[data-zone]');
    if (zoneEl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); zoneForm(zones.find(z => z.id === zoneEl.dataset.zone)); }
  });

  root.addEventListener('change', async e => {
    const packBox = e.target.closest('[data-toggle-pack]');
    if (packBox) {
      const item = packItems.find(i => i.id === packBox.dataset.togglePack);
      if (!item) return;
      const before = item.packed; item.packed = !before; paint();
      const { error } = await supabase.from('equipment_pack_items').update({ packed: item.packed, updated_at: new Date().toISOString() }).eq('id', item.id);
      if (error) { item.packed = before; notice = error.message; paint(); }
      return;
    }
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
