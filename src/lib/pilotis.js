// Modèle du simulateur de pilotis (sans interface) : projet → perches nommées, bâches, avertissements.
// Repère en mètres : x = gauche → droite, y = arrière → avant, z = hauteur (0 = sol).
// Les perches des carrés sont calculées ; les retouches faites à la main sont gardées dans `overrides`.
import { PILOTIS } from '../config/pilotis.config.js';

const round = (n, d = 3) => { const f = 10 ** d, r = Math.round(n * f) / f; return r === 0 ? 0 : r; };
const vec = v => v.map(n => round(n));
export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const metres = (n, d = 2) => `${Number(n).toFixed(d).replace('.', ',')} m`;
const SURFACES = ['roof', 'slope', 'wall', 'floor', 'weave'];
const OBJECTS = ['ladder', 'table', 'fire'];
export const OBJECT_NAMES = { ladder: 'Échelle', table: 'Table et bancs', fire: 'Table à feu' };
export const SURFACE_NAMES = { roof: 'Bâche à deux pans', slope: 'Bâche plate ou en pente', wall: 'Bâche verticale', floor: 'Plancher', weave: 'Tissage (lit)' };

export function freshProject(cfg = PILOTIS) {
  return { name: '', season: '', cols: cfg.grid.cols, rows: cfg.grid.rows, settings: { ...cfg.defaults }, squares: [], poles: [], objects: [], surfaces: [], overrides: {}, stock: cfg.defaultStock.map(s => ({ ...s })), kerf: cfg.kerf, notes: '' };
}

export function fromTemplate(id, cfg = PILOTIS) {
  const t = cfg.templates.find(x => x.id === id), p = freshProject(cfg);
  if (!t) return p;
  return { ...p, name: t.name.replace(/\s*\(.*\)$/, ''), cols: t.cols, rows: t.rows, squares: t.squares.map(([i, j]) => ({ i, j, z: p.settings.height })) };
}

// ── Fichier de projet ───────────────────────────────────────────────────────
export const serializeProject = (project, cfg = PILOTIS, now = new Date()) => JSON.stringify({ format: cfg.fileFormat, version: 1, savedAt: now.toISOString(), project }, null, 2);

export function parseProject(text, cfg = PILOTIS) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('Ce fichier n’est pas un projet de pilotis.'); }
  if (raw?.format !== cfg.fileFormat || !raw.project) throw new Error('Ce fichier n’est pas un projet de pilotis.');
  if (raw.version > 1) throw new Error('Ce projet vient d’une version plus récente du site.');
  return normalizeProject(raw.project, cfg);
}

// Un fichier peut avoir été modifié à la main : tout est borné et nettoyé avant usage.
export function normalizeProject(raw, cfg = PILOTIS) {
  const base = freshProject(cfg), src = raw && typeof raw === 'object' ? raw : {};
  const num = (v, min, max, fallback) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? round(Math.min(max, Math.max(min, Number(v)))) : fallback);
  const list = (v, max = 1000) => (Array.isArray(v) ? v.slice(0, max).filter(x => x && typeof x === 'object') : []);
  const text = (v, max) => String(v ?? '').slice(0, max);
  const point = v => (Array.isArray(v) && v.length === 3 && v.every(n => Number.isFinite(n) && Math.abs(n) <= 200) ? vec(v) : null);
  const s = src.settings || {}, d = cfg.defaults;
  const settings = {
    module: num(s.module, 0.5, 6, d.module), height: num(s.height, 0.3, 8, d.height), burial: num(s.burial, 0, 2, d.burial), above: num(s.above, 0, 4, d.above),
    overhang: s.span ? num(s.overhang, 0, 1, d.overhang) : d.overhang, spacing: num(s.spacing, 0.2, 6, d.spacing), infill: typeof s.infill === 'boolean' ? s.infill : d.infill,
    tension: typeof s.tension === 'boolean' ? s.tension : d.tension, span: s.span === 'long' ? 'long' : 'square', tensionReach: num(s.tensionReach, 0.2, 3, d.tensionReach), diameter: num(s.diameter, 0.03, 0.4, d.diameter)
  };
  const cols = Math.round(num(src.cols, 1, 30, base.cols)), rows = Math.round(num(src.rows, 1, 30, base.rows));
  const seen = new Set();
  const squares = list(src.squares).map(q => ({ i: Math.round(num(q.i, 0, 29, 0)), j: Math.round(num(q.j, 0, 29, 0)), z: num(q.z, 0.3, 8, settings.height) }))
    .filter(q => { const k = squareKey(q); if (seen.has(k) || q.i >= cols || q.j >= rows) return false; seen.add(k); return true; });
  // Les retouches suivent le numéro des éléments : on garde donc le numéro d'origine quand il est valable.
  const used = new Set();
  const keepId = id => { let v = Number.isInteger(id) && id > 0 && id < 1e6 && !used.has(id) ? id : 1; while (used.has(v)) v++; used.add(v); return v; };
  const poles = list(src.poles).map(p => ({ id: p.id, a: point(p.a), b: point(p.b) })).filter(p => p.a && p.b && distance(p.a, p.b) >= 0.05).map(p => ({ ...p, id: keepId(p.id) }));
  const objects = list(src.objects, 200).filter(o => OBJECTS.includes(o.type)).map(o => ({ id: keepId(o.id), type: o.type, x: num(o.x, -100, 100, 0), y: num(o.y, -100, 100, 0), dir: ((Math.round(Number(o.dir)) || 0) % 4 + 4) % 4, h: num(o.h, 0.2, 8, settings.height) }));
  const surfaces = list(src.surfaces, 200).filter(f => SURFACES.includes(f.type)).map(f => ({
    id: keepId(f.id), type: f.type, x0: num(f.x0, -100, 100, 0), y0: num(f.y0, -100, 100, 0), x1: num(f.x1, -100, 100, 0), y1: num(f.y1, -100, 100, 0),
    z: num(f.z, 0, 12, settings.height), z2: num(f.z2, 0, 15, num(f.z, 0, 12, settings.height)), axis: f.axis === 'y' ? 'y' : 'x',
    color: /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : cfg.colors[f.type]
  }));
  const overrides = {};
  for (const [key, o] of Object.entries(src.overrides && typeof src.overrides === 'object' ? src.overrides : {}).slice(0, 3000)) {
    if (!/^[go]:[\w:.,-]{1,80}$/.test(key) || !o) continue;
    if (o.off === true) overrides[key] = { off: true };
    else { const da = point(o.da), db = point(o.db); if (da && db) overrides[key] = { da, db }; }
  }
  const stock = list(src.stock, 20).map(x => ({ length: num(x.length, 0.5, 20, 5), qty: x.qty === null || x.qty === undefined || x.qty === '' ? null : Math.round(num(x.qty, 0, 5000, 0)) }));
  return { name: text(src.name, 80), season: text(src.season, 20), cols, rows, settings, squares, poles, objects, surfaces, overrides, stock: stock.length ? stock : base.stock, kerf: num(src.kerf, 0, 0.05, cfg.kerf), notes: text(src.notes, 2000) };
}

export const squareKey = q => `${q.i},${q.j},${round(q.z, 2)}`;
export const nextId = project => 1 + Math.max(0, ...[...project.poles, ...project.objects, ...project.surfaces].map(x => x.id));

export function toggleSquare(project, i, j, z) {
  if (i < 0 || j < 0 || i >= project.cols || j >= project.rows) return false;
  const key = squareKey({ i, j, z }), at = project.squares.findIndex(q => squareKey(q) === key);
  if (at >= 0) project.squares.splice(at, 1); else project.squares.push({ i, j, z: round(z, 2) });
  pruneOverrides(project);
  return true;
}

// Retire les retouches de perches qui n'existent plus, pour qu'elles ne réapparaissent pas plus tard.
export function pruneOverrides(project) {
  const keys = new Set([...generatePoles(project), ...objectPoles(project)].map(p => p.key));
  for (const key of Object.keys(project.overrides)) if (!keys.has(key)) delete project.overrides[key];
}

// Plus longue perche reçue : les longues horizontales sont coupées sur un poteau pour ne pas la dépasser.
export const longestStock = project => Math.max(0, ...project.stock.filter(s => s.qty !== 0).map(s => s.length)) || Infinity;

// Découpe une ligne de poteaux en tronçons d'au plus `max` mètres et `cells` carrés, joints sur les poteaux.
export function splitRun(nodes, before, after, overhang, max, cells = Infinity) {
  const out = [], last = nodes.length - 1;
  for (let s = 0; s < last;) {
    const start = nodes[s] - (s === 0 ? before : overhang);
    let e = Math.min(last, s + cells);
    while (e > s + 1 && nodes[e] + (e === last ? after : overhang) - start > max + 1e-6) e--;
    out.push({ from: start, to: nodes[e] + (e === last ? after : overhang) });
    s = e;
  }
  return out;
}

const runsOf = sorted => sorted.reduce((runs, n) => { const run = runs[runs.length - 1]; if (run && run[run.length - 1] === n - 1) run.push(n); else runs.push([n]); return runs; }, []);

export function generatePoles(project) {
  const { settings: s, squares } = project, m = s.module, d = s.diameter, max = longestStock(project), out = [];
  const posts = new Map();
  for (const q of squares) for (const [i, j] of [[q.i, q.j], [q.i + 1, q.j], [q.i, q.j + 1], [q.i + 1, q.j + 1]]) posts.set(`${i},${j}`, Math.max(posts.get(`${i},${j}`) || 0, q.z));
  for (const [key, z] of posts) { const [i, j] = key.split(',').map(Number); out.push({ key: `g:V:${key}`, a: [i * m, j * m, -s.burial], b: [i * m, j * m, z + s.above] }); }
  for (const z of [...new Set(squares.map(q => q.z))].sort((a, b) => a - b)) {
    const at = new Set(squares.filter(q => q.z === z).map(q => `${q.i},${q.j}`)), has = (i, j) => at.has(`${i},${j}`);
    const range = n => Array.from({ length: n + 1 }, (_, k) => k);
    const zH = z - 1.5 * d, zT = z - 0.5 * d, tag = z.toFixed(2), each = s.span === 'square', o = s.overhang;
    const nodesOf = run => [...run, run[run.length - 1] + 1].map(k => k * m);
    // Tronçons d'une file. Deux tronçons qui se suivent passent chacun d'un côté du poteau (side = ±1) pour se croiser au nœud.
    const cut = (run, before, after, joint = o) => splitRun(nodesOf(run), before, after, joint, max, each ? 1 : Infinity).map((g, k) => ({ ...g, id: each ? `s${run[0] + k}` : `${run[0]}:${k}`, side: (each ? run[0] + k : k) % 2 ? -1 : 1 }));
    // Perches longues : décalées d'un demi-diamètre pour couvrir le poteau et la perche posée à côté.
    const nudge = each ? 0 : d / 2;
    for (const j of range(project.rows)) for (const run of runsOf(range(project.cols).filter(i => has(i, j) || has(i, j - 1)))) {
      for (const g of cut(run, o, o)) { const y = j * m + g.side * d; out.push({ key: `g:H:${tag}:${j}:${g.id}`, a: [g.from + nudge, y, zH], b: [g.to + nudge, y, zH], level: z }); }
    }
    const ends = new Map(), reach = s.tension ? s.tensionReach + o : o;
    for (const i of range(project.cols)) for (const run of runsOf(range(project.rows).filter(j => has(i, j) || has(i - 1, j)))) {
      for (const g of cut(run, reach, reach)) { const x = i * m + g.side * d; out.push({ key: `g:T:${tag}:${i}:${g.id}`, a: [x, g.from + nudge, zT], b: [x, g.to + nudge, zT], level: z }); }
      if (s.tension) for (const [side, y] of [['r', run[0] * m - s.tensionReach], ['f', (run[run.length - 1] + 1) * m + s.tensionReach]]) { const k = `${side}:${round(y)}`; ends.set(k, [...(ends.get(k) || []), i]); }
    }
    // Perches des tendeurs, posées sur le bout des transversales prolongées.
    for (const [k, cols] of ends) for (const run of runsOf(cols)) {
      if (run.length < 2) continue;
      // Le tronçon décalé se rapproche du plancher, pour rester sur le bout des transversales.
      const y = Number(k.split(':')[1]), inward = k[0] === 'r' ? d : -d, over = o + d;
      for (const g of cut(run.slice(0, -1), over, over, over)) { const at = y + (g.side < 0 ? inward : 0); out.push({ key: `g:R:${tag}:${k}:${g.id}`, a: [g.from, at, z + d / 2], b: [g.to, at, z + d / 2], level: z }); }
    }
    const parts = s.infill ? Math.max(1, Math.round(m / s.spacing)) : 1;
    for (const i of range(project.cols - 1)) for (let k = 1; k < parts; k++) for (const run of runsOf(range(project.rows).filter(j => has(i, j)))) {
      for (const g of cut(run, o, o)) {
        // Sans poteau pour la tenir, la perche se centre sur les horizontales de son carré.
        const x = (i + k / parts) * m + (each ? g.side * d / 2 : g.side > 0 ? d : 0), shift = each ? (i % 2 ? -d : d) : nudge;
        out.push({ key: `g:I:${tag}:${i}:${k}:${g.id}`, a: [x, g.from + shift, zT], b: [x, g.to + shift, zT], level: z });
      }
    }
  }
  return out;
}

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // avant, droite, arrière, gauche

export function objectPoles(project, cfg = PILOTIS) {
  const out = [], r = project.settings.diameter;
  for (const o of project.objects) {
    const [fx, fy] = DIRS[o.dir], sx = -fy, sy = fx; // f = vers l'avant de l'objet, s = sur le côté
    const at = (side, front, z) => [o.x + sx * side + fx * front, o.y + sy * side + fy * front, z];
    let n = 0;
    const add = (a, b) => out.push({ key: `o:${o.id}:${n++}`, a, b, object: o.type, objectId: o.id });
    if (o.type === 'ladder') {
      const c = cfg.ladder, front = z => c.lean * (o.h - z), half = c.width / 2, top = o.h + c.above;
      for (const side of [-half, half]) add(at(side, front(0), 0), at(side, front(top), top));
      for (let z = c.step; z <= o.h + 1e-6; z += c.step) add(at(-c.rung / 2, front(z) + r, z), at(c.rung / 2, front(z) + r, z));
    } else {
      const c = o.type === 'table' ? cfg.table : cfg.fireTable, L = c.length / 2, W = c.width / 2, H = c.height;
      for (const side of [-L + 0.15, L - 0.15]) for (const front of [-W + 0.1, W - 0.1]) add(at(side, front, -(c.burial || 0)), at(side, front, H));
      for (const side of [-L + 0.15 + r, L - 0.15 - r]) add(at(side, -W, H - 1.5 * r), at(side, W, H - 1.5 * r));
      for (const front of [-W + 0.1 + r, W - 0.1 - r]) add(at(-L, front, H - 0.5 * r), at(L, front, H - 0.5 * r));
      if (o.type === 'table') for (const front of [-W - c.benchGap, W + c.benchGap]) {
        for (const side of [-L + 0.3, L - 0.3]) add(at(side, front, -c.burial), at(side, front, c.bench - r));
        add(at(-L, front, c.bench - r / 2), at(L, front, c.bench - r / 2));
      }
    }
  }
  return out;
}

export function directionOf({ a, b }) {
  const len = distance(a, b) || 1, [x, y, z] = [0, 1, 2].map(i => Math.abs(b[i] - a[i]) / len);
  const flat = 0.03;
  if (x < flat && y < flat) return 'vertical';
  if (y < flat && z < flat) return 'x';
  if (x < flat && z < flat) return 'y';
  return 'oblique';
}

export function surfaceSize(f) {
  const w = Math.abs(f.x1 - f.x0), l = Math.abs(f.y1 - f.y0);
  if (f.type === 'wall') { const width = Math.hypot(w, l), height = Math.abs(f.z2 - f.z); return { width, length: height, area: width * height }; }
  const [along, across] = f.axis === 'x' ? [w, l] : [l, w];
  const rise = f.type === 'roof' || f.type === 'slope' ? Math.abs(f.z2 - f.z) : 0;
  const length = f.type === 'roof' ? 2 * Math.hypot(across / 2, rise) : Math.hypot(across, rise);
  return { width: along, length, area: along * length };
}

// Triangles [p, p, p] d'une surface, pour la 3D.
export function surfaceQuads(f) {
  const { x0, y0, x1, y1, z, z2 } = f;
  if (f.type === 'wall') return [[[x0, y0, z], [x1, y1, z], [x1, y1, z2], [x0, y0, z2]]];
  if (f.type === 'slope') return f.axis === 'x' ? [[[x0, y0, z], [x1, y0, z], [x1, y1, z2], [x0, y1, z2]]] : [[[x0, y0, z], [x0, y1, z], [x1, y1, z2], [x1, y0, z2]]];
  if (f.type === 'roof') {
    if (f.axis === 'x') { const c = (y0 + y1) / 2; return [[[x0, y0, z], [x1, y0, z], [x1, c, z2], [x0, c, z2]], [[x0, c, z2], [x1, c, z2], [x1, y1, z], [x0, y1, z]]]; }
    const c = (x0 + x1) / 2; return [[[x0, y0, z], [x0, y1, z], [c, y1, z2], [c, y0, z2]], [[c, y0, z2], [c, y1, z2], [x1, y1, z], [x1, y0, z]]];
  }
  return [[[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]];
}

// Toutes les perches et surfaces, retouches appliquées, nommées dans un ordre fixe : hauteur, arrière → avant, gauche → droite.
export function buildModel(project, cfg = PILOTIS) {
  const built = [];
  for (const p of [...generatePoles(project), ...objectPoles(project, cfg)]) {
    const o = project.overrides[p.key];
    if (o?.off) continue;
    built.push(o ? { ...p, a: p.a.map((v, i) => v + o.da[i]), b: p.b.map((v, i) => v + o.db[i]), edited: true } : p);
  }
  for (const p of project.poles) built.push({ key: `m:${p.id}`, a: p.a, b: p.b, manual: true });
  const poles = built.map(p => {
    const a = vec(p.a), b = vec(p.b), direction = directionOf({ a, b });
    return { ...p, a, b, direction, prefix: cfg.prefixes[direction], length: Math.ceil(distance(a, b) * 100 - 0.01) / 100 };
  });
  const mid = (p, i) => (p.a[i] + p.b[i]) / 2;
  // Arrondi à 50 cm : deux perches de la même file, de part et d'autre des poteaux, restent voisines dans la numérotation.
  const near = v => Math.round(v * 2), height = v => Math.round(v * 5);
  poles.forEach((p, i) => { p.rank = i; });
  poles.sort((p, q) => p.prefix.localeCompare(q.prefix) || (p.objectId || 0) - (q.objectId || 0) || (p.object ? p.rank - q.rank : 0) || (p.direction === 'vertical' ? 0 : height(mid(p, 2)) - height(mid(q, 2))) || near(mid(p, 1)) - near(mid(q, 1)) || near(mid(p, 0)) - near(mid(q, 0)) || mid(p, 2) - mid(q, 2) || p.key.localeCompare(q.key));
  for (const p of poles) delete p.rank;
  const count = {}, total = {};
  for (const p of poles) total[p.prefix] = (total[p.prefix] || 0) + 1;
  for (const p of poles) { count[p.prefix] = (count[p.prefix] || 0) + 1; p.label = p.prefix + String(count[p.prefix]).padStart(Math.max(2, String(total[p.prefix]).length), '0'); }
  const nth = {};
  const surfaces = project.surfaces.map(f => { const prefix = cfg.surfacePrefixes[f.type]; nth[prefix] = (nth[prefix] || 0) + 1; return { ...f, label: prefix + String(nth[prefix]).padStart(2, '0'), ...surfaceSize(f) }; });
  const nodes = findNodes(poles, project.settings.diameter, cfg);
  return { poles, surfaces, nodes, lashings: nodes.reduce((n, x) => n + x.lashings, 0), totals: total, wood: poles.reduce((n, p) => n + p.length, 0), warnings: warningsFor(project, poles, nodes, cfg) };
}

// Points les plus proches de deux perches : [distance, point au milieu, position 0-1 sur p, position 0-1 sur q].
function closest(p, q) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = v => Math.min(1, Math.max(0, v));
  const u = sub(p.b, p.a), v = sub(q.b, q.a), w = sub(p.a, q.a), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), det = a * c - b * b;
  if (det < 0.03 * a * c) return null; // presque parallèles : tenues par le poteau, pas l'une par l'autre
  let s = clamp((b * e - c * d) / det); const t = clamp((b * s + e) / c); s = clamp((b * t - d) / a);
  const P = p.a.map((n, i) => n + u[i] * s), Q = q.a.map((n, i) => n + v[i] * t);
  return [distance(P, Q), P.map((n, i) => (n + Q[i]) / 2), s, t];
}

// Nœuds : endroits où des perches se croisent et sont brêlées, numérotés N01, N02… du bas vers le haut.
export function findNodes(poles, diameter, cfg = PILOTIS) {
  const contacts = [], reach = diameter * cfg.lashReach + 1e-6, low = poles.map(p => p.a.map((v, i) => Math.min(v, p.b[i]) - reach)), high = poles.map(p => p.a.map((v, i) => Math.max(v, p.b[i]) + reach));
  // Un brelage demande quelques centimètres de perche de chaque côté, sauf en haut d'un poteau.
  const holds = (p, at) => p.direction === 'vertical' || Math.min(at, 1 - at) * p.length >= 0.04;
  for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) {
    if ([0, 1, 2].some(k => low[i][k] > high[j][k] || low[j][k] > high[i][k])) continue;
    const c = closest(poles[i], poles[j]);
    if (c && c[0] <= reach && holds(poles[i], c[2]) && holds(poles[j], c[3])) contacts.push({ i, j, point: c[1], group: contacts.length });
  }
  const root = n => { while (contacts[n].group !== n) n = contacts[n].group; return n; };
  for (let a = 0; a < contacts.length; a++) for (let b = a + 1; b < contacts.length; b++) {
    const A = contacts[a], B = contacts[b];
    if (poles[A.i].object === 'ladder' || (A.i !== B.i && A.i !== B.j && A.j !== B.i && A.j !== B.j) || distance(A.point, B.point) > cfg.nodeMerge) continue;
    contacts[root(b)].group = root(a);
  }
  const groups = new Map();
  contacts.forEach((c, n) => { const k = root(n); groups.set(k, [...(groups.get(k) || []), c]); });
  const nodes = [...groups.values()].map(list => {
    const members = [...new Set(list.flatMap(c => [c.i, c.j]))].map(n => poles[n]), post = members.find(p => p.direction === 'vertical');
    const point = [0, 1, 2].map(k => list.reduce((n, c) => n + c.point[k], 0) / list.length);
    if (post) { point[0] = post.a[0]; point[1] = post.a[1]; }
    // Autour d'un poteau, chaque perche est brêlée au poteau ; ailleurs, chaque croisement compte.
    return { point: vec(point), poles: members.map(p => p.label), lashings: post ? members.filter(p => p.direction !== 'vertical').length : list.length, post: Boolean(post), object: members.find(p => p.object)?.object, level: members.find(p => p.level)?.level };
  });
  const near = v => Math.round(v * 2);
  nodes.sort((p, q) => (p.object ? 1 : 0) - (q.object ? 1 : 0) || near(p.point[2]) - near(q.point[2]) || near(p.point[1]) - near(q.point[1]) || p.point[0] - q.point[0] || p.point[1] - q.point[1] || p.point[2] - q.point[2]);
  const width = Math.max(2, String(nodes.length).length);
  nodes.forEach((n, i) => { n.label = `N${String(i + 1).padStart(width, '0')}`; n.poles.sort(); });
  return nodes;
}

function warningsFor(project, poles, nodes, cfg) {
  const out = [], max = longestStock(project), high = [...new Set(project.squares.map(q => q.z))].filter(z => z > cfg.maxHeight + 1e-6);
  if (high.length) out.push(`Plancher à ${high.map(z => metres(z)).join(' et ')} : la hauteur maximale prévue est ${metres(cfg.maxHeight)}.`);
  const long = poles.filter(p => p.length > max + 1e-6);
  if (long.length) out.push(`Plus long que ta plus grande perche (${metres(max)}) : ${long.map(p => `${p.label} (${metres(p.length)})`).join(', ')}. Raccourcis-les ou prévois une perche plus longue.`);
  const tied = new Set(nodes.flatMap(n => n.poles)), loose = poles.filter(p => p.direction !== 'vertical' && !p.object && !tied.has(p.label));
  if (loose.length) out.push(`Attachée à rien : ${loose.map(p => p.label).join(', ')}. Une perche doit croiser un poteau ou une autre perche pour être brêlée.`);
  return out;
}

// ── Retouches ───────────────────────────────────────────────────────────────
export function setPoleEnds(project, key, a, b) {
  if (distance(a, b) < 0.05) return false;
  if (key.startsWith('m:')) { const p = project.poles.find(x => `m:${x.id}` === key); if (!p) return false; p.a = vec(a); p.b = vec(b); return true; }
  const base = [...generatePoles(project), ...objectPoles(project)].find(p => p.key === key);
  if (!base) return false;
  project.overrides[key] = { da: vec(a.map((v, i) => v - base.a[i])), db: vec(b.map((v, i) => v - base.b[i])) };
  return true;
}
export function removePole(project, key) {
  if (key.startsWith('m:')) project.poles = project.poles.filter(p => `m:${p.id}` !== key); else project.overrides[key] = { off: true };
}
// Allonge (ou raccourcit) une perche dans son axe, au début et / ou à la fin.
export function stretched({ a, b }, start, end) {
  const len = distance(a, b), u = b.map((v, i) => (v - a[i]) / len);
  return { a: a.map((v, i) => v - u[i] * start), b: b.map((v, i) => v + u[i] * end) };
}
