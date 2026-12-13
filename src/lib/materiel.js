// Logique pure du matériel (malles, objets manquants, tentes) : sans accès réseau ni DOM, donc testable.
import { esc } from './escape-html.js';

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

// Objets manquants regroupés par malle (« Hors malle » en dernier). Chaque groupe garde l'ordre des malles.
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

// ── Exports (datés) ──────────────────────────────────────────────────────────
const frDate = new Intl.DateTimeFormat('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Brussels' });
const frLong = new Intl.DateTimeFormat('fr-BE', { dateStyle: 'long', timeZone: 'Europe/Brussels' });
export const formatDate = date => frDate.format(date);
export const formatLongDate = date => frLong.format(date);
export const isoDate = date => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

export function exportFileName(staffName, date, extension) {
  const base = String(staffName || 'Staff').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Staff';
  return `Materiel-${base}-${isoDate(date)}.${extension}`;
}

// Lignes à plat de tout l'inventaire (une par objet) + manquants + tentes, pour Excel et PDF.
export function buildExportModel({ trunks, items, tents, kinds, date = new Date() }) {
  const sortedTrunks = [...trunks].sort((a, b) => (a.position - b.position) || byName(a, b));
  const trunkName = id => sortedTrunks.find(t => t.id === id)?.name || 'Hors malle';
  const inventory = [];
  for (const trunk of sortedTrunks) for (const item of sortItems(items.filter(i => i.trunk_id === trunk.id))) inventory.push({ trunk: trunk.name, label: item.label, quantity: item.quantity, found: item.found, missing: missingCount(item) });
  for (const item of sortItems(items.filter(i => !i.trunk_id))) inventory.push({ trunk: 'Hors malle', label: item.label, quantity: item.quantity, found: item.found, missing: missingCount(item) });
  const toBuy = inventory.filter(r => r.missing > 0);
  const tentRows = sortTents(tents, kinds).map(t => ({ name: t.name, kind: kindLabel(kinds, t.kind), notes: t.notes || '' }));
  return { date, inventory, toBuy, tents: tentRows, trunks: sortedTrunks.map(t => ({ name: t.name, location: t.location || '', description: t.notes || '', ...trunkProgress(items.filter(i => i.trunk_id === t.id)) })), trunkName };
}

export function buildWorkbookSheets(model, staffName = '') {
  const stamp = `${staffName ? `${staffName} · ` : ''}au ${formatDate(model.date)}`;
  const sheet = (title, header, rows, widths) => ({ title, widths, aoa: [[`${title} — ${stamp}`], [], header, ...rows] });
  return [
    sheet('À racheter', ['Malle', 'Objet', 'Quantité voulue', 'Quantité présente', 'À racheter'], model.toBuy.map(r => [r.trunk, r.label, r.quantity, r.found, r.missing]), [22, 44, 16, 17, 12]),
    sheet('Inventaire', ['Malle', 'Objet', 'Quantité voulue', 'Quantité présente', 'Manque', 'État'], model.inventory.map(r => [r.trunk, r.label, r.quantity, r.found, r.missing, r.missing ? 'Manquant' : 'Complet']), [22, 44, 16, 17, 10, 12]),
    sheet('Malles', ['Malle', 'Lieu', 'Description', 'Objets présents', 'Objets voulus', 'Manquants'], model.trunks.map(t => [t.name, t.location, t.description, t.found, t.total, t.missing]), [22, 28, 50, 15, 14, 11]),
    sheet('Tentes', ['Nom', 'Type', 'Notes'], model.tents.map(t => [t.name, t.kind, t.notes]), [24, 16, 60])
  ];
}

const printStyles = `@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11px/1.4 "DM Sans",Arial,sans-serif;color:#17231d;margin:0}h1{font-size:20px;margin:0}h2{font-size:14px;margin:18px 0 6px;border-bottom:2px solid #17231d;padding-bottom:3px}h3{font-size:12px;margin:12px 0 3px}.sub{color:#51605a;margin:2px 0 8px}table{border-collapse:collapse;width:100%;margin:2px 0 8px}th,td{border:1px solid #c9d4cd;padding:3px 6px;text-align:left;vertical-align:top}th{background:#eef3ef}td.n{text-align:right;white-space:nowrap}.miss{font-weight:700}.ok{color:#2f8f5b}tr{break-inside:avoid}section{break-inside:auto}.cut{break-before:page}`;

export function printHtml(model, staffName = '') {
  const num = v => `<td class="n">${v}</td>`;
  const buy = model.toBuy.length ? `<table><tr><th>Malle</th><th>Objet</th><th>Voulu</th><th>Présent</th><th>À racheter</th></tr>${model.toBuy.map(r => `<tr><td>${esc(r.trunk)}</td><td>${esc(r.label)}</td>${num(r.quantity)}${num(r.found)}<td class="n miss">${r.missing}</td></tr>`).join('')}</table>` : '<p>Rien à racheter : tout est là.</p>';
  const trunks = model.trunks.map(t => {
    const rows = model.inventory.filter(r => r.trunk === t.name);
    return `<h3>${esc(t.name)} — ${t.found}/${t.total}${t.missing ? ` (${t.missing} manquant${t.missing > 1 ? 's' : ''})` : ' (complète)'}</h3>${t.location ? `<p class="sub">Lieu : ${esc(t.location)}</p>` : ''}${t.description ? `<p class="sub">${esc(t.description)}</p>` : ''}${rows.length ? `<table><tr><th>Objet</th><th>Voulu</th><th>Présent</th><th>État</th></tr>${rows.map(r => `<tr><td>${esc(r.label)}</td>${num(r.quantity)}${num(r.found)}<td class="${r.missing ? 'miss' : 'ok'}">${r.missing ? `manque ${r.missing}` : '✓'}</td></tr>`).join('')}</table>` : '<p>Check-list vide.</p>'}`;
  }).join('');
  const loose = model.inventory.filter(r => r.trunk === 'Hors malle');
  const looseHtml = loose.length ? `<h3>Hors malle</h3><table><tr><th>Objet</th><th>Voulu</th><th>Présent</th></tr>${loose.map(r => `<tr><td>${esc(r.label)}</td>${num(r.quantity)}${num(r.found)}</tr>`).join('')}</table>` : '';
  const tents = model.tents.length ? `<table><tr><th>Nom</th><th>Type</th><th>Notes</th></tr>${model.tents.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.kind)}</td><td>${esc(t.notes)}</td></tr>`).join('')}</table>` : '<p>Aucune tente enregistrée.</p>';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Matériel ${esc(formatDate(model.date))}</title><style>${printStyles}</style></head><body><h1>Matériel${staffName ? ` · ${esc(staffName)}` : ''}</h1><p class="sub">État au ${esc(formatLongDate(model.date))}</p><h2>À racheter (${model.toBuy.length})</h2>${buy}<h2 class="cut">Inventaire des malles</h2>${trunks || '<p>Aucune malle.</p>'}${looseHtml}<h2>Tentes (${model.tents.length})</h2>${tents}</body></html>`;
}
