// Listes « à prendre » (24h vélo, camp, hike…) : logique pure, sans réseau ni DOM, donc testable.
import { esc } from './escape-html.js';
import { byName, formatDate, formatLongDate, printStyles } from './materiel.js';

export const sortPackItems = items => [...items].sort((a, b) => (a.position - b.position) || byName(a, b));
export const sortPackLists = lists => [...lists].sort((a, b) => (a.position - b.position) || byName(a, b));

export function packProgress(items) {
  const lines = items.length, packed = items.filter(i => i.packed).length;
  return { lines, packed, left: lines - packed, percent: lines ? Math.round((packed / lines) * 100) : 0 };
}

// Saisie en vrac (même format que les malles) : « 4 tables », « 2x lampes », « pharmacie ».
export { parseBulkItems } from './materiel.js';

export function buildPackModel(list, items, date = new Date()) {
  const rows = sortPackItems(items.filter(i => i.list_id === list.id)).map(i => ({ label: i.label, quantity: i.quantity, packed: Boolean(i.packed), note: i.note || '' }));
  return { name: list.name, notes: list.notes || '', date, rows, ...packProgress(rows.map(r => ({ packed: r.packed }))) };
}

export function packSheets(model, staffName = '') {
  const subtitle = `${staffName ? `${staffName} · ` : ''}état au ${formatDate(model.date)} · ${model.packed}/${model.lines} chargés${model.notes ? ` · ${model.notes}` : ''}`;
  return [{
    title: model.name, subtitle, tab: 'F28C28',
    columns: [{ header: 'Chargé', width: 10, align: 'center' }, { header: 'Objet', width: 46 }, { header: 'Quantité', width: 11 }, { header: 'Remarque', width: 40 }],
    rows: model.rows.map(r => [r.packed ? { v: '☑', s: 'good' } : '☐', r.label, r.quantity, r.note])
  }];
}

export function packPrintHtml(model, staffName = '') {
  const rows = model.rows.map(r => `<tr><td class="box">${r.packed ? '☑' : '☐'}</td><td>${esc(r.label)}</td><td class="n">${r.quantity}</td><td class="note">${esc(r.note)}</td></tr>`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(model.name)} ${esc(formatDate(model.date))}</title><style>${printStyles}</style></head><body><h1>${esc(model.name)}${staffName ? ` · ${esc(staffName)}` : ''}</h1><p class="sub">À prendre — état au ${esc(formatLongDate(model.date))} · ${model.packed}/${model.lines} chargés</p>${model.notes ? `<p class="sub">${esc(model.notes)}</p>` : ''}${model.rows.length ? `<table><thead><tr><th></th><th>Objet</th><th>Qté</th><th>Remarque</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>Liste vide.</p>'}</body></html>`;
}
