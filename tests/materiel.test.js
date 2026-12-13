import test from 'node:test';
import assert from 'node:assert/strict';
import { missingCount, isComplete, trunkProgress, missingByTrunk, parseBulkItems, toggledFound, clampFound, tentsByKind, buildExportModel, buildWorkbookSheets, printHtml, exportFileName } from '../src/lib/materiel.js';

const kinds = [['canadienne', 'Canadienne'], ['t-event', 'T event']];
const trunks = [{ id: 't1', name: 'Malle cuisine', position: 1, location: 'Local scout', notes: 'Pour les camps' }, { id: 't2', name: 'Malle 10', position: 0 }];
const items = [
  { id: 'a', trunk_id: 't1', label: 'Casserole', quantity: 3, found: 1, position: 0 },
  { id: 'b', trunk_id: 't1', label: 'Louche', quantity: 1, found: 1, position: 1 },
  { id: 'c', trunk_id: 't2', label: 'Marteau', quantity: 2, found: 0, position: 0 },
  { id: 'd', trunk_id: null, label: 'Bâche <b>', quantity: 1, found: 0, position: 0 }
];

test('manquants et progression', () => {
  assert.equal(missingCount(items[0]), 2);
  assert.ok(isComplete(items[1]));
  assert.deepEqual(trunkProgress(items.slice(0, 2)), { total: 4, found: 2, missing: 2, percent: 50, lines: 2, linesMissing: 1 });
  assert.equal(trunkProgress([]).percent, 0);
});
test('manquants regroupés par malle, hors malle en dernier', () => {
  const g = missingByTrunk(trunks, items);
  assert.deepEqual(g.map(x => [x.trunk?.name ?? null, x.items.map(i => i.label)]), [['Malle 10', ['Marteau']], ['Malle cuisine', ['Casserole']], [null, ['Bâche <b>']]]);
});
test('saisie en vrac', () => {
  assert.deepEqual(parseBulkItems('3 piquets\n- 2x maillets\n\nmarteau\n12 × cordes\n1000 clous'), [
    { label: 'piquets', quantity: 3 }, { label: 'maillets', quantity: 2 }, { label: 'marteau', quantity: 1 }, { label: 'cordes', quantity: 12 }, { label: '1000 clous', quantity: 1 }]);
  assert.deepEqual(parseBulkItems('2024 tentes'), [{ label: '2024 tentes', quantity: 1 }]);
});
test('coche, bornes', () => {
  assert.equal(toggledFound(items[0]), 3);
  assert.equal(toggledFound(items[1]), 0);
  assert.deepEqual(clampFound(2, 5), { quantity: 2, found: 2 });
  assert.deepEqual(clampFound(0, -1), { quantity: 1, found: 0 });
});
test('tentes groupées par type, types inconnus conservés', () => {
  const g = tentsByKind([{ name: 'B10', kind: 't-event' }, { name: 'A2', kind: 'canadienne' }, { name: 'A10', kind: 'canadienne' }, { name: 'Z', kind: 'tipi' }], kinds);
  assert.deepEqual(g.map(x => [x.label, x.items.map(t => t.name)]), [['Canadienne', ['A2', 'A10']], ['T event', ['B10']], ['tipi', ['Z']]]);
});
test('export daté : feuilles, À racheter, nom de fichier, échappement HTML', () => {
  const date = new Date('2026-12-13T15:00:00Z');
  const model = buildExportModel({ trunks, items, tents: [{ name: 'T1', kind: 't-event', notes: 'trou en bas' }], kinds, date });
  assert.equal(model.toBuy.length, 3);
  assert.deepEqual(model.toBuy.map(r => r.missing), [2, 2, 1]);
  const sheets = buildWorkbookSheets(model, 'Alezan');
  assert.deepEqual(sheets.map(s => s.title), ['À racheter', 'Inventaire', 'Malles', 'Tentes']);
  assert.match(sheets[0].aoa[0][0], /13\/12\/2026/);
  assert.equal(sheets[3].aoa[3][1], 'T event');
  assert.equal(exportFileName('Staff Alézan', date, 'xlsx'), 'Materiel-Staff-Alezan-2026-12-13.xlsx');
  assert.deepEqual(sheets[2].aoa[3], ['Malle 10', '', '', 0, 2, 2]);
  assert.deepEqual(sheets[2].aoa[4].slice(0, 3), ['Malle cuisine', 'Local scout', 'Pour les camps']);
  const html = printHtml(model, 'Alezan');
  assert.ok(html.includes('Lieu : Local scout'));
  assert.ok(html.includes('Bâche &lt;b&gt;') && !html.includes('<b>'));
});
