import test from 'node:test';
import assert from 'node:assert/strict';
import { PILOTIS } from '../src/config/pilotis.config.js';
import { clashOf, closest, nextId, parseImage, freshProject, fromTemplate, buildModel, serializeProject, parseProject, normalizeProject, toggleSquare, setPoleEnds, removePole, splitRun, surfaceSize, surfaceQuads, directionOf, stretched, moveFloor, removeFloor, copyFloor, nextFloor, bedAt, toggleBed, fillBeds, addTerrace, tentAt, turnTent, ladderAt, guyText, turnSquare, turnFloor, tentTurn, setTentTurn } from '../src/lib/pilotis.js';
import { optimizeCuts, orderOptions } from '../src/lib/pilotis-cuts.js';
import { pilotisPrintHtml, pilotisSheets, cutGroups, whereOf, surfaceName } from '../src/lib/pilotis-export.js';
import { bigTentFrame, bigTentGuys, bigTentQuads, frameText, roofAt, vehicleAt } from '../src/lib/pilotis-camp.js';
import { mergeModel } from '../src/lib/pilotis-merge.js';
import { addRails, crossingPairs, drawn, mergeUprights, pitchOf } from '../src/lib/pilotis-joints.js';
import { mergeRoofs, netAt, onGrid, resizeNet } from '../src/lib/pilotis-roofs.js';
import { zoneAt, zoneName } from '../src/lib/pilotis-zones.js';
import { gridCenter, usedCells, gridRoom, growTo, keepCamp, resizeGrid, slideCamp, trimGrid, turnTerrain } from '../src/lib/pilotis-grid.js';
import { areaOf, areaText, borderOf, fromMercator, imageUrl, surfaceOf, tileUrl, toMercator, boundsOf, imageSources, parseCoordinates, placeWhere, rankPlaces, slopeOf, groundOf, terrainCenter } from '../src/lib/pilotis-terrain.js';
import { readFileSync } from 'node:fs';
import { groundPlan, levelPlans, elevation } from '../src/lib/pilotis-plans.js';
import { headroom, personAt, sizeText } from '../src/lib/pilotis-people.js';
import { refusal, sizeOf } from '../src/lib/pilotis-limits.js';
import { lessonExamples, lessonsFor, sketch } from '../src/lib/pilotis-lessons.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} ≠ ${b}`);
const wide = p => { p.stock = [{ length: 7, qty: null }]; return p; };

const long = p => { p.settings.span = 'long'; p.settings.overhang = 0.15; return p; };

test('4 × 4 m : 9 poteaux d’un seul tenant et des perches de 4,20 m pour deux carrés', () => {
  const { poles, totals, coherent } = buildModel(fromTemplate('base'));
  assert.deepEqual(totals, { V: 9, H: 3, T: 5 }); assert.ok(coherent);
  assert.ok(poles.filter(p => p.prefix !== 'V').every(p => p.length === 4.2));
  assert.ok(poles.filter(p => p.prefix === 'V').every(p => p.length === 2.95));
});

test('une perche par carré reste possible : 2,20 m', () => {
  const p = fromTemplate('base'); p.settings.span = 'square'; const { poles, totals } = buildModel(p);
  assert.deepEqual(totals, { V: 9, H: 6, T: 10 }); assert.ok(poles.filter(x => x.prefix !== 'V').every(x => x.length === 2.2));
  assert.deepEqual(poles.filter(x => x.prefix === 'H').map(x => Math.round(x.a[1])), [2, 2, 4, 4, 6, 6], 'numérotées file par file');
});

test('cohérence : les modèles, avec ou sans tente, tiennent dans tous les réglages', () => {
  for (const id of ['base', 'staff']) for (const span of ['pair', 'square', 'long']) for (const stock of [5, 7]) for (const tent of [null, ...PILOTIS.tents]) for (const turned of [false, true]) {
    const p = fromTemplate(id); p.settings.span = span; if (span === 'long') p.settings.overhang = 0.15; p.stock = [{ length: stock, qty: null }]; fillBeds(p, 2.2);
    if (tent) { const f = { id: 900, ...tentAt(tent, 4, 4, 2.2) }; if (turned) turnTent(f); p.surfaces.push(f); }
    const m = buildModel(p); assert.ok(m.coherent, `${id} ${span} ${stock} ${tent?.id} ${turned} ${m.warnings}`);
  }
});

test('cohérence : ce qui flotte est signalé', () => {
  const flaw = (change, words) => { const p = fromTemplate('base'); change(p); const m = buildModel(p); assert.ok(!m.coherent); assert.match(m.warnings.join(' '), words); return m; };
  assert.equal(flaw(p => p.poles.push({ id: 1, a: [2, 2, 5], b: [4, 2, 5] }), /Ne tient à rien/).flying.size, 1);
  flaw(p => p.poles.push({ id: 1, a: [6, 5, 2.25], b: [9, 5, 2.25] }), /Ne tient à rien|un seul point/);
  flaw(p => p.surfaces.push({ id: 1, type: 'weave', x0: 8, x1: 9, y0: 2, y1: 4, z: 2.2, z2: 2.2 }), /deux bords/);
  flaw(p => { p.settings.infill = false; fillBeds(p, 2.2); }, /deux bords/);
  flaw(p => p.surfaces.push({ id: 1, ...tentAt(PILOTIS.tents[0], 6, 4, 2.2) }), /dépasse du plancher/);
  flaw(p => p.objects.push(obj('ladder', { x: 12, y: 12 })), /échelle/);
  flaw(p => p.objects.push(obj('bench', { x: 14, y: 14, z: 2.2 })), /Ne tient à rien/);
  flaw(p => { for (const k of ['1,1', '2,1', '3,1', '1,2', '2,2', '3,2', '1,3', '2,3', '3,3']) removePole(p, `g:V:${k}`); }, /Ne tient à rien/);
});

test('échelle : posée contre n’importe quel bord, elle s’appuie dessus, le pied dehors', () => {
  for (const id of ['base', 'staff']) for (const span of ['pair', 'square', 'long']) for (const [x, y] of [[3, 1.8], [5.2, 2.1], [2.1, 3], [1.7, 5], [id === 'base' ? 6.2 : 6.1, 3.3], ...(id === 'base' ? [[3, 6.2]] : [])]) {
    const p = fromTemplate(id); p.settings.span = span; p.objects.push({ id: 1, ...ladderAt(buildModel(p), p, x, y, 2.2) }); const m = buildModel(p);
    assert.ok(m.coherent, `${id} ${span} ${x},${y} ${m.warnings}`);
    const foot = m.poles.filter(q => q.object && Math.min(q.a[2], q.b[2]) === 0)[0]; assert.ok(foot);
  }
});

test('vaisselier : console contre deux poteaux, triangle rectangle pointe en bas', () => {
  for (const [x, y, dir] of [[3, 2, 0], [3, 2, 2], [2, 3, 1], [2, 3, 3], [5, 4, 0]]) for (const z of [0, 2.2]) for (const w of [2, 1]) for (const l of [1, 0.6]) {
    const p = fromTemplate('base'); p.objects.push(obj('dish', { x, y, dir, z, w, l })); const m = buildModel(p), own = m.poles.filter(q => q.object), struts = own.filter(q => q.direction === 'oblique'), tag = `${x},${y} ${dir} ${z} ${w} ${l}`;
    assert.ok(m.coherent, `${tag} ${m.warnings}`); assert.equal(own.length, w === 2 ? 6 : 7, tag); assert.equal(own.filter(q => q.prefix === 'V').length, 0); assert.equal(struts.length, 2);
    const ties = tiesOf(m); for (const q of own) assert.ok(ties.get(q.label) >= 2, `${tag} ${q.label}`);
    // La pointe est contre le mur, le haut au bord de la tablette.
    for (const q of struts) { const [low, high] = q.a[2] < q.b[2] ? [q.a, q.b] : [q.b, q.a], k = dir % 2 ? 0 : 1, wall = dir % 2 ? x : y; assert.ok(Math.abs(low[k] - wall) < 0.25 && Math.abs(high[k] - wall) > l && low[2] >= z, tag); }
    assert.equal(m.surfaces[0].label, 'VA01'); assert.equal(m.beds, 0); near(m.surfaces[0].z, z + 1); near(m.surfaces[0].area, w * l);
  }
  const alone = freshProject(); alone.objects.push(obj('dish')); assert.ok(buildModel(alone).coherent, 'sans mur, il a ses propres poteaux');
});

test('séparations : chaque carré a son sens, et tout tient dans tous les réglages', () => {
  const mixes = { tout: () => true, damier: q => (q.i + q.j) % 2, colonne: q => q.i === 2, rangée: q => q.j === 2 };
  for (const id of ['base', 'staff']) for (const [mix, pick] of Object.entries(mixes)) for (const span of ['pair', 'square', 'long']) for (const stock of [5, 7]) for (const tent of [null, 0, 1, 2, 3]) {
    const p = fromTemplate(id); p.settings.span = span; if (span === 'long') p.settings.overhang = 0.15; p.stock = [{ length: stock, qty: null }];
    p.squares.forEach(q => { if (pick(q)) q.dir = 'x'; }); fillBeds(p, 2.2);
    if (tent !== null) { const f = { id: 900, ...tentAt(PILOTIS.tents[1], 4, 4, 2.2) }; setTentTurn(f, tent); p.surfaces.push(f); }
    const m = buildModel(p), tag = `${id} ${mix} ${span} ${stock} ${tent}`; assert.ok(m.coherent, `${tag} ${m.warnings}`); assert.equal(m.beds, p.squares.length * 2, tag);
    assert.equal(new Set(m.poles.map(q => q.key)).size, m.poles.length, tag);
    const ties = tiesOf(m); for (const q of m.poles) if (q.prefix !== 'V') assert.ok(ties.get(q.label) >= 2, `${tag} ${q.key}`);
    assert.ok(Math.max(...m.poles.filter(q => q.level && !q.rail).map(q => q.a[2])) <= 2.16, tag);
  }
});

test('tourner un carré : la séparation et ses lits pivotent, deux fois = retour au départ', () => {
  const p = fromTemplate('base'); fillBeds(p, 2.2); const start = structuredClone(p);
  assert.ok(turnSquare(p, 1, 1, 2.2)); assert.equal(p.squares[0].dir, 'x'); assert.equal(p.surfaces.length, 8); assert.equal(p.surfaces.filter(f => f.x1 - f.x0 === 2).length, 2); assert.ok(buildModel(p).coherent);
  toggleBed(p, bedAt(p, 3, 2.4, 2.2)); assert.equal(p.surfaces.length, 7); toggleBed(p, bedAt(p, 3, 2.4, 2.2));
  assert.deepEqual(parseProject(serializeProject(p)), p);
  turnSquare(p, 1, 1, 2.2); assert.deepEqual(p.squares, start.squares); assert.equal(buildModel(p).beds, 8); assert.ok(buildModel(p).coherent);
  turnFloor(p, 2.2); assert.ok(p.squares.every(q => q.dir === 'x')); assert.deepEqual(buildModel(p).totals, { V: 9, H: 5, T: 3 }); turnFloor(p, 2.2); assert.deepEqual(p.squares, start.squares);
  assert.equal(turnSquare(p, 9, 9, 2.2), false);
});

test('tente : quatre sens avec avancée, deux sans', () => {
  const f = tentAt(PILOTIS.tents[1], 4, 4, 2.2), side = () => { const q = surfaceQuads(f).flat(), xs = q.map(v => v[0]), ys = q.map(v => v[1]); return [Math.max(...xs) - 6, Math.max(...ys) - 6, 2 - Math.min(...xs), 2 - Math.min(...ys)]; };
  for (let n = 0; n < 4; n++) { setTentTurn(f, n); assert.equal(tentTurn(f), n); assert.equal(side().findIndex(v => v === 2), n); }
  const g = tentAt(PILOTIS.tents[0], 4, 4, 2.2); setTentTurn(g, 1); assert.equal(g.axis, 'y'); setTentTurn(g, 0); assert.equal(g.axis, 'x');
});

test('perches longues : 3 longueurs et 5 largeurs de 4,30 m, comme dans le carnet', () => {
  const { poles, totals } = buildModel(long(fromTemplate('base')));
  assert.deepEqual(totals, { V: 9, H: 3, T: 5 });
  assert.ok(poles.filter(p => p.prefix !== 'V').every(p => p.length === 4.3));
});

test('nœuds : un par poteau et un par croisement, chaque perche tenue aux deux bouts', () => {
  for (const make of [p => p, long]) for (const id of ['base', 'staff']) for (const tension of [false, true]) {
    const p = make(fromTemplate(id)); if (tension) { p.stock = [{ length: 7, qty: null }]; p.surfaces.push({ id: 900, ...tentAt(PILOTIS.tents[0], 4, 4, 2.2) }); }
    const m = buildModel(p), ties = new Map();
    assert.deepEqual(m.warnings, []);
    assert.equal(m.nodes.filter(n => n.post).length, m.totals.V);
    for (const n of m.nodes) for (const l of n.poles) ties.set(l, (ties.get(l) || 0) + 1);
    for (const x of m.poles) if (x.prefix !== 'V') assert.ok(ties.get(x.label) >= 2, `${id} ${tension} ${x.label} ${x.key}`);
    assert.equal(new Set(m.nodes.map(n => n.label)).size, m.nodes.length);
  }
  const base = buildModel(fromTemplate('base'));
  assert.equal(base.nodes.length, 9 + 6); assert.equal(base.nodes[0].label, 'N01');
});

const obj = (type, more = {}) => { const d = PILOTIS.prefabs[type]; return { id: 1, type, x: 4, y: 4, dir: 0, z: 0, h: d.h || 2.2, w: d.w, l: d.l, ...more }; };
const tiesOf = m => { const t = new Map(); for (const n of m.nodes) for (const l of n.poles) t.set(l, (t.get(l) || 0) + 1); return t; };

test('nœuds : échelle comptée, perche en l’air signalée', () => {
  const p = freshProject(); p.objects.push(obj('ladder')); assert.equal(buildModel(p).nodes.length, 22);
  p.poles.push({ id: 2, a: [0, 0, 5], b: [2, 0, 5] }); assert.match(buildModel(p).warnings.join(), /Ne tient à rien/);
});

test('préfabriqués : au sol, sur un plancher et dans les quatre sens, chaque perche est attachée', () => {
  for (const type of Object.keys(PILOTIS.prefabs)) for (const dir of [0, 1, 2, 3]) for (const up of [false, true]) {
    const p = fromTemplate('base'), edge = ['rail', 'brace', 'bunk', 'dish'].includes(type), at = edge ? (dir % 2 ? { x: 4, y: 3 } : { x: 3, y: 4 }) : type === 'nook' ? { x: 3, y: up ? 3 : 13 } : { x: 4, y: up ? 4 : 12 };
    if (type === 'brace' && up) copyFloor(p, 2.2, 4.4);
    p.objects.push(obj(type, { ...at, dir, z: up ? 2.2 : 0 }));
    const m = buildModel(p), ties = tiesOf(m), own = m.poles.filter(x => x.objectId === 1);
    assert.ok(own.length >= 2);
    for (const x of own) { const need = x.prefix === 'V' || type === 'ladder' ? 1 : 2; if (type === 'bunk' && !up) continue; assert.ok((ties.get(x.label) || 0) >= need, `${type} sens ${dir} ${up ? 'en haut' : 'au sol'} ${x.label} ${x.key}`); }
    for (const x of own) assert.ok(x.length <= 5 && Math.min(x.a[2], x.b[2]) >= -0.46);
  }
});

test('garde-corps et lit superposé s’accrochent aux poteaux et les allongent', () => {
  const p = fromTemplate('base'); p.objects.push(obj('rail', { x: 3, y: 2, z: 2.2 }));
  let m = buildModel(p); assert.equal(m.poles.filter(x => x.object).length, 2); near(m.poles.find(x => x.key === 'g:V:1,1').b[2], 3.3); near(m.poles.find(x => x.key === 'g:V:3,3').b[2], 2.5);
  p.objects = [obj('bunk', { x: 3, y: 4, z: 2.2 })]; m = buildModel(p);
  assert.equal(m.poles.filter(x => x.object === 'bunk' && x.prefix === 'V').length, 2); assert.equal(m.beds, 1);
});

test('tente : les poteaux sous le faîte montent, la structure de tendeurs suit son sens', () => {
  const p = fromTemplate('base'); p.stock = [{ length: 7, qty: null }]; p.settings.tension = true;
  p.surfaces.push({ id: 1, ...tentAt(PILOTIS.tents[1], 4, 4, 2.2) });
  let m = buildModel(p); assert.deepEqual(m.warnings, []);
  assert.deepEqual(m.poles.filter(x => x.prefix === 'V' && x.b[2] > 3).map(x => x.a[1]), [4, 4, 4]);
  assert.equal(m.poles.filter(x => x.key.startsWith('g:T') && x.length === 6.2).length, 3); assert.equal(m.poles.filter(x => x.rail).length, 2); assert.equal(m.surfaces[0].guys.filter(g => g.kind === 'corner').length, 4); assert.match(guyText(m.surfaces[0].guys), /sur la structure/); assert.equal(m.surfaces[0].label, 'TE01'); assert.equal(m.surfaces[0].area, 16);
  const xs = surfaceQuads(p.surfaces[0]).flat().map(q => q[0]); assert.equal(Math.max(...xs), 8);
  turnTent(p.surfaces[0]); m = buildModel(p);
  assert.deepEqual(m.poles.filter(x => x.prefix === 'V' && x.b[2] > 3).map(x => x.a[0]), [4, 4, 4]);
  assert.equal(m.poles.filter(x => x.key.startsWith('g:H') && x.length === 6.2).length, 3);
  const ties = tiesOf(m); for (const x of m.poles) if (x.prefix !== 'V') assert.ok(ties.get(x.label) >= 2, x.key);
  const start = structuredClone(p.surfaces[0]); for (let n = 0; n < 4; n++) turnTent(p.surfaces[0]); assert.deepEqual(p.surfaces[0], start);
  p.settings.tension = false; assert.match(buildModel(p).warnings.join(), /tendeurs/);
  copyFloor(p, 2.2, 4); assert.match(buildModel(p).warnings.join(), /traverse/); removeFloor(p, 4);
  p.surfaces[0].x0 += 0.5; p.surfaces[0].x1 += 0.5; assert.match(buildModel(p).warnings.join(), /aucun poteau/);
});

test('lits : 8 places de 1 × 2 m sur un 4 × 4 m, sans doublon', () => {
  const p = fromTemplate('base'); fillBeds(p, 2.2); fillBeds(p, 2.2);
  assert.equal(buildModel(p).beds, 8); assert.ok(p.surfaces.every(f => surfaceSize(f).area === 2));
  toggleBed(p, bedAt(p, 2.5, 2.5, 2.2)); assert.equal(buildModel(p).beds, 7);
});

test('étages : copier, déplacer, supprimer ; tout suit', () => {
  const p = fromTemplate('base'); fillBeds(p, 2.2); p.objects.push(obj('ladder', { y: 6 })); p.objects.push(obj('ladder', { id: 50, z: 2.2 }));
  assert.equal(nextFloor(p), 4.4); copyFloor(p, 2.2, 4.4); assert.deepEqual(p.floors, [2.2, 4.4]); assert.equal(p.squares.length, 8);
  removePole(p, 'g:H:2.20:1:1-3');
  assert.equal(moveFloor(p, 2.2, 4.4), false); assert.ok(moveFloor(p, 2.2, 2)); assert.equal(p.settings.height, 2);
  assert.ok(p.surfaces.every(f => f.z === 2)); assert.equal(p.objects[0].h, 2); assert.equal(p.objects[1].z, 2); near(p.objects[1].h, 2.4); assert.ok(p.overrides['g:H:2.00:1:1-3']);
  assert.ok(moveFloor(p, 4.4, 4)); near(p.objects[1].h, 2);
  removeFloor(p, 4); assert.deepEqual(p.floors, [2]); assert.equal(p.squares.length, 4); assert.equal(p.objects.length, 1); assert.equal(removeFloor(p, 2), false);
});

test('deux étages : un poteau reste d’un seul tenant, sauf si on accepte deux morceaux', () => {
  const p = fromTemplate('base'); copyFloor(p, 2.2, 4.4); p.stock = [{ length: 5, qty: null }];
  let m = buildModel(p); assert.equal(m.totals.V, 9); assert.ok(m.coherent); assert.match(m.warnings.join(), /Plus long que ta plus grande perche.*5,15/);
  p.stock = [{ length: 6, qty: null }]; assert.ok(!/Plus long/.test(buildModel(p).warnings.join()));
  p.stock = [{ length: 5, qty: null }]; p.settings.splice = true; m = buildModel(p); const joints = m.nodes.filter(n => n.joint);
  assert.ok(m.poles.every(x => x.length <= 5)); assert.ok(m.coherent, m.warnings.join()); assert.equal(joints.length, 9); assert.ok(joints.every(n => n.poles.length === 4 && n.lashings === 2)); assert.equal(m.poles.filter(x => x.splint).length, 18);
  assert.equal(levelPlans(m, p).filter(l => l.title.startsWith('Étage')).length, 2); assert.ok(!/NaN|undefined/.test(levelPlans(m, p).map(l => l.svg).join('') + elevation(m, p, 'front')));
});

test('terrasse : plancher et garde-corps, ouverte vers le pilotis et la terrasse voisine', () => {
  const p = fromTemplate('base'); p.rows = 6; addTerrace(p, 1, 3, 2.2); assert.equal(p.objects.length, 3); addTerrace(p, 2, 3, 2.2);
  assert.equal(p.objects.length, 4); assert.equal(p.surfaces.length, 2); assert.equal(p.squares.length, 6); assert.deepEqual(buildModel(p).warnings, []);
  assert.equal(addTerrace(p, 99, 0, 2.2), false);
});

test('modèle staff : 29 poteaux comme sur le plan 2016', () => assert.equal(buildModel(fromTemplate('staff')).totals.V, 29));

test('les carrés voisins partagent poteaux et perches ; le plancher est à 2,20 m', () => {
  const p = freshProject();
  toggleSquare(p, 0, 0, 2.2);
  assert.deepEqual(buildModel(p).totals, { V: 4, H: 2, T: 3 });
  toggleSquare(p, 1, 0, 2.2);
  const m = buildModel(p);
  assert.deepEqual(m.totals, { V: 6, H: 2, T: 5 });
  near(Math.max(...m.poles.filter(x => x.prefix === 'T').map(x => x.a[2])) + p.settings.diameter / 2, 2.2);
  toggleSquare(p, 0, 0, 2.2); toggleSquare(p, 1, 0, 2.2);
  assert.equal(buildModel(p).poles.length, 0);
  assert.equal(toggleSquare(p, 99, 0, 2.2), false);
});

test('une ligne trop longue est coupée sur un poteau', () => {
  assert.deepEqual(splitRun([0, 2, 4, 6], 0.15, 0.15, 0.15, 5).map(s => +(s.to - s.from).toFixed(2)), [4.3, 2.3]);
  assert.equal(splitRun([0, 2, 4, 6], 0.15, 0.15, 0.15, 7).length, 1);
  assert.equal(splitRun([0, 2, 4, 6], 0.1, 0.1, 0.1, 7, 1).length, 3);
});

test('structure de tendeurs : seulement le long des tentes', () => {
  const p = long(wide(fromTemplate('base'))); assert.equal(buildModel(p).totals.H, 3);
  p.surfaces.push({ id: 1, ...tentAt(PILOTIS.tents[0], 4, 4, 2.2) }); const m = buildModel(p);
  assert.equal(m.poles.filter(x => x.prefix === 'T' && x.length > 6).length, 3); assert.equal(m.totals.H, 5);
  p.surfaces[0].z = 0; p.surfaces[0].z2 = 2.2; assert.equal(buildModel(p).totals.H, 3, 'au sol, les tendeurs vont au sol');
});

test('un ancien projet passe aux perches de 4,20 m', () => {
  const old = fromTemplate('base'); delete old.settings.splice; old.settings.span = 'square'; old.settings.tension = false;
  const p = normalizeProject(old); assert.equal(buildModel(p).poles.find(x => x.prefix === 'H').length, 4.2); assert.equal(p.settings.tension, true);
  p.settings.span = 'square'; assert.equal(normalizeProject(p).settings.span, 'square');
});

test('retouches : allonger, supprimer, et oubli quand le carré disparaît', () => {
  const p = fromTemplate('base'), post = buildModel(p).poles.find(x => x.key === 'g:V:2,2'), s = stretched(post, 0, 1);
  setPoleEnds(p, post.key, s.a, s.b);
  near(buildModel(p).poles.find(x => x.key === post.key).length, 3.95);
  p.settings.burial = 0.5;
  near(buildModel(p).poles.find(x => x.key === post.key).length, 4);
  removePole(p, 'g:V:1,1');
  assert.equal(buildModel(p).totals.V, 8);
  toggleSquare(p, 1, 1, 2.2); toggleSquare(p, 1, 1, 2.2);
  assert.equal(buildModel(p).totals.V, 9);
});

test('noms selon la direction', () => {
  assert.equal(directionOf({ a: [0, 0, 0], b: [0, 0, 3] }), 'vertical');
  assert.equal(directionOf({ a: [0, 0, 1], b: [3, 0, 1] }), 'x');
  assert.equal(directionOf({ a: [0, 0, 1], b: [0, 3, 1] }), 'y');
  assert.equal(directionOf({ a: [0, 0, 0], b: [2, 0, 2] }), 'oblique');
});

test('projet : enregistrer puis rouvrir donne exactement le même pilotis', () => {
  const p = fromTemplate('staff');
  p.name = 'Camp'; p.poles.push({ id: 7, a: [0, 0, 0], b: [2, 0, 2.2] });
  p.objects.push(obj('ladder', { x: 6, y: 10 }), obj('table', { id: 3, x: 5, y: 5, dir: 1 }), obj('landing', { id: 8, h: 1.1 }));
  p.surfaces.push({ id: 4, type: 'roof', x0: 2, y0: 2, x1: 6, y1: 8, z: 3.2, z2: 4.6, axis: 'y', color: '#2f5d3a' }, { id: 5, ...tentAt(PILOTIS.tents[1], 4, 4, 2.2) }); copyFloor(p, 2.2, 4.4);
  removePole(p, 'o:1:3'); removePole(p, 'g:V:2,2');
  assert.deepEqual(parseProject(serializeProject(p)), p);
  assert.deepEqual(buildModel(parseProject(serializeProject(p))), buildModel(p));
});

test('ancien projet : une table garde sa vraie hauteur, l’échelle celle du plancher', () => {
  const p = normalizeProject({ objects: [{ id: 1, type: 'table', x: 1, y: 1, dir: 0, h: 2.2 }, { id: 2, type: 'ladder', x: 1, y: 1, dir: 0, h: 2.2 }] });
  assert.equal(p.objects[0].h, 0.8); assert.equal(p.objects[1].h, 2.2); assert.deepEqual(p.floors, [2.2]);
});

test('fichier abîmé ou piégé : refusé ou nettoyé', () => {
  assert.throws(() => parseProject('bonjour')); assert.throws(() => parseProject('{"format":"autre"}'));
  const p = normalizeProject({ settings: { module: 'x', height: 1e9 }, squares: [{ i: 0, j: 0, z: null }, null, 4], poles: [{ a: [0, 0], b: null }], surfaces: [{ type: 'roof', color: '"><script>' }], overrides: { '"><b>': { off: true } }, stock: 'x' });
  assert.equal(p.settings.module, 2); assert.equal(p.settings.height, 8); assert.equal(p.poles.length, 0);
  assert.equal(p.surfaces[0].color, PILOTIS.colors.roof); assert.deepEqual(p.overrides, {}); assert.equal(p.squares.length, 1);
  buildModel(p);
});

test('dimensions des bâches', () => {
  near(surfaceSize({ type: 'roof', x0: 0, y0: 0, x1: 4, y1: 6, z: 3, z2: 4.5, axis: 'y' }).length, 5);
  near(surfaceSize({ type: 'wall', x0: 0, y0: 0, x1: 4, y1: 0, z: 0, z2: 2.2 }).area, 8.8);
});

// ── Découpe ──
const check = (pieces, stock, r, kerf) => {
  const labels = r.bars.flatMap(b => b.items.map(p => p.label));
  assert.equal(labels.length + r.unplaced.length + r.tooLong.length, pieces.length); assert.equal(new Set(labels).size, labels.length);
  for (const b of r.bars) { const used = b.items.reduce((n, p) => n + p.length, 0) + kerf * (b.items.length - 1); assert.ok(used <= b.stock + 1e-6); assert.ok(b.offcut <= b.stock - used + 1e-6); }
  for (const s of stock) if (s.qty !== null) assert.ok(r.bars.filter(b => b.stock === s.length).length <= s.qty);
};
const pieces = list => list.map((length, i) => ({ label: `P${i}`, length }));

test('découpe : combine les morceaux au lieu de gaspiller', () => {
  const list = pieces([3, 3, 3, 2, 2, 2]), r = optimizeCuts(list, [{ length: 5, qty: 100 }], { kerf: 0 });
  assert.equal(r.bars.length, 3); assert.equal(r.offcuts, 0); assert.ok(r.optimal); assert.equal(r.used[0].left, 97);
  assert.equal(optimizeCuts(list, [{ length: 5, qty: 100 }], { kerf: 0.01 }).bars.length, 5, 'le trait de scie compte');
});

test('découpe : trop peu de perches, ou pièce trop longue', () => {
  const stock = [{ length: 5, qty: 2 }], list = pieces([4, 4, 4, 6]), r = optimizeCuts(list, stock);
  check(list, stock, r, 0.01);
  assert.equal(r.tooLong.length, 1); assert.deepEqual(r.missing, [{ length: 5, count: 1 }]); assert.equal(r.optimal, false);
  assert.equal(optimizeCuts(list, []).tooLong.length, 4);
  assert.equal(optimizeCuts([], stock).total, 0);
});

test('découpe : même résultat que la recherche exhaustive sur de petits cas', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) {
    const list = pieces(Array.from({ length: 3 + Math.floor(rnd() * 6) }, () => Math.round((0.5 + rnd() * 3.5) * 10) / 10));
    const stock = n % 2 ? [{ length: 5, qty: null }] : [{ length: 4, qty: null }, { length: 6, qty: null }], r = optimizeCuts(list, stock);
    check(list, stock, r, 0.01);
    const cm = list.map(p => Math.round(p.length * 100)); let best = Infinity;
    const cost = load => { const f = stock.map(x => x.length * 100).filter(L => L + 1 >= load); return f.length ? Math.min(...f) : Infinity; };
    const go = (i, bars) => { if (i === cm.length) { best = Math.min(best, bars.reduce((a, b) => a + cost(b), 0)); return; } for (let k = 0; k < bars.length; k++) { if (cost(bars[k] + cm[i] + 1) === Infinity) continue; bars[k] += cm[i] + 1; go(i + 1, bars); bars[k] -= cm[i] + 1; } bars.push(cm[i] + 1); go(i + 1, bars); bars.pop(); };
    go(0, []);
    assert.equal(Math.round(r.total * 100), best, `cas ${n}`);
  }
});

test('découpe du pilotis staff dans 100 perches de 5 m', () => {
  const stock = [{ length: 5, qty: 100 }], list = buildModel({ ...fromTemplate('staff'), stock }).poles, r = optimizeCuts(list, stock);
  check(list, stock, r, 0.01); assert.equal(r.unplaced.length, 0); assert.equal(r.tooLong.length, 0);
  assert.deepEqual(orderOptions(list, [5]).map(o => o.count >= r.bars.length), [true]);
});

test('plans 2D : chaque perche apparaît et le nom du projet est échappé', () => {
  const p = fromTemplate('base'), m = buildModel(p), ground = groundPlan(m, p), levels = levelPlans(m, p);
  assert.ok(m.poles.filter(x => x.prefix === 'V').every(x => ground.includes(x.label)));
  assert.equal(levels.length, 2); assert.ok(m.nodes.every(n => levels[1].svg.includes(n.label)));
  assert.ok(m.poles.filter(x => x.prefix !== 'V').every(x => levels[0].svg.includes(x.label)));
  assert.ok(elevation(m, p, 'front').includes('2,20 m')); assert.ok(!/NaN|undefined/.test(ground + levels[0].svg + elevation(m, p, 'side')));
  const empty = buildModel(freshProject()); assert.ok(!/NaN|Infinity/.test(groundPlan(empty, freshProject()) + elevation(empty, freshProject(), 'side')));
});

test('exports : dossier et classeur complets avec tentes, lits, étages et préfabriqués', () => {
  const p = fromTemplate('base'); p.name = '<b>Camp</b>'; fillBeds(p, 2.2); copyFloor(p, 2.2, 4.4); addTerrace(p, 1, 3, 2.2); p.surfaces.push({ id: 90, ...tentAt(PILOTIS.tents[1], 4, 4, 4.4) });
  Object.keys(PILOTIS.prefabs).forEach((type, n) => p.objects.push(obj(type, { id: 100 + n, x: 2 + n })));
  const model = buildModel(p), cuts = optimizeCuts(model.poles, p.stock), html = pilotisPrintHtml({ project: p, model, cuts }), sheets = pilotisSheets({ project: p, model, cuts });
  assert.ok(!/undefined|NaN|<b>Camp/.test(html)); assert.ok(!/undefined|NaN/.test(JSON.stringify(sheets)));
  for (const n of model.nodes) assert.ok(html.includes(n.label) && whereOf(n));
  for (const f of model.surfaces) assert.ok(html.includes(f.label) && surfaceName(f));
  assert.deepEqual(sheets.map(s => s.title), ['Perches', 'Récapitulatif', 'Découpe résumée', 'Découpe', 'Nœuds', 'Tentes, bâches, lits']);
});

const [chapi, shelterBig, shelterSmall] = PILOTIS.bigTents;
const camp = (p, add) => { for (const f of add.tents || []) p.surfaces.push({ id: nextId(p), ...f }); for (const v of add.cars || []) p.vehicles.push({ id: nextId(p), ...v }); return buildModel(p); };

test('chapiteau et shelters : mâts, poteaux et sardines du contrat de location', () => {
  for (const [t, masts, posts, pegs] of [[chapi, 3, 20, 20], [shelterBig, 2, 8, 10], [shelterSmall, 2, 8, 10]]) for (const turn of [0, 1]) {
    const f = tentAt(t, 10, 10, 0); setTentTurn(f, turn); const frame = bigTentFrame(f);
    assert.deepEqual([frame.masts.length, frame.posts.length, bigTentGuys(f).length], [masts, posts, pegs], t.name);
    const q = bigTentQuads(f).flat(), span = k => Math.max(...q.map(v => v[k])) - Math.min(...q.map(v => v[k]));
    near(span(turn), t.length); near(span(1 - turn), t.width); near(span(2), t.open ? t.ridge - t.wall : t.ridge);
    near(roofAt(f, 10, 10), t.ridge); near(roofAt(f, f.x0, f.y0), t.wall); assert.equal(roofAt(f, f.x0 - 0.1, 10), null);
  }
});

test('camp autour : aucune perche en plus, projet gardé tel quel après réouverture', () => {
  const p = fromTemplate('base'), alone = buildModel(fromTemplate('base')), m = camp(p, { tents: [tentAt(chapi, 16, 4, 0), tentAt(shelterBig, -6, 4, 0), tentAt(shelterSmall, 16, 12, 0), tentAt(shelterSmall, -6, 12, 0)], cars: PILOTIS.vehicles.map((v, i) => vehicleAt(v.id, 2 + 4 * i, 13, 1)) });
  assert.deepEqual(m.warnings, []); assert.equal(m.poles.length, alone.poles.length); assert.equal(m.wood, alone.wood); assert.deepEqual(m.vehicles.map(v => v.label), ['C01', 'C02', 'C03']);
  assert.equal(frameText(m.surfaces[0]), '3 mâts, 20 poteaux de côté, 20 sardines');
  assert.deepEqual(parseProject(serializeProject(p)), p);
  const plan = levelPlans(m, p).at(-1); assert.match(plan.title, /Plan du camp/); for (const x of [...m.surfaces, ...m.vehicles]) assert.ok(plan.svg.includes(x.label)); assert.ok(!/NaN|undefined/.test(plan.svg));
  const only = freshProject(); assert.ok(!/NaN|Infinity|undefined/.test(levelPlans(camp(only, { cars: [vehicleAt('car', 3, 3)] }), only)[0].svg));
});

test('camp autour : chevauchements, tente en hauteur et stock dépassé sont signalés', () => {
  const says = (add, text) => assert.match(camp(fromTemplate('base'), add).warnings.join(' '), text);
  says({ cars: [vehicleAt('car', 2, 4, 1)] }, /C01 est garé sur des perches/);
  says({ cars: [vehicleAt('car', 14, 4), vehicleAt('van', 15, 4)] }, /C01 et C02 se chevauchent/);
  says({ tents: [tentAt(chapi, 16, 4, 0)], cars: [vehicleAt('car', 14, 4)] }, /C01 et TE01 se chevauchent/);
  says({ tents: [tentAt(chapi, 4, 4, 0)] }, /perches traversent la toile/);
  says({ tents: [tentAt(chapi, 16, 4, 2)] }, /se monte au sol/);
  says({ tents: [tentAt(chapi, 16, 4, 0), tentAt(chapi, 16, 14, 0)] }, /2 posés, mais 1 en stock/);
  // Une voiture passe entre deux poteaux, sous le plancher.
  const p = fromTemplate('base'); assert.deepEqual(camp(p, { cars: [vehicleAt('car', 3, 4, 1)] }).warnings.length > 0, false);
});

test('SNJ : arceaux, tendeurs de côté, pignons ouverts ou fermés, et deux tentes jointes sans alerte', () => {
  for (const t of PILOTIS.bigTents.filter(x => x.arch)) {
    const f = tentAt(t, 10, 10, 0), frame = bigTentFrame(f); assert.deepEqual([frame.masts.length, frame.rafters.length, bigTentGuys(f).length], [0, 6, 6]); near(roofAt(f, 10, 10), t.ridge);
    const open = bigTentQuads(f).length; f.shut = true; assert.equal(bigTentQuads(f).length, open + 4);
    const p = fromTemplate('base'), m = camp(p, { tents: [tentAt(t, 16, 4, 0), tentAt(t, 16 + t.length, 4, 0)] }); assert.deepEqual(m.warnings, []); assert.match(frameText(m.surfaces[0]), /3 arceaux, 6 tendeurs/); assert.deepEqual(parseProject(serializeProject(p)), p);
  }
});

test('plusieurs modèles : le modèle ajouté garde ses perches, ses retouches et ses meubles', () => {
  const src = fromTemplate('base'); src.squares[0].dir = 'x'; fillBeds(src, 2.2); src.surfaces.push({ id: 90, ...tentAt(PILOTIS.tents[0], 4, 4, 2.2) }); src.objects.push(obj('dish', { id: 91, x: 6, y: 3, dir: 3, w: 2, l: 1, h: 1, z: 0 }), obj('table', { id: 92, x: 4, y: 4 })); src.vehicles.push({ id: 93, ...vehicleAt('car', 3, 12) });
  for (const pole of buildModel(src).poles) setPoleEnds(src, pole.key, pole.a, pole.b.map((v, i) => v + (pole.b[i] - pole.a[i]) * 0.02));
  const alone = buildModel(src), count = Object.keys(src.overrides).length, before = JSON.stringify(src), t = fromTemplate('base'), mine = buildModel(t);
  assert.equal(mergeModel(t, src, 6, 3), null); const m = buildModel(t);
  assert.equal(JSON.stringify(src), before); assert.equal(Object.keys(t.overrides).length, count, 'retouches suivies'); assert.equal(m.poles.length, mine.poles.length + alone.poles.length); near(m.wood, mine.wood + alone.wood); assert.ok(m.coherent, m.warnings.join());
  assert.deepEqual(parseProject(serializeProject(t)), t); assert.match(mergeModel(t, src, 6, 3), /déjà un pilotis/); assert.match(mergeModel(t, src, 59, 0), /place/); assert.match(mergeModel(t, freshProject(), 0, 0), /aucun carré/);
  const wideModel = fromTemplate('base'); wideModel.settings.module = 1.5; assert.match(mergeModel(t, wideModel, 20, 20), /autre taille/);
});

test('découpe résumée : toutes les perches y sont, en moins de lignes', () => {
  const stock = [{ length: 5, qty: null }], m = buildModel({ ...fromTemplate('staff'), stock }), cuts = optimizeCuts(m.poles, stock), groups = cutGroups(cuts);
  assert.equal(groups.reduce((n, g) => n + g.count, 0), cuts.bars.length); assert.equal(groups.reduce((n, g) => n + g.count * g.items.length, 0), m.poles.length); assert.ok(groups.length < cuts.bars.length / 3, `${groups.length} lignes pour ${cuts.bars.length} perches`);
});

test('terrain : coordonnées sous toutes leurs formes', () => {
  const at = { lat: 50.407222, lng: 5.397778 };
  for (const s of ['50.407222, 5.397778', '50.407222 5.397778', '50,407222; 5,397778', '50°24\'26.0"N 5°23\'52.0"E', '50°24′26.0″N, 5°23′52.0″E', '(50.407222, 5.397778)', '50.407222° N, 5.397778° E', 'https://www.google.com/maps/place/A/@50.4,5.3,17z/data=!3d50.407222!4d5.397778', 'https://www.google.com/maps/@50.407222,5.397778,18z', 'https://maps.google.com/?q=50.407222,5.397778']) assert.deepEqual(parseCoordinates(s), at, s);
  for (const s of ['', 'Ocquier', '91.5, 5.2', 'https://maps.app.goo.gl/abc123']) assert.equal(parseCoordinates(s), null, s);
  assert.deepEqual(imageSources(at).map(s => s.name)[0], 'Wallonie'); const b = boundsOf(at, 100); near((b[2] - b[0]) * Math.cos(at.lat * Math.PI / 180), 100);
});

test('terrain : la pente allonge les poteaux du bas, jamais le plancher', () => {
  const n = 9, slope = angle => ({ image: '', lat: 50.4, lng: 5.4, w: 80, h: 80, x: 0, y: 0, angle, heights: Array.from({ length: n * n }, (_, k) => 200 + (k % n) * 1), coarse: false, relief: true, credit: '' }); // 10 % : monte vers l'est
  const p = fromTemplate('base'), flat = buildModel(fromTemplate('base')); p.terrain = slope(0); const m = buildModel(p), posts = m.poles.filter(x => x.prefix === 'V').sort((a, b) => a.a[0] - b.a[0]);
  assert.deepEqual(slopeOf(p), { percent: 10, under: 0.4, range: 8 }); near(posts[0].length, 3.35); near(posts[8].length, 2.95); assert.ok(m.coherent); near(Math.max(...m.poles.map(x => x.b[2])), Math.max(...flat.poles.map(x => x.b[2])));
  p.terrain = slope(180); near(buildModel(p).poles.filter(x => x.prefix === 'V').sort((a, b) => a.a[0] - b.a[0])[0].length, 2.95);
  p.terrain = slope(90); const front = buildModel(p).poles.filter(x => x.prefix === 'V').sort((a, b) => a.a[1] - b.a[1]); near(front[0].length, 3.35); near(front[8].length, 2.95);
  p.objects.push(obj('latrine', { id: 5, x: 30, y: 4, l: 1.4, h: 2 })); p.terrain = slope(0); assert.deepEqual(buildModel(p).warnings, [], 'feuillées plus haut sur la pente'); p.objects = [];
  p.terrain.relief = false; near(buildModel(p).wood, flat.wood); assert.deepEqual(parseProject(serializeProject(p)), p);
  assert.equal(normalizeProject({ terrain: { heights: [1, 'x'], relief: true, image: '../x', angle: 1e9 } }).terrain.relief, false);
  const image = 'data:image/jpeg;base64,AAAA'; assert.equal(parseImage(serializeProject(p, PILOTIS, new Date(), image)), image); assert.equal(parseImage('{"image":"javascript:1"}'), '');
  p.terrain.image = 'a'; assert.ok(levelPlans(buildModel(p), p, PILOTIS, image).at(-1).svg.includes(image));
});

test('terrain choisi sur la carte : coins → rectangle, contour, image et relief', () => {
  const at = { lat: 50.4072, lng: 5.3978 }, k = 111320, pt = (x, y) => ({ lat: at.lat + y / k, lng: at.lng + x / (k * Math.cos(at.lat * Math.PI / 180)) }), area = areaOf([pt(-100, 60), pt(100, 60), pt(100, -60), pt(-100, -60)]);
  assert.ok(Math.abs(area.w - 224) <= 2 && Math.abs(area.h - 144) <= 2, `${area.w} × ${area.h}`); assert.ok(Math.abs(surfaceOf(area.border) - 24000) < 150); assert.equal(areaText(24000), '2,40 ha'); assert.equal(area.tooBig, false); assert.ok(areaOf([pt(-400, 0), pt(400, 0), pt(0, 50)]).tooBig);
  assert.ok(area.border[0][0] < -99 && area.border[0][1] < -59, 'premier coin au nord-ouest'); near(fromMercator(toMercator(at)).lat, at.lat);
  for (const s of PILOTIS.terrain.images) { const u = imageUrl(s, at, 224, 144); assert.ok(!/[{}]/.test(u) && u.includes('1244') && u.includes('800'), u); const tile = tileUrl(s, { x: 33747, y: 22124, z: 16 }); assert.ok(!/[{}]|jpe?g/.test(tile) && /transparent=true/i.test(tile), tile); }
  const p = fromTemplate('base'); p.terrain = { image: '', ...area.at, w: area.w, h: area.h, x: 0, y: 0, angle: 90, heights: null, coarse: false, relief: false, credit: '', border: area.border }; assert.deepEqual(parseProject(serializeProject(p)), p);
  const b = borderOf(p); near(b[0][0], 4 - area.border[0][1]); assert.match(levelPlans(buildModel(p), p).at(-1).note, /2,\d\d ha/);
});

test('zones : nommées, tournées, gardées, sans aucune perche', () => {
  const p = fromTemplate('base'), wood = buildModel(p).wood;
  for (const z of PILOTIS.zones) p.zones.push({ id: nextId(p), ...zoneAt(z.id, 20, 10), name: zoneName(p, z.name) }); assert.equal(zoneName(p, 'Cuisine'), 'Cuisine 2');
  p.zones[0].angle = 90; p.zones[0].w = 8; p.zones[0].name = 'Bisons <3'; const m = buildModel(p); assert.equal(m.wood, wood); assert.deepEqual(m.warnings, []); near(m.zones[0].x1 - m.zones[0].x0, 6); near(m.zones[0].y1 - m.zones[0].y0, 8);
  assert.deepEqual(parseProject(serializeProject(p)), p); const plan = levelPlans(m, p).at(-1).svg; assert.ok(plan.includes('Bisons &lt;3') && !plan.includes('Bisons <3')); assert.ok(!/NaN|undefined/.test(plan));
  const n = normalizeProject({ zones: [{ w: 1e9, color: 'x', name: 42 }, null] }).zones; assert.deepEqual([n.length, n[0].w, n[0].name], [1, 300, '42']);
});

test('feuillées : assise à 48 cm, tenue par quatre poteaux, bâches sur trois côtés', () => {
  for (const dir of [0, 1, 2, 3]) for (const w of [1.2, 2, 4]) {
    const p = freshProject(); p.objects.push(obj('latrine', { id: 1, x: 6, y: 6, dir, w, l: 1.4, h: 2 })); const m = buildModel(p); assert.ok(m.coherent, `${dir} ${w} ${m.warnings}`);
    assert.equal(m.surfaces.filter(f => f.type === 'wall').length, 3); assert.equal(m.surfaces.filter(f => f.type === 'floor').length, 2); assert.ok(m.surfaces.filter(f => f.type === 'floor').every(f => f.z === PILOTIS.latrineSeat)); assert.ok(m.surfaces.every(f => surfaceName(f)));
  }
});

test('terrain : chaque serveur de la config est autorisé par les deux pages', () => {
  for (const page of ['index.html', 'pilotis-hors-ligne.html']) { // la page des scouts est une copie de la seconde
     const rule = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8').match(/connect-src[^;]*/)[0]; for (const s of [...PILOTIS.terrain.images, ...PILOTIS.terrain.reliefs, ...PILOTIS.terrain.places]) assert.ok(rule.includes(new URL(s.url.replace(/[{}]/g, '')).origin), `${page} ${s.url}`); }
});

test('camp autour : un fichier abîmé est nettoyé', () => {
  const p = normalizeProject({ vehicles: [{ type: 'car', x: 1, y: 1, l: 999, color: 'url(x)', dir: 9 }, { type: 'tank' }], surfaces: [{ ...tentAt(chapi, 5, 5, 0), posts: 1e9, masts: -4, model: '<b>' }] });
  assert.equal(p.vehicles.length, 1); assert.deepEqual([p.vehicles[0].l, p.vehicles[0].dir, p.vehicles[0].color], [15, 1, PILOTIS.vehicles[0].color]);
  assert.deepEqual([p.surfaces[0].posts, p.surfaces[0].masts, p.surfaces[0].model], [80, 1, '']); assert.deepEqual(normalizeProject({}).vehicles, []);
});
test('terrain : un village se trouve sans accents, avec son code postal, et le nom exact passe en premier', () => {
  assert.equal(placeWhere('4560 Ocquier', 'NAME'), "UPPER(NAME) LIKE '%__Q___R%'");
  assert.equal(placeWhere("x' OR 1=1 --", 'NAME'), "UPPER(NAME) LIKE '%X__R%'");
  const list = ['Liège', 'Angleur', 'Saint-Liège', 'Liégeois'].map(name => ({ name }));
  assert.deepEqual(rankPlaces('liege', list).map(p => p.name), ['Liège', 'Liégeois', 'Saint-Liège']);
  assert.deepEqual(rankPlaces('Macon, Momignies', [{ name: 'Macon' }, { name: 'Maçonnerie' }]).map(p => p.name), ['Macon', 'Maçonnerie']);
});

const landed = () => { const p = fromTemplate('base'); p.terrain = { image: '', lat: 50, lng: 5, w: 100, h: 80, x: 7, y: -3, angle: 20, heights: [0, 3, 6, 1, 4, 7, 2, 5, 8], coarse: false, relief: true, credit: '' }; p.zones.push({ id: 1, ...zoneAt('patrol', -5, 4) }); return p; };
const bars = p => buildModel(p).poles.map(x => `${x.label} ${x.length.toFixed(2)}`);
test('grille : agrandir de chaque côté garde le pilotis, ses retouches et sa place sur le terrain', () => {
  for (const [side, n, di, dj] of [['left', 3, 3, 0], ['back', 1, 0, 1], ['right', 5, 0, 0], ['front', 2, 0, 0]]) {
    const p = landed(), pole = buildModel(p).poles.find(x => x.direction === 'x'); setPoleEnds(p, pole.key, [pole.a[0] - 0.3, pole.a[1], pole.a[2]], pole.b);
    const before = bars(p), m = p.settings.module, [cx, cy] = terrainCenter(p), [zx, zy] = [p.zones[0].x, p.zones[0].y];
    assert.equal(resizeGrid(p, side, n), n); assert.deepEqual(bars(p), before, side);
    const [nx, ny] = terrainCenter(p); assert.ok(Math.abs(nx - cx - di * m) < 0.01 && Math.abs(ny - cy - dj * m) < 0.01, side);
    assert.deepEqual([p.zones[0].x, p.zones[0].y], [zx + di * m, zy + dj * m]); assert.deepEqual(normalizeProject(p).squares, p.squares);
  }
});
test('grille : réduire s’arrête aux carrés construits', () => {
  const p = landed(), n = p.squares.length; for (const side of ['left', 'right', 'back', 'front']) resizeGrid(p, side, -50);
  assert.equal(p.squares.length, n); assert.ok(['left', 'right', 'back', 'front'].every(s => gridRoom(p, s).less === 0)); assert.deepEqual(trimGrid(p), [0, 0]);
  assert.equal(normalizeProject(p).squares.length, n); const empty = freshProject(); resizeGrid(empty, 'right', -50); assert.equal(empty.cols, 1);
});
test('grille : un carré posé à côté l’agrandit, sans dépasser le maximum', () => {
  const p = freshProject(), { cols, rows } = p; assert.deepEqual(growTo(p, -2, rows), [2, 0]); assert.deepEqual([p.cols, p.rows], [cols + 2, rows + 1]);
  assert.ok(toggleSquare(p, 0, rows, 2.2)); const copy = JSON.stringify(p); assert.equal(growTo(p, 0, PILOTIS.maxGrid), null); assert.equal(JSON.stringify(p), copy);
});
test('terrain : tourner garde le pilotis au même endroit de la prairie ; changer de modèle garde le terrain', () => {
  const p = landed(), [x, y] = gridCenter(p), low = groundOf({ ...p, squares: [] }), spot = q => { const [cx, cy] = terrainCenter(q), a = -q.terrain.angle * Math.PI / 180, dx = x - cx, dy = y - cy; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)].map(v => Math.round(v * 100) / 100); };
  assert.ok(low); const before = spot(p); turnTerrain(p, 75); assert.equal(p.terrain.angle, 75); spot(p).forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 0.02));
  slideCamp(p, 2, -1); assert.equal(p.zones[0].x, -3); const next = keepCamp(p, fromTemplate(PILOTIS.templates.at(-1).id)); assert.equal(next.terrain.w, 100); assert.equal(next.zones.length, 1);
});

// Une aile du pilotis de Macon 2026, dessinée perche par perche.
const byHand = (rails = true) => {
  const p = freshProject(), pole = (a, b) => p.poles.push({ id: nextId(p), a, b }); p.stock = [{ length: 9, qty: null }]; p.floors = [2.2, 4.4];
  for (const x of [2, 4, 6]) { for (const y of [4, 6, 8]) pole([x, y, -0.45], [x, y, y === 6 ? 5.8 : 4.7]); pole([x, 2.9, 4.4], [x, 9.1, 4.4]); }
  for (const x of [3, 5]) pole([x, 8.1, 4.4], [x, 3.9, 4.4]);
  for (const y of [4, 6, 8, ...(rails ? [3, 9] : [])]) pole([6.1, y, 4.4], [1.9, y, 4.4]); // tracées de droite à gauche
  for (const x of [2, 3, 4, 5]) for (const y of [4, 6]) p.surfaces.push({ id: nextId(p), type: 'weave', x0: x, x1: x + 1, y0: y, y1: y + 2, z: 4.4, z2: 4.4, axis: 'x', color: '#e9d9a6' });
  p.surfaces.push({ id: nextId(p), ...tentAt(PILOTIS.tents[0], 4, 6, 4.4), x0: 2, x1: 6, y0: 4, y1: 8, fly: 0 }); return p;
};
test('pilotis dessiné à la main : pas de fausse alerte, mais la hauteur est bien signalée', () => {
  const m = buildModel(byHand()); assert.ok(m.coherent); assert.equal(m.flying.size, 0); assert.equal(m.warnings.length, 1); assert.match(m.warnings[0], /4,40 m.*aucune croix et aucun garde-corps/);
  assert.ok(m.surfaces.find(f => f.type === 'tent').guys.some(g => g.kind === 'rail')); assert.match(buildModel(byHand(false)).warnings.join(' '), /jusqu’au sol/);
  const p = byHand(); assert.deepEqual(usedCells(p), { i: 1, j: 2, cols: 2, rows: 2 }); assert.deepEqual(gridCenter(p), [4, 6]);
  const l = ladderAt(m, p, 4.5, 8.1, 4.4); assert.equal(l.dir, 0); assert.ok(l.y > 7.9 && l.y < 8.3);
});
test('horizontales : trois carrés en une seule perche quand elle existe', () => {
  assert.deepEqual(splitRun([0, 2, 4, 6], 0.1, 0.1, 0.1, 7, 2).length, 1); assert.deepEqual(splitRun([0, 2, 4, 6], 0.1, 0.1, 0.1, 5, 2).length, 2); assert.deepEqual(splitRun([0, 2, 4, 6, 8], 0.1, 0.1, 0.1, 7, 2).length, 2);
});

const crossed = m => m.poles.flatMap((p, i) => m.poles.slice(i + 1).filter(q => { const c = closest(p, q); return c && c[0] < 0.09; }).map(q => `${p.label}×${q.label}`));
test('perches dessinées : elles se posent à côté des poteaux et les unes sur les autres, sans dériver', () => {
  const p = byHand(), m = buildModel(p); assert.deepEqual(crossed(m), []); assert.ok(m.coherent); assert.equal(m.lashings, 9 * 2 + 6 + 6);
  const stored = JSON.stringify(p.poles); for (const q of m.poles) setPoleEnds(p, q.key, q.a, q.b, q.nudge); assert.equal(JSON.stringify(p.poles.map(x => ({ ...x, a: x.a.map(v => +v.toFixed(2)), b: x.b.map(v => +v.toFixed(2)) }))), stored);
});
test('poteaux : dans le prolongement l’un de l’autre ils n’en font qu’un, aussi avec celui d’un carré', () => {
  const p = freshProject(), add = (z0, z1) => { p.poles.push({ id: nextId(p), a: [2, 2, z0], b: [2, 2, z1] }); mergeUprights(p); };
  add(-0.45, 2.5); add(2.5, 4.7); assert.deepEqual(p.poles.map(x => [x.id, x.a[2], x.b[2]]), [[2, -0.45, 4.7]]); add(6, 7); assert.equal(p.poles.length, 2);
  const q = fromTemplate('base'); q.poles.push({ id: 1, a: [2, 2, 2.2], b: [2, 2, 5] }); const posts = buildModel(q).poles.filter(x => x.direction === 'vertical');
  assert.equal(posts.length, 9); assert.deepEqual([posts[0].a[2], posts[0].b[2]], [-0.45, 5]); removePole(q, 'm:1'); assert.equal(buildModel(q).poles.find(x => x.label === 'V01').length, 2.95);
});
test('tente : les poteaux du faîte montent d’un mètre, dessinés à la main ou non ; tous si on le choisit', () => {
  const p = byHand(); p.poles.forEach(x => { if (x.b[2] === 5.8) x.b[2] = 4.7; }); const tops = () => buildModel(p).poles.filter(x => x.direction === 'vertical').map(x => x.b[2]);
  assert.equal(tops().filter(z => z === 5.4).length, 3); p.settings.tentPosts = 'all'; assert.equal(tops().filter(z => z === 5.4).length, 9);
  const q = fromTemplate('base'); q.surfaces.push({ id: 9, ...tentAt(PILOTIS.tents[2], 4, 4, 2.2) }); assert.equal(buildModel(q).poles.filter(x => x.direction === 'vertical' && x.b[2] === 3.2).length, 3);
});
test('tendeurs : la perche est trouvée même un peu décalée, et s’ajoute en un geste sur une structure dessinée', () => {
  const kinds = p => buildModel(p).surfaces.find(f => f.type === 'tent').guys.filter(g => ['rail', 'ground'].includes(g.kind)).map(g => g.kind), p = byHand();
  p.poles.filter(x => x.a[1] === 3 || x.a[1] === 9).forEach(x => { const y = x.a[1] === 3 ? 2.6 : 9.4; x.a[1] = x.b[1] = y; }); assert.ok(kinds(p).every(k => k === 'rail'));
  const q = byHand(false); q.poles.forEach(x => { if (x.a[1] === 2.9) { x.a[1] = 3.9; x.b[1] = 8.1; } }); assert.ok(kinds(q).includes('ground'));
  assert.equal(addRails(q, q.surfaces.find(f => f.type === 'tent'), nextId), 2); assert.ok(kinds(q).every(k => k === 'rail')); const m = buildModel(q); assert.deepEqual(crossed(m), []); assert.ok(m.coherent); assert.equal(addRails(q, q.surfaces.find(f => f.type === 'tent'), nextId), 0);
});
test('toit en pente : les chevrons gardent leur lettre et se posent sur les pannes', () => {
  const p = freshProject(), pole = (a, b) => p.poles.push({ id: nextId(p), a, b });
  for (const x of [2, 6]) { pole([x, 2, -0.45], [x, 2, 2.6]); pole([x, 6, -0.45], [x, 6, 3.4]); } pole([1.9, 2, 2.4], [6.1, 2, 2.4]); pole([1.9, 6, 3.2], [6.1, 6, 3.2]);
  for (const x of [2, 4, 6]) pole([x, 1.8, 2.36], [x, 6.2, 3.24]);
  const m = buildModel(p); assert.deepEqual(m.totals, { H: 2, T: 3, V: 4 }); assert.deepEqual(crossed(m), []); assert.ok(m.coherent, m.warnings.join(' '));
});
test('plans : les étages dessinés à la main ont chacun leur plan', () => {
  const p = byHand(); p.surfaces.push({ id: nextId(p), type: 'floor', x0: 2, x1: 6, y0: 4, y1: 6, z: 2.2, z2: 2.2, axis: 'x', color: '#c9935e' }); for (const y of [4, 6]) p.poles.push({ id: nextId(p), a: [1.9, y, 2.2], b: [6.1, y, 2.2] });
  const titles = levelPlans(buildModel(p), p).map(l => l.title).join(' | '); assert.match(titles, /2,20 m/); assert.match(titles, /4,40 m/); assert.doesNotMatch(titles, /autres hauteurs/);
});

// Toits dessinés à la main : poteaux, pannes, puis chevrons d'une panne à l'autre.
const roof = build => { const p = freshProject(), add = (a, b, o = 0.1) => { const e = o ? stretched({ a, b }, o, o) : { a, b }; p.poles.push({ id: nextId(p), a: e.a.map(v => +v.toFixed(2)), b: e.b.map(v => +v.toFixed(2)) }); }; p.stock = [{ length: 9, qty: null }]; build(add, (x, y, top) => add([x, y, -0.45], [x, y, top], 0)); return p; };
const ROOFS = {
  'un pan vers l’avant': roof((add, post) => { for (const x of [2, 4, 6]) for (const [y, z] of [[2, 2.2], [4, 2.6], [6, 3]]) post(x, y, z + 0.3); for (const [y, z] of [[2, 2.2], [4, 2.6], [6, 3]]) add([2, y, z], [6, y, z]); for (const x of [2, 3, 4, 5, 6]) add([x, 2, 2.2], [x, 6, 3]); }),
  'un pan vers la droite': roof((add, post) => { for (const x of [2, 4, 6]) { for (const y of [2, 4]) post(x, y, 2.1 + 0.2 * x); add([x, 2, 1.8 + 0.2 * x], [x, 4, 1.8 + 0.2 * x]); } for (const y of [2, 3, 4]) add([2, y, 2.2], [6, y, 3]); }),
  'deux pans': roof((add, post) => { for (const x of [2, 6]) for (const [y, z] of [[2, 2.2], [4, 3.2], [6, 2.2]]) post(x, y, z + 0.3); for (const [y, z] of [[2, 2.2], [4, 3.2], [6, 2.2]]) add([2, y, z], [6, y, z]); for (const x of [2, 4, 6]) { add([x, 2, 2.2], [x, 4, 3.2]); add([x, 6, 2.2], [x, 4, 3.2]); } }),
  'lattes sur chevrons': roof((add, post) => { for (const x of [2, 6]) { post(x, 2, 2.5); post(x, 6, 3.3); add([x, 2, 2.2], [x, 6, 3]); } for (const y of [2, 3, 4, 5, 6]) add([2, y, 1.8 + 0.2 * y], [6, y, 1.8 + 0.2 * y]); }),
  'poteaux trop courts': roof((add, post) => { for (const x of [2, 6]) { post(x, 2, 2.5); post(x, 6, 2.5); } for (const [y, z] of [[2, 2.2], [6, 3]]) add([2, y, z], [6, y, z]); for (const x of [2, 4, 6]) add([x, 2, 2.2], [x, 6, 3]); }),
  'en diagonale': roof((add, post) => { post(2, 2, 2.5); post(6, 6, 3.3); add([2, 2, 2.2], [6, 6, 3]); })
};
test('pentes : les toits tiennent, sans perche qui en traverse une autre, et sans dériver', () => {
  for (const [name, p] of Object.entries(ROOFS)) {
    const m = buildModel(p); assert.deepEqual(crossed(m), [], name); assert.ok(m.coherent, `${name} : ${m.warnings.join(' ')}`);
    const before = JSON.stringify(p.poles.filter(x => x.a[0] !== x.b[0] || x.a[1] !== x.b[1])); for (const q of m.poles.filter(x => x.direction !== 'vertical')) setPoleEnds(p, q.key, q.a, q.b, q.nudge);
    assert.equal(JSON.stringify(p.poles.filter(x => x.a[0] !== x.b[0] || x.a[1] !== x.b[1]).map(x => ({ ...x, a: x.a.map(v => +v.toFixed(2)), b: x.b.map(v => +v.toFixed(2)) }))), before, name);
  }
});
test('pentes : une perche de carré mise en pente ne traverse pas les autres, et ses poteaux montent', () => {
  const p = fromTemplate('base'); p.stock = [{ length: 9, qty: null }];
  for (const q of buildModel(p).poles.filter(x => x.direction === 'y')) { const e = drawn(q); setPoleEnds(p, q.key, e.a, [e.b[0], e.b[1], e.a[2] + 0.5]); }
  const m = buildModel(p), tops = m.poles.filter(x => x.direction === 'vertical').map(x => x.b[2]); assert.deepEqual(crossed(m), []); assert.equal(m.poles.length, buildModel(fromTemplate('base')).poles.length); assert.ok(Math.max(...tops) > 2.7); assert.equal(Math.min(...tops), 2.5);
});
test('pentes : deux perches en pente se croisent l’une sur l’autre, et une bâche plate prend la pente des chevrons', () => {
  const p = roof((add, post) => { for (const x of [2, 6]) { post(x, 2, 2.5); post(x, 6, 3.3); } for (const [y, z] of [[2, 2.2], [6, 3]]) add([2, y, z], [6, y, z]); add([2.5, 2, 2.2], [5.5, 6, 3]); add([5.5, 2, 2.2], [2.5, 6, 3]); });
  assert.deepEqual(crossed(buildModel(p)), []);
  const m = buildModel(ROOFS['un pan vers l’avant']), t = pitchOf(m.poles, { x0: 2, x1: 6, y0: 2, y1: 6 }, 0.1); assert.equal(t.axis, 'x'); assert.ok(t.z > 2.3 && t.z < 2.45 && t.z2 > 3.1 && t.z2 < 3.25);
  assert.equal(pitchOf(buildModel(ROOFS['un pan vers la droite']).poles, { x0: 2, x1: 6, y0: 2, y1: 4 }, 0.1).axis, 'y'); assert.equal(pitchOf(buildModel(ROOFS['deux pans']).poles, { x0: 2, x1: 6, y0: 2, y1: 6 }, 0.1), null);
});

const net = (p, type, at, work, below, o = {}) => { p.objects.push({ id: nextId(p), ...netAt(p, type, at, work, below, { cols: 2, rows: 2, dir: 0, slope: 15, ...o }, PILOTIS) }); return p.objects.at(-1); };
test('toit en pente : sous une terrasse de 4 × 4 m, il utilise ses poteaux et l’eau coule du bon côté', () => {
  for (const dir of [0, 1, 2, 3]) {
    const p = freshProject(); for (const i of [1, 2]) for (const j of [1, 2]) addTerrace(p, i, j, 2.2); const o = net(p, 'pitch', [4.3, 3.8], 2.2, 0, { dir });
    const m = buildModel(p), tarp = m.surfaces.find(f => f.object === 'pitch'), roof = m.poles.filter(x => x.object === 'pitch'); assert.deepEqual([o.x, o.y, o.w, o.l], [4, 4, 4, 4]);
    assert.deepEqual(crossed(m), [], `sens ${dir}`); assert.ok(m.coherent); assert.equal(m.totals.V, 9); assert.equal(roof.length, 3 + 5); assert.ok(Math.max(tarp.z, tarp.z2) < 1.99);
    assert.equal(tarp.axis, dir % 2 ? 'y' : 'x'); assert.equal(tarp.z > tarp.z2, dir < 2);
  }
});
test('toit en pente : nombre de cases au choix, avec ses propres poteaux là où il n’y en a pas', () => {
  const p = freshProject(), o = net(p, 'pitch', [6, 6], 2.5, 0, { cols: 4, rows: 3 }), m = buildModel(p); assert.equal(m.totals.V, 20); assert.deepEqual(crossed(m), []); assert.ok(m.coherent); assert.ok(m.poles.every(x => x.length <= p.stock[0].length));
  const back = o.y - o.l / 2, rate = o.fall / o.l; resizeNet(o, 'l', 2, 2); assert.equal(o.l, 4); assert.ok(Math.abs(o.y - o.l / 2 - back) < 1e-6); assert.ok(Math.abs(o.fall / o.l - rate) < 0.01); assert.ok(buildModel(p).coherent);
  o.dir = 1; Object.assign(o, onGrid(o, 2)); assert.equal((o.x - o.l / 2) % 2, 0); const kept = normalizeProject(JSON.parse(JSON.stringify(p))).objects[0]; assert.deepEqual([kept.w, kept.l, kept.fall], [o.w, o.l, o.fall]);
});
test('coin coussins : un tissage à mi-étage, accroché aux poteaux, même dessinés à la main', () => {
  const p = fromTemplate('base'); net(p, 'nook', [3, 3], 2.2, 0, { cols: 1, rows: 1 }); net(p, 'nook', [5, 3], 2.2, 0, { cols: 1, rows: 1 }); const m = buildModel(p);
  assert.equal(m.totals.V, 9); assert.deepEqual(crossed(m), []); assert.ok(m.coherent); assert.equal(m.beds, 0); const w = m.surfaces.filter(f => f.object === 'nook'); assert.deepEqual([w.length, w[0].z, w[0].area], [2, 0.75, 4]);
  const h = byHand(); net(h, 'nook', [3, 5], 4.4, 2.2, { cols: 1, rows: 1 }); const n = buildModel(h); assert.equal(n.totals.V, 9); assert.ok(n.coherent); assert.equal(n.surfaces.find(f => f.object === 'nook').z, 2.95);
});
test('garde-corps : aux coins d’une terrasse, les mains courantes ne se traversent pas', () => { const p = freshProject(); addTerrace(p, 1, 1, 2.2); assert.deepEqual(crossed(buildModel(p)), []); });

const plain = (type, x, y, dir = 0, z = 0, more = {}) => { const d = PILOTIS.prefabs[type]; return { type, x, y, dir, z, h: d.h || 2.2, w: d.w, l: d.l, ...more }; }, sits = m => { assert.deepEqual(crossingPairs(m.poles, 0.1).map(([p, q]) => `${p.label}×${q.label}`), []); assert.ok(m.coherent, m.warnings.join(' ')); };
const site = (...objects) => { const p = fromTemplate('base'); p.stock = [{ length: 8, qty: null }]; for (const o of objects) { if (o.net) net(p, ...o.net); else p.objects.push({ id: nextId(p), ...o }); } return p; };
test('coin coussins : un cadre de quatre perches et un seul tissage, à 75 cm', () => { const m = buildModel(site({ net: ['nook', [3, 3], 2.2, 0, { cols: 1, rows: 1 }] })), own = m.poles.filter(p => p.object); sits(m); assert.equal(own.length, 4); assert.ok(own.every(p => p.length === 2.2)); });
test('table dans un carré : deux traverses et deux bancs entre les poteaux, aucun pied ; ailleurs, avec des pieds', () => {
  for (const dir of [0, 1]) { const m = buildModel(site(plain('table', 5, 5, dir))), own = m.poles.filter(p => p.object); sits(m); assert.equal(own.length, 4); assert.ok(own.every(p => p.length === 2.2 && p.direction !== 'vertical')); assert.equal(m.surfaces.find(f => f.object === 'table').z, 0.8); }
  const bench = buildModel(site(plain('bench', 3, 2))).poles.filter(p => p.object); assert.equal(bench.length, 1);
  assert.ok(buildModel(site(plain('table', 4, 12))).poles.filter(p => p.object).length > 10); const crossedCell = buildModel(site(plain('brace', 3, 2, 2), plain('table', 3, 3))); sits(crossedCell); assert.ok(crossedCell.poles.some(p => p.object === 'table' && p.direction === 'vertical'));
});
test('toit collé au pilotis : il s’appuie sur la poutre du bord, de chaque côté', () => {
  for (const [at, dir] of [[[3, 7], 0], [[5, 1], 2], [[7, 3], 1], [[1, 5], 3]]) { const m = buildModel(site({ net: ['pitch', at, 2.2, 0, { cols: 1, rows: 1, dir }] })), own = m.poles.filter(p => p.object); sits(m); assert.equal(own.length, 2 + 1 + 3, `sens ${dir}`); assert.equal(m.totals.V, 11); }
});
test('exemple du 24 décembre : deux toits, une table et un coin coussins, sans chevauchement et avec moins de bois', () => {
  const p = site({ net: ['pitch', [5, 7], 2.2, 0, { cols: 1, rows: 1, dir: 0 }] }, { net: ['pitch', [5, 1], 2.2, 0, { cols: 1, rows: 1, dir: 2 }] }, plain('table', 5, 5), { net: ['nook', [5, 1], 2.2, 0, { cols: 1, rows: 1 }] }); p.surfaces.push({ id: 50, ...tentAt(PILOTIS.tents[0], 4, 4, 2.2) });
  const m = buildModel(p); sits(m); assert.equal(m.totals.V, 13); assert.ok(m.wood < 123, String(m.wood)); // 143 m et 23 poteaux avant
});
test('objets voisins : aucune paire plausible ne se traverse, et ce qui ne rentre pas est refusé', () => {
  const spots = [...[[3, 3], [5, 3], [5, 5], [5, 1]].map(at => ({ net: ['nook', at, 2.2, 0, { cols: 1, rows: 1 }] })), ...[[[3, 7], 0], [[5, 7], 0], [[5, 1], 2], [[7, 3], 1], [[1, 3], 3]].map(([at, dir]) => ({ net: ['pitch', at, 2.2, 0, { cols: 1, rows: 1, dir }] })), { net: ['pitch', [4, 4], 2.2, 0, {}] }, plain('table', 3, 3), plain('table', 5, 3, 1), plain('bench', 3, 2), plain('rail', 3, 2, 2, 2.2), plain('rail', 2, 3, 3, 2.2), plain('dish', 5, 2, 2), plain('shelf', 3.6, 3), plain('gate', 4, 8)];
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) sits(buildModel(site(spots[i], spots[j])));
  const p = site({ net: ['pitch', [4, 4], 2.2, 0, {}] }); assert.match(clashOf(p, netAt(p, 'pitch', [3, 3], 2.2, 0, { cols: 1, rows: 1, dir: 1, slope: 15 }, PILOTIS)), /Pas la place/); assert.equal(clashOf(p, plain('table', 5, 5)), null);
  assert.match(clashOf(site(plain('table', 3, 3)), plain('table', 3, 3)), /déjà une table/); assert.equal(clashOf(site(plain('rail', 3, 2, 2, 2.2)), plain('rail', 5, 2, 2, 2.2)), null);
});

test('réglages par défaut : perches de 8 m, vaisselier de 60 cm sur toute la largeur du carré', () => {
  assert.deepEqual(freshProject().stock, [{ length: 8, qty: null }]); assert.deepEqual([PILOTIS.prefabs.dish.w, PILOTIS.prefabs.dish.l], [PILOTIS.defaults.module, 0.6]);
  const m = buildModel(site(plain('dish', 3, 2, 2))), weave = m.surfaces.find(f => f.object === 'dish'); assert.ok(m.coherent, m.warnings.join()); assert.deepEqual(crossed(m), []); assert.ok(weave);
});
test('table et banc contre le pilotis : ils se servent des poteaux déjà là et ne plantent que les pieds manquants', () => {
  const own = o => { const m = buildModel(site(o)); sits(m); return m.poles.filter(p => p.object); };
  const legs = list => list.filter(p => p.direction === 'vertical').length, free = own(plain('table', 4, 12)).length;
  for (const dir of [0, 1]) { for (const at of [[3, 7], [7, 3], [1, 3], [3, 1]]) { const list = own(plain('table', ...at, dir)); assert.equal(legs(list), 2, at.join()); assert.ok(list.length < free); } assert.equal(legs(own(plain('table', 7, 7, dir))), 3, 'un seul poteau, au coin'); }
  sits(buildModel(site(plain('table', 5, 7, 0), plain('dish', 3, 6, 0)))); sits(buildModel(site(plain('table', 5, 1, 1), plain('bench', 7, 2, 0))));
  assert.equal(legs(own(plain('bench', 7, 2, 0))), 1); assert.equal(legs(own(plain('bench', 2, 7, 1))), 1);
});
test('deux toits en pente côte à côte n’en font qu’un ; sens, hauteur ou alignement différents : ils restent séparés', () => {
  const two = (a, b, dir = 0, z = 2.2, dir2 = dir) => { const p = fromTemplate('base'); net(p, 'pitch', a, 2.2, 0, { cols: 1, rows: 1, dir }); const last = net(p, 'pitch', b, z, 0, { cols: 1, rows: 1, dir: dir2 }); return { p, last }; };
  for (const [a, b, dir] of [[[3, 7], [5, 7], 0], [[7, 5], [7, 3], 1]]) {
    const { p, last } = two(a, b, dir), before = p.objects.map(o => ({ ...o })); mergeRoofs(p); const m = buildModel(p); assert.equal(m.surfaces.filter(f => f.object === 'pitch').length, 1); assert.ok(m.coherent, m.warnings.join()); assert.deepEqual(crossed(m), []);
    assert.equal(p.objects.length, 1); const o = p.objects[0]; assert.equal(o.id, last.id); assert.equal(o.w, before[0].w + before[1].w); assert.equal(dir % 2 ? o.y : o.x, 4);
    const apart = fromTemplate('base'); apart.objects.push(...before); assert.equal(buildModel(normalizeProject(JSON.parse(JSON.stringify(apart)))).surfaces.filter(f => f.object === 'pitch').length, 1, 'un ancien projet est repris');
  }
  for (const { p } of [two([3, 7], [7, 3], 0, 2.2, 1), two([1, 7], [5, 7])]) { mergeRoofs(p); assert.equal(p.objects.length, 2); }
  const three = fromTemplate('base'); for (const x of [1, 5, 3]) net(three, 'pitch', [x, 7], 2.2, 0, { cols: 1, rows: 1, dir: 0 }); mergeRoofs(three); assert.equal(three.objects.length, 1); assert.equal(three.objects[0].w, 6);
});
test('page des scouts : aucun réglage du staff, pas de retour vers le site', () => {
  const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), sw = read('public/sw.js');
  for (const page of [PILOTIS.scoutPage, PILOTIS.offlinePage]) assert.ok(sw.includes(`'/${page}'`), page);
  assert.equal(JSON.parse(read('public/pilotis-scouts.webmanifest')).start_url, `/${PILOTIS.scoutPage}`);
  assert.match(read('src/tools/pilotis.js'), /import \{ STAFF_NAME \} from '\.\.\/config\/staff\.config\.js'/); assert.ok(!/supabase/i.test(read('src/tools/pilotis.js') + read('src/offline/pilotis.js')));
});

test('chevrons et séparations répartis : même quand un coin coussins occupe une place dessous', () => {
  for (const [at, dir] of [[[4, 1], 2], [[4, 7], 0], [[7, 4], 1], [[1, 4], 3]]) for (const nook of [null, [5, 1], [3, 7]]) {
    const p = fromTemplate('base'); net(p, 'pitch', at, 2.2, 0, { cols: 2, rows: 1, dir }); if (nook) net(p, 'nook', nook, 2.2, 0, { cols: 1, rows: 1 });
    const m = buildModel(p), k = dir % 2, x = m.poles.filter(q => q.object === 'pitch' && q.direction === 'oblique').map(q => q.a[k]).sort((a, b) => a - b), gaps = x.slice(1).map((v, i) => v - x[i]);
    sits(m); assert.equal(x.length, 5); assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.35, `${dir} ${nook} ${gaps.map(g => g.toFixed(2))}`);
  }
});
test('vaisseliers en coin, dans le prolongement ou autour du pilotis : rien ne se traverse et les tissages ne se superposent pas', () => {
  const D = (...at) => plain('dish', ...at), sets = [[D(3, 2, 0), D(2, 3, 1)], [D(3, 2, 2), D(2, 3, 3)], [D(3, 2, 2), D(2, 3, 1)], [D(2, 3, 3), D(2, 5, 3)], [D(3, 2, 0), D(2, 3, 1), D(4, 3, 3), D(3, 4, 2)], [D(3, 2, 2), D(5, 2, 2), D(2, 3, 3), D(2, 5, 3), D(6, 3, 1), D(6, 5, 1), D(3, 6, 0), D(5, 6, 0)]];
  for (const set of sets) {
    const p = site(); for (const o of set) { assert.equal(clashOf(p, o), null, `${set.length} ${o.x},${o.y}`); p.objects.push({ id: nextId(p), ...o }); }
    const m = buildModel(p), w = m.surfaces.filter(f => f.object === 'dish'); sits(m); assert.equal(w.length, set.length);
    w.forEach((a, i) => w.slice(i + 1).forEach(b => assert.ok(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) < 0.01 || Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) < 0.01)));
  }
  const solo = buildModel(site(D(3, 2, 0))).poles.filter(q => q.object).length, pair = buildModel(site(...sets[0])).poles.filter(q => q.object).length; assert.ok(pair < 2 * solo, 'le coin économise des perches');
});
test('bâche verticale sous un toit en pente : elle suit la pente et ne traverse pas le toit', () => {
  const p = fromTemplate('base'); net(p, 'pitch', [4, 7], 2.2, 0, { cols: 2, rows: 1, dir: 0 }); const wall = (x0, y0, x1, y1, z = 0, z2 = 2.2) => p.surfaces.push({ id: nextId(p), type: 'wall', x0, y0, x1, y1, z, z2, axis: 'x', color: '#000' });
  wall(2, 6, 2, 8); wall(2, 8, 6, 8); wall(2, 2, 2, 8); wall(2, 2, 6, 2); wall(2, 6, 2, 8, 2.3, 4);
  const m = buildModel(p), roofed = m.surfaces.find(f => f.object === 'pitch'), w = m.surfaces.filter(f => f.type === 'wall'), height = y => roofed.z + (roofed.z2 - roofed.z) * (y - roofed.y0) / (roofed.y1 - roofed.y0);
  for (const q of surfaceQuads(w[0])) for (const [, y, z] of q.slice(2)) assert.ok(Math.abs(z - height(y)) < 0.01); assert.ok(w[0].area < 2 * 2.2 + 0.1 && w[0].area > 3.6);
  assert.ok(surfaceQuads(w[1]).every(q => Math.abs(q[2][2] - height(8)) < 0.01)); assert.equal(surfaceQuads(w[2]).length, 2, 'droite sous le plancher, coupée sous le toit'); assert.equal(w[3].parts, undefined); assert.equal(w[4].parts, undefined, 'au-dessus du toit');
  for (const side of ['front', 'side']) assert.ok(!/NaN|undefined/.test(elevation(m, p, side)));
});
test('page des scouts : pas d’onglet Réglages', () => { assert.match(readFileSync(new URL('../src/tools/pilotis.js', import.meta.url), 'utf8'), /scouts && id === 'settings'/); assert.match(readFileSync(new URL('../src/offline/pilotis.js', import.meta.url), 'utf8'), /renderPilotis\(\{ offline: true, scouts \}\)/); });

test('personnages : à la bonne taille, debout sur le plancher visé, sans perche en plus, gardés dans le fichier', () => {
  assert.deepEqual(PILOTIS.people.map(k => [k.name, k.h, sizeText(k.h)]), [['Chef', 1.8, '1 m 80'], ['Scout', 1.65, '1 m 65']]);
  const p = fromTemplate('base'), bare = buildModel(p), at = (...a) => personAt(p, bare, ...a); assert.equal(at('chef', 3, 3, 2.2).z, 2.2); assert.equal(at('chef', 3, 3, 0).z, 0); assert.equal(at('chef', 9, 9, 2.2).z, 0);
  p.people.push({ id: nextId(p), ...at('chef', 3.1, 3.5, 0) }, { id: nextId(p) + 1, ...at('scout', 5, 5, 2.2) }); const m = buildModel(p); assert.equal(m.poles.length, bare.poles.length); assert.equal(m.people.length, 2);
  const room = headroom(m, m.people[0]); assert.ok(room > 0.1 && room < 0.4, String(room)); assert.equal(headroom(m, m.people[1]), null); assert.ok(headroom(m, { ...m.people[0], h: 2.2 }) < 0);
  assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))).people, p.people); assert.deepEqual(normalizeProject({}).people, []); assert.ok(!levelPlans(m, p).some(l => l.title === 'Plan du camp'), 'un personnage ne fait pas un camp');
  for (const side of ['front', 'side']) assert.ok(!/NaN|undefined/.test(elevation(m, p, side)));
});
test('limites des scouts : un étage, deux avancées ; un plan trop grand peut encore être réduit', () => {
  const L = PILOTIS.scoutLimits, with2 = (...cells) => { const p = fromTemplate('base'); for (const [i, j, z = 2.2] of cells) p.squares.push({ i, j, z }); return p; }, base = with2();
  assert.deepEqual(sizeOf(base, L), { floors: 1, extras: 0 }); const two = with2([2, 3]); net(two, 'pitch', [5, 1], 2.2, 0, { cols: 1, rows: 1, dir: 2 }); net(two, 'nook', [5, 1], 2.2, 0, { cols: 1, rows: 1, dir: 0 });
  assert.deepEqual(sizeOf(two, L), { floors: 1, extras: 2 }, 'toit et coin coussins dans la même case'); assert.equal(refusal(base, two, L), null);
  const three = JSON.parse(JSON.stringify(two)); three.squares.push({ i: 3, j: 1, z: 2.2 }); assert.match(refusal(two, three, L), /2 avancées/); assert.equal(refusal(three, two, L), null); assert.equal(refusal(three, three, L), null);
  assert.match(refusal(base, with2([1, 1, 4.4]), L), /1 seul étage/); const wide = fromTemplate('base'); net(wide, 'pitch', [4, 7], 2.2, 0, { cols: 2, rows: 1, dir: 0 }); assert.equal(sizeOf(wide, L).extras, 2);
});
test('tutoriel : chaque exemple tient, respecte les limites et valide son étape', () => {
  for (const scouts of [true, false]) {
    const lessons = lessonsFor(PILOTIS.scoutLimits, scouts), list = lessonExamples(lessons);
    lessons.forEach((l, i) => { const p = list[i]; if (!p) return; const m = buildModel(p), now = sizeOf(p, PILOTIS.scoutLimits); assert.ok(m.coherent, `${l.id} : ${m.warnings.join()}`); assert.deepEqual(crossed(m), [], l.id); assert.ok(now.floors <= 1 && now.extras <= 2, l.id); assert.ok(l.done(p, m), l.id); assert.ok(!/NaN|undefined/.test(sketch(p)), l.id); });
  }
});

test('toit en pente sous une terrasse dessinée à la main, à quelques centimètres de l’étage choisi', () => {
  const p = freshProject(), pole = (a, b) => p.poles.push({ id: nextId(p), a, b });
  for (const x of [8, 10, 12]) for (const y of [4, 6, 8]) pole([x, y, -0.45], [x, y, 3.3]);
  for (const y of [4, 6, 8]) pole([7.9, y, 2.1], [12.1, y, 2.1]); for (const x of [8, 12]) pole([x, 3.9, 2.2], [x, 8.1, 2.2]);
  p.surfaces.push({ id: nextId(p), type: 'floor', x0: 8, x1: 12, y0: 4, y1: 8, z: 2.25, z2: 2.25, axis: 'x', color: '#c9935e' }); p.stock = [{ length: 8, qty: null }];
  const m = buildModel(p), low = Math.min(...m.poles.filter(q => q.direction !== 'vertical').map(q => Math.min(q.a[2], q.b[2]))) - 0.05;
  for (const [at, cols, rows] of [[[10, 6], 2, 2], [[9, 5], 1, 1], [[10, 5], 2, 1]]) for (const dir of [0, 1, 2, 3]) for (const slope of [5, 15]) for (const work of [2.2, 2.25, 2.3]) {
    const o = netAt(p, 'pitch', at, work, 0, { cols, rows, dir, slope }, PILOTIS, m.poles), tag = `${cols}x${rows} ${dir} ${slope} ${work}`; assert.ok(o.z + o.h < low, tag); assert.equal(clashOf(p, o), null, tag);
    const after = buildModel({ ...p, objects: [{ id: 900, ...o }] }); assert.deepEqual(crossed(after), [], tag); assert.ok(after.coherent, `${tag} ${after.warnings.join()}`);
  }
});
