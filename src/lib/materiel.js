// Logique pure du matériel (malles, objets manquants, tentes) : sans accès réseau ni DOM, donc testable.
import { esc } from './escape-html.js';

export const LOOSE_LABEL = 'Sans malle';

const collator = new Intl.Collator('fr-BE', { numeric: true, sensitivity: 'base' });
export const byName = (a, b) => collator.compare(a.name || a.label || '', b.name || b.label || '');

export const missingCount = item => Math.max(0, (Number(item.quantity) || 0) - (Number(item.found) || 0));
export const isComplete = item => missingCount(item) === 0;

// Objets triés dans l'ordre de la check-list (position puis nom).
export const sortItems = items => [...items].sort((a, b) => (a.position - b.position) || byName(a, b));

export function trunkProgress(items) {
  const total = items.reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const found = items.reduce((n, i) => n + Math.min(Number(i.found) || 0, Number(i.quantity) || 0), 0);
  return { total, found, missing: total - found, percent: total ? Math.round((found / total) * 100) : 0, lines: items.length, linesMissing: items.filter(i => !isComplete(i)).length };
}

// Objets manquants regroupés par malle (« Sans malle » en dernier). Chaque groupe garde l'ordre des malles.
export function missingByTrunk(trunks, items) {
  const groups = [...trunks].sort((a, b) => (a.position - b.position) || byName(a, b)).map(trunk => ({ trunk, items: sortItems(items.filter(i => i.trunk_id === trunk.id && !isComplete(i))) })).filter(g => g.items.length);
  const loose = sortItems(items.filter(i => !i.trunk_id && !isComplete(i)));
  if (loose.length) groups.push({ trunk: null, items: loose });
  return groups;
}

export const totalMissing = items => items.filter(i => !isComplete(i)).length;

// Saisie en vrac : une ligne par objet, « 3 piquets », « 3x piquets », « 3 × piquets » ou « marteau ».
export function parseBulkItems(text) {
  return String(text || '').split(/\r?\n/).map(line => line.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean).map(line => {
    const match = line.match(/^(\d{1,3})\s*(?:x|×|\*)?\s+(.+)$/i);
    const quantity = match ? Number(match[1]) : 1;
    return { label: (match ? match[2] : line).trim().slice(0, 160), quantity: Math.min(999, Math.max(1, quantity)) };
  }).filter(item => item.label);
}

// Coche / décoche : tout ou rien. Le détail partiel se règle dans le formulaire de l'objet.
export const toggledFound = item => (isComplete(item) ? 0 : item.quantity);

export function clampFound(quantity, found) {
  const q = Math.min(999, Math.max(1, Math.trunc(Number(quantity)) || 1));
  const f = Math.min(q, Math.max(0, Math.trunc(Number(found)) || 0));
  return { quantity: q, found: f };
}

export const kindLabel = (kinds, kind) => (kinds.find(([value]) => value === kind) || [kind, kind])[1];

export function sortTents(tents, kinds) {
  const order = new Map(kinds.map(([value], index) => [value, index]));
  return [...tents].sort((a, b) => ((order.has(a.kind) ? order.get(a.kind) : 99) - (order.has(b.kind) ? order.get(b.kind) : 99)) || byName(a, b));
}

export function tentsByKind(tents, kinds) {
  const sorted = sortTents(tents, kinds);
  const known = kinds.map(([value, label]) => ({ kind: value, label, items: sorted.filter(t => t.kind === value) })).filter(g => g.items.length);
  const others = [...new Set(sorted.map(t => t.kind).filter(k => !kinds.some(([v]) => v === k)))].map(k => ({ kind: k, label: k, items: sorted.filter(t => t.kind === k) }));
  return [...known, ...others];
}

// Objets qui n'appartiennent à aucune malle (tables, chaises, groupe électrogène…).
export const looseItems = items => sortItems(items.filter(i => !i.trunk_id));

// ── Exports (datés) ──────────────────────────────────────────────────────────
const frDate = new Intl.DateTimeFormat('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Brussels' });
const frLong = new Intl.DateTimeFormat('fr-BE', { dateStyle: 'long', timeZone: 'Europe/Brussels' });
export const formatDate = date => frDate.format(date);
export const formatLongDate = date => frLong.format(date);
export const isoDate = date => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

export function exportFileName(staffName, date, extension, what = 'Materiel') {
  const clean = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${clean(what) || 'Materiel'}-${clean(staffName) || 'Staff'}-${isoDate(date)}.${extension}`;
}

// Lignes à plat de tout l'inventaire (une par objet) + manquants + tentes + emplacements, pour Excel et PDF.
export function buildExportModel({ trunks, items, tents, kinds, zones = [], date = new Date() }) {
  const sortedTrunks = [...trunks].sort((a, b) => (a.position - b.position) || byName(a, b));
  const row = (trunk, item) => ({ trunk, label: item.label, quantity: item.quantity, found: item.found, missing: missingCount(item), note: item.note || '' });
  const inventory = [];
  for (const trunk of sortedTrunks) for (const item of sortItems(items.filter(i => i.trunk_id === trunk.id))) inventory.push(row(trunk.name, item));
  for (const item of looseItems(items)) inventory.push(row(LOOSE_LABEL, item));
  const toBuy = inventory.filter(r => r.missing > 0);
  const tentRows = sortTents(tents, kinds).map(t => ({ name: t.name, kind: kindLabel(kinds, t.kind), notes: t.notes || '' }));
  const zoneName = id => zones.find(z => z.id === id)?.name || '';
  const placement = [...zones].filter(z => z.kind === 'zone').sort((a, b) => (a.position - b.position) || byName(a, b)).map(z => ({ zone: z.name, notes: z.notes || '', trunks: sortedTrunks.filter(t => t.zone_id === z.id).map(t => t.name) }));
  const unplaced = sortedTrunks.filter(t => !t.zone_id || !zones.some(z => z.id === t.zone_id)).map(t => t.name);
  return {
    date, inventory, toBuy, tents: tentRows, placement, unplaced,
    trunks: sortedTrunks.map(t => ({ name: t.name, location: t.location || '', zone: zoneName(t.zone_id), description: t.notes || '', ...trunkProgress(items.filter(i => i.trunk_id === t.id)) }))
  };
}

// Feuilles Excel mises en forme (voir lib/xlsx-writer.js). Les cases « manque » / « complet » sont colorées.
export function buildWorkbookSheets(model, staffName = '') {
  const subtitle = `${staffName ? `${staffName} · ` : ''}état au ${formatDate(model.date)}`;
  const state = r => (r.missing ? { v: `Manque ${r.missing}`, s: 'bad' } : { v: 'Complet', s: 'good' });
  const sheets = [
    { title: 'À racheter', subtitle, columns: [{ header: 'Malle', width: 24 }, { header: 'Objet', width: 44 }, { header: 'Voulu', width: 10 }, { header: 'Présent', width: 10 }, { header: 'À racheter', width: 13 }, { header: 'Remarque', width: 36 }], rows: model.toBuy.map(r => [r.trunk, r.label, r.quantity, r.found, { v: r.missing, s: 'bad' }, r.note]), tab: 'B8323F' },
    { title: 'Inventaire', subtitle, columns: [{ header: 'Malle', width: 24 }, { header: 'Objet', width: 44 }, { header: 'Voulu', width: 10 }, { header: 'Présent', width: 10 }, { header: 'État', width: 14 }, { header: 'Remarque', width: 36 }], rows: model.inventory.map(r => [r.trunk, r.label, r.quantity, r.found, state(r), r.note]) },
    { title: 'Malles', subtitle, columns: [{ header: 'Malle', width: 24 }, { header: 'Emplacement', width: 28 }, { header: 'Lieu', width: 28 }, { header: 'Description', width: 44 }, { header: 'Présents', width: 11 }, { header: 'Voulus', width: 10 }, { header: 'Manquants', width: 12 }], rows: model.trunks.map(t => [t.name, t.zone, t.location, t.description, t.found, t.total, t.missing ? { v: t.missing, s: 'bad' } : { v: 0, s: 'good' }]) },
    { title: 'Rangement', subtitle, columns: [{ header: 'Zone de la centrale', width: 36 }, { header: 'Malles', width: 52 }, { header: 'Notes', width: 40 }], rows: [...model.placement.map(z => [z.zone, z.trunks.join(', '), z.notes]), ...(model.unplaced.length ? [[{ v: 'Non placées', s: 'warn' }, model.unplaced.join(', '), '']] : [])] },
    { title: 'Tentes', subtitle, columns: [{ header: 'Nom', width: 24 }, { header: 'Type', width: 18 }, { header: 'Notes', width: 60 }], rows: model.tents.map(t => [t.name, t.kind, t.notes]) }
  ];
  return sheets;
}

export const printStyles = `@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11px/1.4 "DM Sans",Arial,sans-serif;color:#17231d;margin:0}h1{font-size:22px;margin:0;color:#173f2e}h2{font-size:14px;margin:18px 0 6px;border-bottom:2px solid #2f7d52;padding-bottom:3px;color:#173f2e}h3{font-size:12px;margin:12px 0 3px}.sub{color:#51605a;margin:2px 0 8px}table{border-collapse:collapse;width:100%;margin:2px 0 8px}th,td{border:1px solid #c9d4cd;padding:3px 6px;text-align:left;vertical-align:top}th{background:#2f7d52;color:#fff}tbody tr:nth-child(even) td{background:#eef5f0}td.n{text-align:center;white-space:nowrap}td.box{text-align:center;font-size:15px;width:26px}.miss{font-weight:700;color:#9b1c1c}.ok{color:#1e6b3a;font-weight:700}.note{color:#51605a;font-style:italic}tr{break-inside:avoid}section{break-inside:auto}.cut{break-before:page}`;

export function printHtml(model, staffName = '') {
  const num = v => `<td class="n">${v}</td>`;
  const noteCell = r => `<td class="note">${esc(r.note)}</td>`;
  const buy = model.toBuy.length ? `<table><thead><tr><th>Malle</th><th>Objet</th><th>Voulu</th><th>Présent</th><th>À racheter</th><th>Remarque</th></tr></thead><tbody>${model.toBuy.map(r => `<tr><td>${esc(r.trunk)}</td><td>${esc(r.label)}</td>${num(r.quantity)}${num(r.found)}<td class="n miss">${r.missing}</td>${noteCell(r)}</tr>`).join('')}</tbody></table>` : '<p>Rien à racheter : tout est là.</p>';
  const block = (title, rows, extra = '') => `<h3>${title}</h3>${extra}${rows.length ? `<table><thead><tr><th>Objet</th><th>Voulu</th><th>Présent</th><th>État</th><th>Remarque</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td>${num(r.quantity)}${num(r.found)}<td class="${r.missing ? 'miss' : 'ok'}">${r.missing ? `manque ${r.missing}` : '✓'}</td>${noteCell(r)}</tr>`).join('')}</tbody></table>` : '<p>Check-list vide.</p>'}`;
  const trunks = model.trunks.map(t => block(`${esc(t.name)} — ${t.found}/${t.total}${t.missing ? ` (${t.missing} manquant${t.missing > 1 ? 's' : ''})` : ' (complète)'}`, model.inventory.filter(r => r.trunk === t.name), `${t.zone ? `<p class="sub">Emplacement : ${esc(t.zone)}</p>` : ''}${t.location ? `<p class="sub">Lieu : ${esc(t.location)}</p>` : ''}${t.description ? `<p class="sub">${esc(t.description)}</p>` : ''}`)).join('');
  const loose = model.inventory.filter(r => r.trunk === LOOSE_LABEL);
  const looseHtml = loose.length ? block(LOOSE_LABEL, loose) : '';
  const placement = model.placement.length ? `<table><thead><tr><th>Zone</th><th>Malles</th><th>Notes</th></tr></thead><tbody>${model.placement.map(z => `<tr><td>${esc(z.zone)}</td><td>${esc(z.trunks.join(', '))}</td><td class="note">${esc(z.notes)}</td></tr>`).join('')}</tbody></table>${model.unplaced.length ? `<p class="sub">Non placées : ${esc(model.unplaced.join(', '))}</p>` : ''}` : '';
  const tents = model.tents.length ? `<table><thead><tr><th>Nom</th><th>Type</th><th>Notes</th></tr></thead><tbody>${model.tents.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.kind)}</td><td>${esc(t.notes)}</td></tr>`).join('')}</tbody></table>` : '<p>Aucune tente enregistrée.</p>';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Matériel ${esc(formatDate(model.date))}</title><style>${printStyles}</style></head><body><h1>Matériel${staffName ? ` · ${esc(staffName)}` : ''}</h1><p class="sub">État au ${esc(formatLongDate(model.date))}</p><h2>À racheter (${model.toBuy.length})</h2>${buy}<h2 class="cut">Inventaire des malles</h2>${trunks || '<p>Aucune malle.</p>'}${looseHtml}${placement ? `<h2>Rangement dans la centrale</h2>${placement}` : ''}<h2>Tentes (${model.tents.length})</h2>${tents}</body></html>`;
}
