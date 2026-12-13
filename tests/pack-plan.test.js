import test from 'node:test';
import assert from 'node:assert/strict';
import { packProgress, sortPackItems, buildPackModel, packSheets, packPrintHtml } from '../src/lib/pack-lists.js';
import { clampRect, clampOpening, moveRect, resizeRect, cellsFromPixels, overlap, unplacedTrunks, trunksInZone, zoneRow } from '../src/lib/materiel-plan.js';
import { buildXlsx, zipStore, crc32, columnName, safeSheetName } from '../src/lib/xlsx-writer.js';

const grid = { cols: 24, rows: 32 };

test('liste à prendre : progression, modèle, export', () => {
  const list = { id: 'l', name: '24h vélo', notes: 'Samedi' };
  const items = [{ list_id: 'l', label: 'Tonnelle <x>', quantity: 2, packed: true, position: 1 }, { list_id: 'l', label: 'Pharmacie', quantity: 1, packed: false, position: 0, note: 'à vérifier' }, { list_id: 'autre', label: 'Hors liste', quantity: 1, position: 0 }];
  assert.deepEqual(packProgress(items.slice(0, 2)), { lines: 2, packed: 1, left: 1, percent: 50 });
  const model = buildPackModel(list, items, new Date('2026-12-13T12:00:00Z'));
  assert.deepEqual(model.rows.map(r => r.label), ['Pharmacie', 'Tonnelle <x>']);
  assert.equal(sortPackItems(items)[0].position, 0);
  const [sheet] = packSheets(model, 'Alezan');
  assert.equal(sheet.title, '24h vélo');
  assert.deepEqual(sheet.rows[0], ['☐', 'Pharmacie', 1, 'à vérifier']);
  assert.equal(sheet.rows[1][0].v, '☑');
  const html = packPrintHtml(model, 'Alezan');
  assert.ok(html.includes('Tonnelle &lt;x&gt;') && html.includes('1/2 chargés'));
});

test('plan : bornes, déplacement, redimensionnement', () => {
  assert.deepEqual(clampRect({ x: 30, y: -2, w: 50, h: 0 }, grid), { x: 0, y: 0, w: 24, h: 1 });
  assert.deepEqual(moveRect({ x: 2, y: 2, w: 6, h: 5 }, 100, 100, grid), { x: 18, y: 27, w: 6, h: 5 });
  assert.deepEqual(resizeRect({ x: 20, y: 2, w: 4, h: 5 }, 5, -9, grid), { x: 20, y: 2, w: 4, h: 1 });
  assert.equal(cellsFromPixels(47, 20), 2);
  assert.equal(cellsFromPixels(10, 0), 0);
  assert.ok(overlap({ x: 0, y: 0, w: 4, h: 4 }, { x: 3, y: 3, w: 2, h: 2 }));
  assert.ok(!overlap({ x: 0, y: 0, w: 4, h: 4 }, { x: 4, y: 0, w: 2, h: 2 }));
});

test('plan : une porte reste collée à son mur', () => {
  assert.deepEqual(clampOpening({ side: 'right', y: 40, h: 5, x: 3 }, grid), { side: 'right', y: 27, h: 5, x: 23, w: 1 });
  assert.deepEqual(clampOpening({ side: 'bottom', x: 4, w: 3 }, grid), { side: 'bottom', x: 4, w: 3, y: 31, h: 1 });
  assert.equal(clampOpening({ side: 'nope', y: 1, h: 2 }, grid).side, 'right');
});

test('plan : malles par zone, non placées, ligne à enregistrer', () => {
  const zones = [{ id: 'z', kind: 'zone' }, { id: 'p', kind: 'door' }];
  const trunks = [{ id: 'a', name: 'B', zone_id: 'z', position: 1 }, { id: 'b', name: 'A', zone_id: 'z', position: 0 }, { id: 'c', name: 'C', zone_id: null }, { id: 'd', name: 'D', zone_id: 'p' }];
  assert.deepEqual(trunksInZone(trunks, zones[0]).map(t => t.id), ['b', 'a']);
  assert.deepEqual(unplacedTrunks(trunks, zones).map(t => t.id), ['c', 'd']);
  assert.throws(() => zoneRow({ kind: 'zone', name: '  ' }, grid), /nom/i);
  assert.deepEqual(zoneRow({ kind: 'zone', name: ' Cuisine ', color: 'rouge', x: '3', y: 99, w: 5, h: 4 }, grid), { kind: 'zone', name: 'Cuisine', color: null, notes: null, side: null, x: 3, y: 28, w: 5, h: 4 });
  assert.deepEqual(zoneRow({ kind: 'door', name: 'Porte', side: 'right', y: 20, h: 6 }, grid), { kind: 'door', name: 'Porte', color: null, notes: null, side: 'right', x: 23, y: 20, w: 1, h: 6 });
});

test('xlsx : zip valide, feuilles échappées, noms de feuille', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  assert.equal(columnName(0), 'A'); assert.equal(columnName(26), 'AA');
  const used = new Set();
  assert.equal(safeSheetName('A/B:C?', used), 'A B C');
  assert.equal(safeSheetName('a b c', used), 'a b c 2');
  assert.equal(safeSheetName('x'.repeat(50)).length, 31);
  const bytes = buildXlsx([{ title: 'Test <&>', subtitle: 'sous-titre', columns: [{ header: 'Nom', width: 20 }, { header: 'Qté', width: 8 }], rows: [['Casserole "inox" <b>', 3], [{ v: 'Manque 2', s: 'bad' }, 1]] }], { creator: 'Staff' });
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('Casserole &quot;inox&quot; &lt;b&gt;'));
  assert.ok(text.includes('xl/worksheets/sheet1.xml') && text.includes('autoFilter') && text.includes('state="frozen"'));
  assert.equal(zipStore([['a.txt', 'hi']]).length > 30, true);
});
