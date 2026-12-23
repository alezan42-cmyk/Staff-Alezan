import test from 'node:test';
import assert from 'node:assert/strict';
import { PILOTIS } from '../src/config/pilotis.config.js';
import { freshProject, fromTemplate, buildModel, serializeProject, parseProject, normalizeProject, toggleSquare, setPoleEnds, removePole, splitRun, surfaceSize, directionOf, stretched } from '../src/lib/pilotis.js';
import { optimizeCuts, orderOptions } from '../src/lib/pilotis-cuts.js';
import { groundPlan, levelPlans, elevation } from '../src/lib/pilotis-plans.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} ≠ ${b}`);
const wide = p => { p.stock = [{ length: 7, qty: null }]; return p; };

const long = p => { p.settings.span = 'long'; p.settings.overhang = 0.15; return p; };

test('4 × 4 m : 9 poteaux et des perches de 2,20 m (2 m + 10 cm à chaque bout)', () => {
  const { poles, totals } = buildModel(fromTemplate('base'));
  assert.deepEqual(totals, { V: 9, H: 6, T: 10 });
  assert.ok(poles.filter(p => p.prefix !== 'V').every(p => p.length === 2.2));
  assert.ok(poles.filter(p => p.prefix === 'V').every(p => p.length === 2.95));
  assert.deepEqual(poles.filter(p => p.prefix === 'H').map(p => Math.round(p.a[1])), [2, 2, 4, 4, 6, 6], 'numérotées file par file');
});

test('perches longues : 3 longueurs et 5 largeurs de 4,30 m, comme dans le carnet', () => {
  const { poles, totals } = buildModel(long(fromTemplate('base')));
  assert.deepEqual(totals, { V: 9, H: 3, T: 5 });
  assert.ok(poles.filter(p => p.prefix !== 'V').every(p => p.length === 4.3));
});

test('nœuds : un par poteau et un par croisement, chaque perche tenue aux deux bouts', () => {
  for (const make of [p => p, long]) for (const id of ['base', 'staff']) for (const tension of [false, true]) {
    const p = make(fromTemplate(id)); p.settings.tension = tension; if (tension) p.stock = [{ length: 7, qty: null }];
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

test('nœuds : échelle et table comptées, perche en l’air signalée', () => {
  const p = freshProject(); p.objects.push({ id: 1, type: 'ladder', x: 4, y: 4, dir: 0, h: 2.2 }); assert.equal(buildModel(p).nodes.length, 22);
  p.objects = [{ id: 1, type: 'table', x: 4, y: 4, dir: 0, h: 2.2 }]; const m = buildModel(p), tied = new Set(m.nodes.flatMap(n => n.poles)); assert.ok(m.poles.every(x => tied.has(x.label)));
  p.poles.push({ id: 2, a: [0, 0, 5], b: [2, 0, 5] }); assert.match(buildModel(p).warnings[0], /Attachée à rien/);
});

test('modèle staff : 29 poteaux comme sur le plan 2016', () => assert.equal(buildModel(fromTemplate('staff')).totals.V, 29));

test('les carrés voisins partagent poteaux et perches ; le plancher est à 2,20 m', () => {
  const p = freshProject();
  toggleSquare(p, 0, 0, 2.2);
  assert.deepEqual(buildModel(p).totals, { V: 4, H: 2, T: 3 });
  toggleSquare(p, 1, 0, 2.2);
  const m = buildModel(p);
  assert.deepEqual(m.totals, { V: 6, H: 4, T: 5 });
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

test('structure de tendeurs : 3 largeurs de 6,30 m et une perche devant et derrière', () => {
  const p = long(wide(fromTemplate('base'))); p.settings.tension = true;
  const { poles, totals } = buildModel(p);
  assert.equal(poles.filter(x => x.prefix === 'T' && x.length === 6.3).length, 3);
  assert.equal(totals.H, 5);
});

test('un projet enregistré avant les perches de 2,20 m passe à la nouvelle règle', () => {
  const old = fromTemplate('base'); delete old.settings.span; old.settings.overhang = 0.15;
  assert.equal(buildModel(normalizeProject(old)).poles.find(p => p.prefix === 'H').length, 2.2);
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
  p.objects.push({ id: 1, type: 'ladder', x: 6, y: 10, dir: 0, h: 2.2 }, { id: 3, type: 'table', x: 5, y: 5, dir: 1, h: 2.2 });
  p.surfaces.push({ id: 4, type: 'roof', x0: 2, y0: 2, x1: 6, y1: 8, z: 3.2, z2: 4.6, axis: 'y', color: '#2f5d3a' });
  removePole(p, 'o:1:3'); removePole(p, 'g:V:2,2');
  assert.deepEqual(parseProject(serializeProject(p)), p);
  assert.deepEqual(buildModel(parseProject(serializeProject(p))), buildModel(p));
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
  const list = buildModel(fromTemplate('staff')).poles, stock = [{ length: 5, qty: 100 }], r = optimizeCuts(list, stock);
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
