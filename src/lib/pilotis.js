// Modèle du simulateur de pilotis (sans interface) : projet → perches nommées, bâches, avertissements.
// Repère en mètres : x = gauche → droite, y = arrière → avant, z = hauteur (0 = sol).
// Les perches des carrés sont calculées ; les retouches faites à la main sont gardées dans `overrides`.
import { PILOTIS } from '../config/pilotis.config.js';
import { checkStructure } from './pilotis-check.js';
import { bigTentGuys, bigTentQuads, campVehicles, campWarnings, isBig } from './pilotis-camp.js';
import { groundOf, normalizeTerrain } from './pilotis-terrain.js';
import { normalizeZones, zoneModel } from './pilotis-zones.js';
import { absorbPosts, crossingPairs, drawn, isUpright, joinBeams, lying, mergeUprights, raisePosts, separate, settle, shareLegs, spread } from './pilotis-joints.js';
import { compactLabels } from './pilotis-plans.js';
import { peopleOf } from './pilotis-people.js';
import { cutWall, wallQuads, wallSize } from './pilotis-walls.js';
import { NETS, leanOn, mergeRoofs, netPosts } from './pilotis-roofs.js';
import { dishCorners, localOf, postNeeds, prefabPoles, prefabSurfaces, seatIn } from './pilotis-prefabs.js';

const round = (n, d = 3) => { const f = 10 ** d, r = Math.round(n * f) / f; return r === 0 ? 0 : r; };
const vec = v => v.map(n => round(n));
export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const metres = (n, d = 2) => `${Number(n).toFixed(d).replace('.', ',')} m`;
export const OBJECT_NAMES = Object.fromEntries(Object.entries(PILOTIS.prefabs).map(([k, v]) => [k, v.name]));
export const SURFACE_NAMES = { tent: 'Tente', roof: 'Bâche à deux pans', slope: 'Bâche plate ou en pente', wall: 'Bâche verticale', floor: 'Plancher', weave: 'Lit (tissage)', pit: 'Trou' };
const SURFACES = Object.keys(SURFACE_NAMES).filter(k => k !== 'pit'), OBJECTS = Object.keys(OBJECT_NAMES);

export function freshProject(cfg = PILOTIS) {
  return { name: '', season: '', cols: cfg.grid.cols, rows: cfg.grid.rows, settings: { ...cfg.defaults }, floors: [cfg.defaults.height], squares: [], poles: [], objects: [], surfaces: [], vehicles: [], people: [], zones: [], terrain: null, overrides: {}, stock: cfg.defaultStock.map(s => ({ ...s })), kerf: cfg.kerf, notes: '' };
}

export function fromTemplate(id, cfg = PILOTIS) {
  const t = cfg.templates.find(x => x.id === id), p = freshProject(cfg);
  if (!t) return p;
  return { ...p, name: t.name.replace(/\s*\(.*\)$/, ''), cols: t.cols, rows: t.rows, squares: t.squares.map(([i, j]) => ({ i, j, z: p.settings.height })) };
}

// ── Fichier de projet ───────────────────────────────────────────────────────
// La photo du terrain voyage dans le fichier, pour le rouvrir sur un autre appareil.
export const serializeProject = (project, cfg = PILOTIS, now = new Date(), image = '') => JSON.stringify({ format: cfg.fileFormat, version: 1, savedAt: now.toISOString(), project, ...(image ? { image } : {}) }, null, 2);
export const isImageData = v => typeof v === 'string' && v.length < 4e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
export function parseImage(text) { try { const { image } = JSON.parse(text); return isImageData(image) ? image : ''; } catch { return ''; } }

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
  const point = v => (Array.isArray(v) && v.length === 3 && v.every(n => Number.isFinite(n) && Math.abs(n) <= 400) ? vec(v) : null);
  // Un projet d'avant les horizontales de 4,20 m n'a pas `splice` : il prend les nouvelles règles.
  const s = src.settings || {}, d = cfg.defaults, old = typeof s.splice !== 'boolean';
  const settings = {
    module: num(s.module, 0.5, 6, d.module), height: num(s.height, 0.3, 8, d.height), burial: num(s.burial, 0, 2, d.burial), above: num(s.above, 0, 4, d.above),
    overhang: !old ? num(s.overhang, 0, 1, d.overhang) : d.overhang, spacing: num(s.spacing, 0.2, 6, d.spacing), infill: typeof s.infill === 'boolean' ? s.infill : d.infill,
    tension: !old && typeof s.tension === 'boolean' ? s.tension : d.tension, span: ['pair', 'square', 'long'].includes(s.span) && !(old && s.span === 'square') ? s.span : d.span, splice: s.splice === true, tensionReach: num(s.tensionReach, 0.2, 3, d.tensionReach), tentPost: num(s.tentPost, 0.2, 3, d.tentPost), tentPosts: s.tentPosts === 'all' ? 'all' : d.tentPosts, diameter: num(s.diameter, 0.03, 0.4, d.diameter)
  };
  const cols = Math.round(num(src.cols, 1, cfg.maxGrid, base.cols)), rows = Math.round(num(src.rows, 1, cfg.maxGrid, base.rows));
  const seen = new Set();
  const squares = list(src.squares).map(q => ({ i: Math.round(num(q.i, 0, cfg.maxGrid - 1, 0)), j: Math.round(num(q.j, 0, cfg.maxGrid - 1, 0)), z: round(num(q.z, 0.3, cfg.topFloor, settings.height), 2), ...(q.dir === 'x' ? { dir: 'x' } : {}) }))
    .filter(q => { const k = squareKey(q); if (seen.has(k) || q.i >= cols || q.j >= rows) return false; seen.add(k); return true; });
  // Les retouches suivent le numéro des éléments : on garde donc le numéro d'origine quand il est valable.
  const used = new Set();
  const keepId = id => { let v = Number.isInteger(id) && id > 0 && id < 1e6 && !used.has(id) ? id : 1; while (used.has(v)) v++; used.add(v); return v; };
  const poles = list(src.poles).map(p => ({ id: p.id, a: point(p.a), b: point(p.b) })).filter(p => p.a && p.b && distance(p.a, p.b) >= 0.05).map(p => ({ ...p, id: keepId(p.id) }));
  const objects = list(src.objects, 200).filter(o => OBJECTS.includes(o.type)).map(o => ({ id: keepId(o.id), type: o.type, x: num(o.x, -400, 400, 0), y: num(o.y, -400, 400, 0), dir: ((Math.round(Number(o.dir)) || 0) % 4 + 4) % 4, z: num(o.z, 0, cfg.topFloor, 0),
    // Avant les préfabriqués réglables, `h` d'une table valait la hauteur du plancher : on reprend sa vraie hauteur.
    h: o.w === undefined && cfg.prefabs[o.type].h ? cfg.prefabs[o.type].h : num(o.h, 0.2, 8, cfg.prefabs[o.type].h || settings.height), w: num(o.w, 0.3, NETS.includes(o.type) ? 40 : 10, cfg.prefabs[o.type].w), l: num(o.l, 0.1, NETS.includes(o.type) ? 40 : 10, cfg.prefabs[o.type].l), ...(o.type === 'pitch' ? { fall: num(o.fall, 0, 6, 0.6) } : {}) }));
  const surfaces = list(src.surfaces, 200).filter(f => SURFACES.includes(f.type)).map(f => ({
    id: keepId(f.id), type: f.type, x0: num(f.x0, -400, 400, 0), y0: num(f.y0, -400, 400, 0), x1: num(f.x1, -400, 400, 0), y1: num(f.y1, -400, 400, 0),
    z: num(f.z, 0, 12, settings.height), z2: num(f.z2, 0, 15, num(f.z, 0, 12, settings.height)), axis: f.axis === 'y' ? 'y' : 'x',
    color: /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : cfg.colors[f.type],
    ...(f.type === 'tent' ? { name: text(f.name, 60), wall: num(f.wall, 0, 4, 0.9), fly: num(f.fly, -6, 6, 0) } : {}),
    ...(f.type === 'tent' && f.posts > 0 ? { model: cfg.bigTents.some(t => t.id === f.model) ? f.model : '', hip: num(f.hip, 0, 20, 0), open: f.open === true, ...(f.arch === true ? { arch: true, shut: f.shut === true } : {}), masts: Math.round(num(f.masts, f.arch === true ? 0 : 1, 12, 2)), posts: 2 * Math.round(num(f.posts, 4, 80, 8) / 2) } : {})
  }));
  const vehicles = list(src.vehicles, 60).filter(v => cfg.vehicles.some(m => m.id === v.type)).map(v => { const m = cfg.vehicles.find(x => x.id === v.type); return { id: keepId(v.id), type: v.type, x: num(v.x, -400, 400, 0), y: num(v.y, -400, 400, 0), dir: ((Math.round(Number(v.dir)) || 0) % 4 + 4) % 4, w: num(v.w, 0.5, 4, m.w), l: num(v.l, 0.5, 15, m.l), h: num(v.h, 0.3, 4.5, m.h), color: /^#[0-9a-f]{6}$/i.test(v.color || '') ? v.color : m.color }; });
  const people = list(src.people, 60).filter(p => cfg.people.some(k => k.id === p.type)).map(p => { const k = cfg.people.find(x => x.id === p.type); return { id: keepId(p.id), type: p.type, x: num(p.x, -400, 400, 0), y: num(p.y, -400, 400, 0), z: num(p.z, 0, cfg.topFloor, 0), dir: ((Math.round(Number(p.dir)) || 0) % 4 + 4) % 4, h: num(p.h, 0.8, 2.3, k.h), color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : k.color }; });
  const zones = normalizeZones(list(src.zones, 100), keepId, num, text, cfg);
  const floors = [...new Set([settings.height, ...(Array.isArray(src.floors) ? src.floors.slice(0, 10) : []).map(z => round(num(z, 0.3, cfg.topFloor, settings.height), 2)), ...squares.map(q => q.z)])].sort((a, b) => a - b);
  const overrides = {};
  for (const [key, o] of Object.entries(src.overrides && typeof src.overrides === 'object' ? src.overrides : {}).slice(0, 3000)) {
    if (!/^[go]:[\w:.,-]{1,80}$/.test(key) || !o) continue;
    if (o.off === true) overrides[key] = { off: true };
    else { const da = point(o.da), db = point(o.db); if (da && db) overrides[key] = { da, db }; }
  }
  const stock = list(src.stock, 20).map(x => ({ length: num(x.length, 0.5, 20, 5), qty: x.qty === null || x.qty === undefined || x.qty === '' ? null : Math.round(num(x.qty, 0, 5000, 0)) }));
  mergeUprights({ poles }); mergeRoofs({ settings, objects, overrides });
  return { name: text(src.name, 80), season: text(src.season, 20), cols, rows, settings, floors, squares, poles, objects, surfaces, vehicles, people, zones, terrain: normalizeTerrain(src.terrain), overrides, stock: stock.length ? stock : base.stock, kerf: num(src.kerf, 0, 0.05, cfg.kerf), notes: text(src.notes, 2000) };
}

export const squareKey = q => `${q.i},${q.j},${round(q.z, 2)}`;
export const nextId = project => 1 + Math.max(0, ...[...project.poles, ...project.objects, ...project.surfaces, ...(project.vehicles || []), ...(project.people || []), ...(project.zones || [])].map(x => x.id));

// dir : sens de la perche de séparation, 'y' (avant-arrière) ou 'x' (gauche-droite).
export function toggleSquare(project, i, j, z, dir = 'y') {
  if (i < 0 || j < 0 || i >= project.cols || j >= project.rows) return false;
  const key = squareKey({ i, j, z }), at = project.squares.findIndex(q => squareKey(q) === key);
  if (at >= 0) project.squares.splice(at, 1); else { project.squares.push({ i, j, z: round(z, 2), ...(dir === 'x' ? { dir } : {}) }); addFloor(project, round(z, 2)); }
  pruneOverrides(project);
  return true;
}

// ── Étages ──────────────────────────────────────────────────────────────────
export function addFloor(project, z) { if (!project.floors.includes(z)) project.floors = [...project.floors, z].sort((a, b) => a - b); }
export const nextFloor = (project, cfg = PILOTIS) => { const z = round(Math.max(...project.floors) + cfg.floorGap, 2); return z <= cfg.topFloor ? z : null; };
const onFloor = (z, floor) => Math.abs(z - floor) < 0.011;

// Change la hauteur d'un étage : carrés, retouches, tentes, lits, planchers, meubles et échelles suivent.
export function moveFloor(project, from, to, cfg = PILOTIS) {
  to = round(Math.min(cfg.topFloor, Math.max(0.3, to)), 2);
  if (!Number.isFinite(to) || to === from || project.floors.includes(to)) return false;
  const shift = to - from;
  project.squares.forEach(q => { if (q.z === from) q.z = to; });
  project.surfaces.forEach(f => { if (onFloor(f.z, from)) { f.z = round(f.z + shift); f.z2 = round(f.z2 + shift); } });
  project.objects.forEach(o => { const top = o.z + o.h; if (onFloor(o.z, from)) { o.z = to; if (['ladder', 'brace'].includes(o.type) && !onFloor(top, from)) o.h = round(Math.max(0.2, top - to)); } else if (['ladder', 'brace'].includes(o.type) && onFloor(top, from)) o.h = round(Math.max(0.2, to - o.z)); });
  project.overrides = Object.fromEntries(Object.entries(project.overrides).map(([k, o]) => [k.replace(`:${from.toFixed(2)}:`, `:${to.toFixed(2)}:`), o]));
  project.floors = project.floors.map(z => (z === from ? to : z)).sort((a, b) => a - b);
  if (project.settings.height === from) project.settings.height = to;
  return true;
}
export function removeFloor(project, z) {
  if (project.floors.length < 2) return false;
  project.squares = project.squares.filter(q => q.z !== z);
  project.surfaces = project.surfaces.filter(f => !onFloor(f.z, z));
  project.objects = project.objects.filter(o => !onFloor(o.z, z) && !(o.type === 'ladder' && onFloor(o.z + o.h, z)));
  project.floors = project.floors.filter(f => f !== z);
  if (project.settings.height === z) project.settings.height = project.floors[0];
  pruneOverrides(project);
  return true;
}
export function copyFloor(project, from, to) {
  for (const q of project.squares.filter(x => x.z === from)) if (!project.squares.some(x => x.i === q.i && x.j === q.j && x.z === to)) project.squares.push({ ...q, z: to });
  addFloor(project, to);
}

// ── Lits et terrasses ───────────────────────────────────────────────────────
// Place d'un lit : l'espace entre deux transversales, sur la longueur d'un carré (1 × 2 m).
export function bedAt(project, x, y, z) {
  const m = project.settings.module, w = m / Math.max(1, Math.round(m / project.settings.spacing)), i = Math.floor(x / m + 1e-9), j = Math.floor(y / m + 1e-9), across = project.squares.find(q => q.i === i && q.j === j && q.z === z)?.dir === 'x';
  const a = Math.floor((across ? y : x) / w + 1e-9) * w, rect = across ? { x0: i * m, x1: (i + 1) * m, y0: round(a), y1: round(a + w) } : { x0: round(a), x1: round(a + w), y0: j * m, y1: (j + 1) * m };
  return { type: 'weave', ...rect, z, z2: z, axis: 'x', color: PILOTIS.colors.weave };
}
// Tourne la séparation d'un carré ; ses lits tournent avec elle.
export function turnSquare(project, i, j, z) {
  const q = project.squares.find(s => s.i === i && s.j === j && s.z === z); if (!q) return false;
  const m = project.settings.module, w = m / Math.max(1, Math.round(m / project.settings.spacing));
  const slots = () => Array.from({ length: Math.round(m / w) }, (_, k) => bedAt(project, i * m + (q.dir === 'x' ? m / 2 : (k + 0.5) * w), j * m + (q.dir === 'x' ? (k + 0.5) * w : m / 2), z));
  const taken = slots().map(bed => project.surfaces.findIndex(f => sameRect(f, bed)));
  if (q.dir === 'x') delete q.dir; else q.dir = 'x';
  slots().forEach((bed, k) => { if (taken[k] >= 0) Object.assign(project.surfaces[taken[k]], { x0: bed.x0, x1: bed.x1, y0: bed.y0, y1: bed.y1 }); });
  pruneOverrides(project);
  return true;
}
// Tout l'étage dans le même sens : tourne les carrés qui ne l'ont pas encore.
export function turnFloor(project, z) {
  const squares = project.squares.filter(q => q.z === z), dir = squares.every(q => q.dir === 'x') ? undefined : 'x';
  for (const q of squares) if (q.dir !== dir) turnSquare(project, q.i, q.j, z);
}
const sameRect = (a, b) => a.type === b.type && ['x0', 'x1', 'y0', 'y1', 'z'].every(k => Math.abs(a[k] - b[k]) < 0.02);
export function toggleBed(project, bed) {
  const at = project.surfaces.findIndex(f => sameRect(f, bed));
  if (at >= 0) project.surfaces.splice(at, 1); else project.surfaces.push({ id: nextId(project), ...bed });
}
// Un lit dans chaque place libre d'un étage.
export function fillBeds(project, z) {
  const m = project.settings.module, w = m / Math.max(1, Math.round(m / project.settings.spacing));
  for (const q of project.squares.filter(s => s.z === z)) for (let k = w / 2; k < m; k += w) {
    const bed = q.dir === 'x' ? bedAt(project, q.i * m + m / 2, q.j * m + k, z) : bedAt(project, q.i * m + k, q.j * m + m / 2, z), taken = project.surfaces.some(f => ['weave', 'floor'].includes(f.type) && onFloor(f.z, z) && Math.min(f.x1, bed.x1) - Math.max(f.x0, bed.x0) > 0.05 && Math.min(f.y1, bed.y1) - Math.max(f.y0, bed.y0) > 0.05);
    if (!taken) toggleBed(project, bed);
  }
}
// Terrasse : un carré avec plancher et garde-corps sur les côtés libres.
export function addTerrace(project, i, j, z, dir = 'y', cfg = PILOTIS) {
  if (i < 0 || j < 0 || i >= project.cols || j >= project.rows) return false;
  const m = project.settings.module, has = (a, b) => project.squares.some(q => q.i === a && q.j === b && q.z === z);
  if (!has(i, j)) toggleSquare(project, i, j, z, dir);
  const floor = { type: 'floor', x0: i * m, x1: (i + 1) * m, y0: j * m, y1: (j + 1) * m, z, z2: z, axis: 'x', color: cfg.colors.floor };
  if (!project.surfaces.some(f => sameRect(f, floor))) project.surfaces.push({ id: nextId(project), ...floor });
  // Le côté commun avec une terrasse voisine s'ouvre ; les côtés libres sont fermés.
  for (const [a, b, x, y, dir] of [[i, j - 1, (i + 0.5) * m, j * m, 0], [i, j + 1, (i + 0.5) * m, (j + 1) * m, 0], [i - 1, j, i * m, (j + 0.5) * m, 1], [i + 1, j, (i + 1) * m, (j + 0.5) * m, 1]]) {
    const at = project.objects.findIndex(o => o.type === 'rail' && onFloor(o.z, z) && Math.abs(o.x - x) < 0.02 && Math.abs(o.y - y) < 0.02);
    if (has(a, b)) { if (at >= 0) project.objects.splice(at, 1); } else if (at < 0) project.objects.push({ id: nextId(project), type: 'rail', x, y, dir, z, h: cfg.prefabs.rail.h, w: m, l: cfg.prefabs.rail.l });
  }
  pruneOverrides(project);
  return true;
}

// ── Tentes ──────────────────────────────────────────────────────────────────
export function tentAt(model, x, y, z) {
  const f = { type: 'tent', name: model.name, x0: x - model.length / 2, x1: x + model.length / 2, y0: y - model.width / 2, y1: y + model.width / 2, z, z2: z + model.ridge, axis: 'x', wall: model.wall, fly: model.fly, color: model.color };
  if (model.posts) Object.assign(f, { model: model.id, hip: model.hip, open: model.open, masts: model.masts, posts: model.posts, ...(model.arch ? { arch: true, shut: false } : {}) });
  for (const k of ['x0', 'x1', 'y0', 'y1', 'z', 'z2']) f[k] = round(f[k]);
  return f;
}
// Tendeurs d'une tente. Côtés : sur la perche de tendeurs si elle est là, sinon au sol. Coins et bouts du faîte : au sol (carnet).
export function tentGuys(f, poles, project, cfg = PILOTIS) {
  const ground = groundOf(project), low = (x, y) => (ground ? ground(x, y) : 0);
  // Les attaches au sol suivent le relief.
  const settle = list => (ground ? list.map(g => { if (g.b[2] > 0.01) return g; const b = [g.b[0], g.b[1], round(low(g.b[0], g.b[1]))]; return { ...g, b, length: Math.ceil(distance(g.a, b) * 10) / 10 }; }) : list);
  if (isBig(f)) { const lift = low((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2); return settle(bigTentGuys(f).map(g => ({ ...g, a: [g.a[0], g.a[1], round(g.a[2] + lift)] }))); }
  const flip = f.axis === 'y', [a0, a1, b0, b1] = flip ? [f.y0, f.y1, f.x0, f.x1] : [f.x0, f.x1, f.y0, f.y1], P = (a, b, h) => (flip ? [b, a, h] : [a, b, h]).map(v => round(v));
  const from = a0 + Math.min(0, f.fly), to = a1 + Math.max(0, f.fly), eave = f.z + f.wall, reach = project.settings.tensionReach, out = [], k = flip ? 1 : 0;
  // La perche couchée la plus proche de la bonne distance, à l'extérieur de la tente et à hauteur du plancher.
  const railAt = (a, b, out) => poles.filter(p => { const off = (p.a[1 - k] - b) * out; return p.direction === (flip ? 'y' : 'x') && Math.abs(p.a[2] - f.z) < 0.35 && off > 0.4 && off < Math.max(1.6, reach + 0.3) && Math.min(p.a[k], p.b[k]) - 0.02 <= a && Math.max(p.a[k], p.b[k]) + 0.02 >= a; }).sort((p, q) => Math.abs(Math.abs(p.a[1 - k] - b) - reach) - Math.abs(Math.abs(q.a[1 - k] - b) - reach))[0];
  const add = (kind, a, b, awning = false) => out.push({ kind, awning, a, b, length: Math.ceil(distance(a, b) * 10) / 10 });
  const n = Math.max(1, Math.round((to - from) / cfg.guySpacing));
  for (const [b, s] of [[b0, -1], [b1, 1]]) {
    for (let i = 1; i < n; i++) { const a = from + (to - from) * i / n, rail = f.z > 0.01 && railAt(a, b, s); add(rail ? 'rail' : 'ground', P(a, b, eave), rail ? P(a, rail.a[1 - k], rail.a[2]) : P(a, b + s * Math.max(1, eave * 0.5), 0), a < a0 - 0.01 || a > a1 + 0.01); }
    for (const [a, t] of [[from, -1], [to, 1]]) { const w = Math.max(1, eave * 0.5) * Math.SQRT1_2; add('corner', P(a, b, eave), P(a + t * w, b + s * w, 0)); }
  }
  for (const [a, t] of [[from, -1], [to, 1]]) add('end', P(a, (b0 + b1) / 2, f.z2), P(a + t * Math.max(1.2, f.z2 * 0.45), (b0 + b1) / 2, 0));
  return settle(out);
}
// « 6 sur la structure (1,30 m) · 4 coins au sol (3,30 m) »
export function guyText(guys) {
  const names = { rail: 'sur la structure', ground: 'au sol sur les côtés', corner: 'aux coins, au sol', end: 'aux bouts du faîte, au sol' };
  return Object.keys(names).map(kind => guys.filter(g => g.kind === kind)).filter(l => l.length).map(l => `${l.length} ${names[l[0].kind]} (${metres(Math.max(...l.map(g => g.length)), 1)})`).join(' · ');
}

// Quart de tour autour du centre ; l'avancée du double toit passe par les quatre côtés.
export function turnTent(f) {
  const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, w = (f.x1 - f.x0) / 2, l = (f.y1 - f.y0) / 2;
  Object.assign(f, { x0: round(cx - l), x1: round(cx + l), y0: round(cy - w), y1: round(cy + w) });
  if (f.axis === 'y') f.fly = round(-f.fly);
  f.axis = f.axis === 'x' ? 'y' : 'x';
}
// Les quatre sens d'une tente : quarts de tour depuis « faîte gauche-droite, avancée à droite ».
export const tentTurn = f => (f.axis === 'x' ? 0 : 1) + (f.fly < 0 ? 2 : 0);
export function setTentTurn(f, turn) { for (let n = 0; n < 4 && (f.fly ? tentTurn(f) !== turn : tentTurn(f) % 2 !== turn % 2); n++) turnTent(f); }
const ridgeOf = f => (f.axis === 'x' ? { across: 1, at: (f.y0 + f.y1) / 2, from: f.x0, to: f.x1 } : { across: 0, at: (f.x0 + f.x1) / 2, from: f.y0, to: f.y1 });
const underRidge = (f, x, y) => { const r = ridgeOf(f), [across, along] = r.across ? [y, x] : [x, y]; return Math.abs(across - r.at) < 0.06 && along > r.from - 0.06 && along < r.to + 0.06; };

// Ce poteau sert-il à attacher un poteau de la tente ?
const holdsTent = (s, f, x, y) => !isBig(f) && (underRidge(f, x, y) || (s.tentPosts === 'all' && x > f.x0 - 0.06 && x < f.x1 + 0.06 && y > f.y0 - 0.06 && y < f.y1 + 0.06));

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
    // Pas de petit bout seul : le dernier carré se joint à la perche si elle est assez longue (carnet : une 6,40 m plutôt que 4,40 + 2,40).
    if (cells > 1 && last - e === 1 && nodes[last] + after - start <= max + 1e-6) e = last;
    while (e > s + 1 && nodes[e] + (e === last ? after : overhang) - start > max + 1e-6) e--;
    out.push({ from: start, to: nodes[e] + (e === last ? after : overhang), at: s, end: e });
    s = e;
  }
  return out;
}

const runsOf = sorted => sorted.reduce((runs, n) => { const run = runs[runs.length - 1]; if (run && run[run.length - 1] === n - 1) run.push(n); else runs.push([n]); return runs; }, []);

// Poteaux du pilotis : position et planchers qu'ils portent.
function postsOf(project) {
  const m = project.settings.module, posts = new Map();
  for (const q of project.squares) for (const [i, j] of [[q.i, q.j], [q.i + 1, q.j], [q.i, q.j + 1], [q.i + 1, q.j + 1]]) { const k = `${i},${j}`; if (!posts.has(k)) posts.set(k, { x: i * m, y: j * m, floors: new Set() }); posts.get(k).floors.add(q.z); }
  return posts;
}

// Un poteau, en un morceau ou en plusieurs si les perches reçues sont trop courtes.
function postPoles(key, { x, y, floors }, top, s, max, splice, ground = 0) {
  const parts = [], joints = [...floors].map(z => z + splice.above).filter(z => z < top - 0.3).sort((a, b) => a - b);
  let start = round(ground - s.burial);
  while (s.splice && top - start > max + 1e-6) { const next = joints.filter(z => z > start && z - start <= max + 1e-6).pop(); if (next === undefined) break; parts.push([start, next]); start = next; }
  parts.push([start, top]);
  const out = parts.map(([a, b], n) => ({ key: n ? `g:V:${key}:${n}` : `g:V:${key}`, a: [x, y, a], b: [x, y, b], joints: [n && `${key}:${n}`, n < parts.length - 1 && `${key}:${n + 1}`].filter(Boolean) }));
  parts.slice(1).forEach(([z], n) => { for (const k of [1, -1]) out.push({ key: `g:S:${key}:${n + 1}:${k > 0 ? 0 : 1}`, a: [x, y + k * s.diameter, z - splice.splint / 2], b: [x, y + k * s.diameter, z + splice.splint / 2], joints: [`${key}:${n + 1}`], splint: true }); });
  return out;
}

// Groupes de carrés qui se touchent, même par un coin : ils partagent des poteaux.
export function regionsOf(squares) {
  const left = [...squares], out = [];
  while (left.length) { const region = [left.pop()]; for (let n = 0; n < region.length; n++) for (let k = left.length - 1; k >= 0; k--) if (Math.abs(left[k].i - region[n].i) <= 1 && Math.abs(left[k].j - region[n].j) <= 1) region.push(...left.splice(k, 1)); out.push(region); }
  return out;
}

export function generatePoles(project, cfg = PILOTIS) {
  const { settings: s, squares } = project, m = s.module, d = s.diameter, max = longestStock(project), out = [];
  const posts = postsOf(project), tents = project.surfaces.filter(f => f.type === 'tent'), needs = project.objects.filter(o => o.type !== 'pitch').flatMap(o => postNeeds(o, m, d)), ground = groundOf(project);
  for (const [key, post] of posts) {
    const high = Math.max(...post.floors), near = ([x, y]) => Math.abs(x - post.x) < 0.06 && Math.abs(y - post.y) < 0.06;
    const top = Math.max(high + s.above, ...tents.filter(f => post.floors.has(round(f.z, 2)) && holdsTent(s, f, post.x, post.y)).map(f => f.z + s.tentPost), ...needs.filter(near).map(n => n[2]));
    out.push(...postPoles(key, post, top, s, max, cfg.splice, ground ? -Math.ceil(Math.max(0, -ground(post.x, post.y)) / cfg.terrain.postStep - 0.01) * cfg.terrain.postStep : 0));
  }
  for (const z of [...new Set(squares.map(q => q.z))].sort((a, b) => a - b)) for (const region of regionsOf(squares.filter(q => q.z === z))) {
    const at = new Map(region.map(q => [`${q.i},${q.j}`, q.dir === 'x' ? 'x' : 'y'])), has = (i, j) => at.has(`${i},${j}`), dirAt = (i, j) => at.get(`${i},${j}`);
    const range = n => Array.from({ length: n + 1 }, (_, k) => k);
    // Toutes les séparations gauche-droite : les transversales passent dessous et portent les horizontales. Sinon, l'inverse ;
    // une séparation gauche-droite isolée se brêle alors sous les transversales.
    const flipped = region.every(q => q.dir === 'x'), zH = z - (flipped ? 0.5 : 1.5) * d, zT = z - (flipped ? 1.5 : 0.5) * d, tag = z.toFixed(2), o = s.overhang, cells = { square: 1, pair: 2 }[s.span] || Infinity;
    const nodesOf = run => [...run, run[run.length - 1] + 1].map(k => k * m);
    // Tronçons d'une file. Deux tronçons qui se suivent passent chacun d'un côté du poteau (side = ±1) pour se croiser au nœud.
    const cut = (run, before = o, after = o, joint = o) => { const first = Math.floor(run[0] / Math.min(cells, 2)) % 2; return splitRun(nodesOf(run), before, after, joint, max, cells).map((g, k) => ({ ...g, id: `${run[0] + g.at}-${run[0] + g.end}`, first: run[0] + g.at, last: run[0] + g.end, side: (first + k) % 2 ? -1 : 1 })); };
    // Perches longues : décalées d'un demi-diamètre pour couvrir le poteau et la perche posée à côté.
    const nudge = s.span === 'long' ? d / 2 : 0;
    // Tendeurs : le long de chaque tente posée ici, les perches en travers du faîte s'avancent jusqu'à `reach` de ses côtés.
    const here = s.tension ? tents.filter(f => onFloor(f.z, z)) : [], rails = new Map();
    const extend = (ridge, line, run) => {
      const [x0, x1, y0, y1] = ridge === 'x' ? ['x0', 'x1', 'y0', 'y1'] : ['y0', 'y1', 'x0', 'x1'], pos = line * m, start = run[0] * m, stop = (run[run.length - 1] + 1) * m, out2 = [o, o];
      for (const f of here.filter(t => t.axis === ridge)) {
        if (pos < f[x0] + Math.min(0, f.fly) - 0.05 || pos > f[x1] + Math.max(0, f.fly) + 0.05 || start > f[y1] - 0.1 || stop < f[y0] + 0.1) continue;
        [[f[y0] - s.tensionReach, start - (f[y0] - s.tensionReach), 'r'], [f[y1] + s.tensionReach, f[y1] + s.tensionReach - stop, 'f']].forEach(([where, need, side], n) => {
          if (need > 2 + 1e-6) return;
          if (need > 0.01) out2[n] = Math.max(out2[n], need + o);
          const k = `${ridge}:${side}:${round(where)}`; rails.set(k, new Set([...(rails.get(k) || []), line]));
        });
      }
      return out2;
    };
    const rowY = new Map(), colX = new Map(); // position exacte de la perche au bord de chaque carré
    for (const j of range(project.rows)) for (const run of runsOf(range(project.cols).filter(i => has(i, j) || has(i, j - 1)))) {
      for (const g of cut(run, ...extend('y', j, run))) {
        const y = j * m + g.side * d; out.push({ key: `g:H:${tag}:${j}:${g.id}`, a: [g.from + nudge, y, zH], b: [g.to + nudge, y, zH], level: z });
        for (let i = g.first; i < g.last; i++) rowY.set(`${i}:${j}`, y);
      }
    }
    for (const i of range(project.cols)) for (const run of runsOf(range(project.rows).filter(j => has(i, j) || has(i - 1, j)))) {
      for (const g of cut(run, ...extend('x', i, run))) { const x = i * m + g.side * d; out.push({ key: `g:T:${tag}:${i}:${g.id}`, a: [x, g.from + nudge, zT], b: [x, g.to + nudge, zT], level: z }); for (let j = g.first; j < g.last; j++) colX.set(`${i}:${j}`, x); }
    }
    const parts = s.infill ? Math.max(1, Math.round(m / s.spacing)) : 1;
    // Sans poteau pour la tenir, une séparation se centre sur les perches qui la portent.
    const span = (g, edges) => { const a = edges(g.first), b = edges(g.last), half = Math.max((g.last - g.first) * m / 2 + o, (b - a) / 2 + 0.06), c = (a + b) / 2; return [c - half, c + half]; };
    for (let k = 1; k < parts; k++) {
      for (const i of range(project.cols - 1)) for (const run of runsOf(range(project.rows).filter(j => dirAt(i, j) === 'y'))) for (const g of cut(run)) {
        const x = (i + k / parts) * m + g.side * d / 2, [a, b] = span(g, j => rowY.get(`${i}:${j}`));
        out.push({ key: `g:I:${tag}:${i}:${k}:${g.id}`, a: [x, a, zT], b: [x, b, zT], level: z });
      }
      for (const j of range(project.rows - 1)) for (const run of runsOf(range(project.cols).filter(i => dirAt(i, j) === 'x'))) for (const g of cut(run)) {
        const y = (j + k / parts) * m + g.side * d / 2, [a, b] = span(g, i => colX.get(`${i}:${j}`));
        out.push({ key: `g:J:${tag}:${j}:${k}:${g.id}`, a: [a, y, zH], b: [b, y, zH], level: z });
      }
    }
    // Perches des tendeurs, posées sur les perches prolongées. Au milieu du plancher, une perche déjà là suffit.
    const covered = (k, w, from, to) => { const line = out.filter(p => Math.abs(p.a[2] - z) < 0.2 && Math.abs(p.a[1 - k] - w) < 0.25 && Math.abs(p.b[1 - k] - w) < 0.25); for (let v = from + 0.3; v < to - 0.2; v += 0.25) if (!line.some(p => p.a[k] <= v && p.b[k] >= v)) return false; return true; };
    for (const [k, lines] of rails) for (const run of runsOf([...lines].sort((a, b) => a - b))) {
      if (run.length < 2) continue;
      // Le tronçon décalé se rapproche de la tente, pour rester sur le bout des perches.
      const [ridge, side, where] = k.split(':'), inward = side === 'r' ? d : -d, over = o + d, h = (ridge === 'y' ? zH : zT) + d;
      for (const g of cut(run.slice(0, -1), over, over, over)) {
        const w = Number(where) + (g.side < 0 ? inward : 0); if (covered(ridge === 'y' ? 1 : 0, Number(where), g.from, g.to)) continue;
        out.push({ key: `g:R:${tag}:${k}:${g.id}`, a: ridge === 'y' ? [w, g.from, h] : [g.from, w, h], b: ridge === 'y' ? [w, g.to, h] : [g.to, w, h], level: z, rail: true });
      }
    }
  }
  return out;
}

// Un meuble isolé posé au sol monte ou descend avec le relief.
const LOOSE = ['table', 'bench', 'fire', 'shelf', 'gate', 'latrine'];
function liftOf(project, cfg) { const ground = groundOf(project); return o => (ground && o.z < 0.01 && LOOSE.includes(o.type) ? ground(o.x, o.y) : 0); }

// Poteaux auxquels un objet peut s'accrocher : ceux des carrés, ceux dessinés à la main, et ceux des toits et coins coussins.
export function postsFor(project) {
  const s = project.settings;
  return [...[...postsOf(project).values()].map(p => ({ x: p.x, y: p.y, low: -s.burial, top: Math.max(...p.floors) + s.above })), ...project.poles.filter(isUpright).map(p => ({ x: p.a[0], y: p.a[1], low: Math.min(p.a[2], p.b[2]), top: Math.max(p.a[2], p.b[2]) })),
    ...project.objects.filter(o => o.type === 'brace').map(o => ({ brace: true, x: o.x, y: o.y, low: o.z, top: o.z + o.h })),
    ...project.objects.filter(o => NETS.includes(o.type)).flatMap(o => netPosts(o, s.module, s.diameter).map(([a, b, z]) => { const [x, y] = localOf(o).out(a, b); return { x, y, low: o.z, top: o.z + z }; }))];
}
// Les objets tels qu'ils sont montés : un toit collé au pilotis s'appuie sur sa poutre, deux vaisseliers au même poteau font un coin.
export function fitted(project, cfg = PILOTIS) {
  const all = dishCorners(project.objects, project.settings.module); if (!all.some(o => o.type === 'pitch')) return all;
  const beams = [...generatePoles(project, cfg).filter(p => !project.overrides[p.key]), ...project.poles].filter(p => !isUpright(p));
  return all.map(o => leanOn(o, project, beams, localOf(o)));
}
export function objectPoles(project, cfg = PILOTIS) {
  const own = [...postsOf(project).values(), ...project.poles.filter(isUpright).map(p => ({ x: p.a[0], y: p.a[1] }))], tall = postsFor(project), settings = { ...project.settings, max: longestStock(project) }, up = (p, dz) => (dz ? [p[0], p[1], p[2] + dz] : p), lift = liftOf(project, cfg);
  return fitted(project, cfg).flatMap(o => prefabPoles(o, settings, ['table', 'bench'].includes(o.type) ? tall : own, cfg).map(([a, b], n) => ({ key: `o:${o.id}:${n}`, a: up(a, lift(o)), b: up(b, lift(o)), ...(lift(o) ? { lift: lift(o) } : {}), object: o.type, objectId: o.id, ...(NETS.includes(o.type) ? { heavy: true } : {}), ...(seatIn(o, tall, settings.module) ? { seat: true } : {}) })));
}

// Aperçu d'un objet avant de le poser : ses perches et ses planchers.
export function previewObject(project, o, cfg = PILOTIS) {
  const id = -1, near = o.type === 'dish' ? project.objects.filter(x => x.type === 'dish') : [], all = { ...project, objects: [...near, { ...o, id }] };
  return { poles: objectPoles(all, cfg).filter(p => p.objectId === id).map(p => [p.a, p.b]), surfaces: fitted(all, cfg).filter(x => x.id === id).flatMap(x => prefabSurfaces(x, cfg, postsFor(project), project.settings.module)) };
}
// Plancher ou lit dessiné à la main sous ce point.
const DECKS = ['floor', 'weave'];
const deckAt = (project, x, y, z) => project.surfaces.some(f => DECKS.includes(f.type) && onFloor(f.z, z) && x > f.x0 - 0.01 && x < f.x1 + 0.01 && y > f.y0 - 0.01 && y < f.y1 + 0.01);
// Échelle posée contre le bord de carré le plus proche, le pied vers l'extérieur, appuyée sur la perche du bord.
export function ladderAt(model, project, x, y, z, cfg = PILOTIS) {
  const m = project.settings.module, d = project.settings.diameter, line = v => Math.round(v / m) * m, has = (a, b) => project.squares.some(q => q.z === z && q.i === Math.floor(a / m) && q.j === Math.floor(b / m)) || deckAt(project, a, b, z);
  const alongX = Math.abs(y - line(y)) < Math.abs(x - line(x)), edge = alongX ? line(y) : line(x), before = alongX ? has(x, edge - 0.1) : has(edge - 0.1, y), after = alongX ? has(x, edge + 0.1) : has(edge + 0.1, y);
  const out = before !== after ? (before ? 1 : -1) : (alongX ? y : x) < edge ? -1 : 1, k = alongX ? 1 : 0, pos = alongX ? x : y;
  const beam = model.poles.filter(p => (p.level === z || (p.manual && Math.abs(p.a[2] - z) < 0.2)) && !p.rail && p.direction === (alongX ? 'x' : 'y') && Math.abs(p.a[k] - edge) < 0.2 && Math.min(p.a[1 - k], p.b[1 - k]) < pos + 0.01 && Math.max(p.a[1 - k], p.b[1 - k]) > pos - 0.01).sort((p, q) => out * (q.a[k] - p.a[k]))[0];
  const at = beam ? beam.a[k] + out * d * 0.8 : edge, base = floorBelow(project, z);
  return { type: 'ladder', x: round(alongX ? x : at), y: round(alongX ? at : y), dir: alongX ? (out > 0 ? 0 : 2) : (out > 0 ? 1 : 3), z: base, h: round(z - base), w: cfg.prefabs.ladder.w, l: cfg.prefabs.ladder.l };
}
// Plancher juste en dessous d'une hauteur, ou le sol.
export const floorBelow = (project, z) => Math.max(0, ...project.floors.filter(f => f < z - 0.01));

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
  if (f.type === 'wall') return wallSize(f);
  const [along, across] = f.axis === 'x' ? [w, l] : [l, w];
  if (f.type === 'tent') return { width: across, length: along, area: across * along };
  const rise = f.type === 'roof' || f.type === 'slope' ? Math.abs(f.z2 - f.z) : 0;
  const length = f.type === 'roof' ? 2 * Math.hypot(across / 2, rise) : Math.hypot(across, rise);
  return { width: along, length, area: along * length };
}

// Triangles [p, p, p] d'une surface, pour la 3D.
export function surfaceQuads(f) {
  const { x0, y0, x1, y1, z, z2 } = f;
  if (f.type === 'wall') return wallQuads(f);
  if (f.type === 'slope') return f.axis === 'x' ? [[[x0, y0, z], [x1, y0, z], [x1, y1, z2], [x0, y1, z2]]] : [[[x0, y0, z], [x0, y1, z], [x1, y1, z2], [x1, y0, z2]]];
  if (isBig(f)) return bigTentQuads(f);
  if (f.type === 'tent') {
    // Toit (avancé de `fly` d'un côté), deux murs, deux pignons. `P` place un point selon le sens du faîte.
    const flip = f.axis === 'y', [a0, a1, b0, b1] = flip ? [y0, y1, x0, x1] : [x0, x1, y0, y1], c = (b0 + b1) / 2, e = z + Math.min(f.wall, z2 - z), P = (a, b, h) => (flip ? [b, a, h] : [a, b, h]);
    const r0 = a0 + Math.min(0, f.fly), r1 = a1 + Math.max(0, f.fly);
    return [[P(r0, b0, e), P(r1, b0, e), P(r1, c, z2), P(r0, c, z2)], [P(r0, b1, e), P(r1, b1, e), P(r1, c, z2), P(r0, c, z2)], ...[b0, b1].map(b => [P(a0, b, z), P(a1, b, z), P(a1, b, e), P(a0, b, e)]), ...[a0, a1].flatMap(a => [[P(a, b0, z), P(a, b1, z), P(a, b1, e), P(a, b0, e)], [P(a, b0, e), P(a, b1, e), P(a, c, z2), P(a, c, z2)]])];
  }
  if (f.type === 'roof') {
    if (f.axis === 'x') { const c = (y0 + y1) / 2; return [[[x0, y0, z], [x1, y0, z], [x1, c, z2], [x0, c, z2]], [[x0, c, z2], [x1, c, z2], [x1, y1, z], [x0, y1, z]]]; }
    const c = (x0 + x1) / 2; return [[[x0, y0, z], [x0, y1, z], [c, y1, z2], [c, y0, z2]], [[c, y0, z2], [c, y1, z2], [x1, y1, z], [x1, y0, z]]];
  }
  return [[[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]];
}

// Toutes les perches et surfaces, retouches appliquées, nommées dans un ordre fixe : hauteur, arrière → avant, gauche → droite.
export function buildModel(project, cfg = PILOTIS) {
  const built = [];
  for (const p of [...generatePoles(project, cfg), ...objectPoles(project, cfg)]) {
    const o = project.overrides[p.key];
    if (o?.off) continue;
    built.push(o ? { ...p, a: p.a.map((v, i) => v + o.da[i]), b: p.b.map((v, i) => v + o.db[i]), edited: true } : p);
  }
  for (const p of project.poles) built.push({ key: `m:${p.id}`, a: p.a, b: p.b, manual: true });
  const s = project.settings, tents = project.surfaces.filter(f => f.type === 'tent' && f.z > 0.01), wants = project.objects.flatMap(o => postNeeds(o, s.module, s.diameter));
  // Un poteau dessiné à la main monte lui aussi assez haut pour la tente posée autour de lui.
  const raised = absorbPosts(built).map(p => {
    if (!p.manual || !isUpright(p)) return p;
    const [low, high] = p.a[2] < p.b[2] ? ['a', 'b'] : ['b', 'a'], need = Math.max(0, ...tents.filter(f => p[low][2] < f.z - 0.3 && p[high][2] > f.z - 0.3 && holdsTent(s, f, p.a[0], p.a[1])).map(f => f.z + s.tentPost), ...wants.filter(([x, y]) => Math.abs(x - p.a[0]) < 0.06 && Math.abs(y - p.a[1]) < 0.06).map(n => n[2]));
    return need > p[high][2] ? { ...p, [high]: [p[high][0], p[high][1], need] } : p;
  });
  const poles = spread(separate(settle(raisePosts(joinBeams(shareLegs(raised), longestStock(project)), s.diameter, cfg.postReach), project.surfaces, s.diameter), s.diameter), s.diameter).map(p => {
    const a = vec(p.a), b = vec(p.b), direction = directionOf({ a, b });
    return { ...p, a, b, direction, prefix: cfg.prefixes[direction === 'oblique' && (!p.object || p.object === 'pitch') ? lying({ a, b }) || direction : direction], length: Math.ceil(distance(a, b) * 100 - 0.01) / 100 };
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
  const nth = {}, own = project.surfaces.map(f => ({ ...f, key: `s:${f.id}` }));
  // Planchers compris dans les préfabriqués : cliquer dessus choisit l'objet.
  const included = fitted(project, cfg).flatMap(o => { const first = poles.find(p => p.objectId === o.id); const dz = first ? liftOf(project, cfg)(o) : 0; return first ? prefabSurfaces(o, cfg, postsFor(project), project.settings.module).map(f => ({ ...f, z: f.z + dz, z2: f.z2 + dz, key: first.key, object: o.type, objectId: o.id })) : []; });
  const surfaces = [...own.map(f => cutWall(f, [...own, ...included])), ...included].map(f => { const prefix = f.object === 'dish' ? cfg.surfacePrefixes.dish : cfg.surfacePrefixes[f.type]; nth[prefix] = (nth[prefix] || 0) + 1; return { ...f, label: prefix + String(nth[prefix]).padStart(2, '0'), ...surfaceSize(f) }; });
  const contacts = findContacts(poles, project.settings.diameter, cfg), nodes = findNodes(poles, contacts, cfg);
  for (const f of surfaces) if (f.type === 'tent') f.guys = tentGuys(f, poles, project, cfg);
  // Un morceau de poteau posé sur un autre tient par ses attelles.
  const joined = new Map(); poles.forEach((p, i) => (p.joints || []).forEach(j => joined.set(j, [...(joined.get(j) || []), i])));
  const links = [...contacts, ...[...joined.values()].flatMap(list => list.slice(1).map(j => ({ i: list[0], j, at: [0.5, 0.5] })))];
  const check = checkStructure({ poles, surfaces, contacts: links, project }, cfg);
  const ground = groundOf(project), vehicles = campVehicles(project, cfg);
  if (ground) { for (const v of vehicles) v.lift = ground(v.x, v.y); for (const f of surfaces) if (isBig(f)) f.lift = ground((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2); }
  return { poles, surfaces, vehicles, people: peopleOf(project, ground, cfg), zones: zoneModel(project, cfg), nodes, flying: check.flying, coherent: !check.problems.length, beds: surfaces.filter(f => f.type === 'weave' && !['dish', 'nook'].includes(f.object)).length, lashings: nodes.reduce((n, x) => n + x.lashings, 0), totals: total, wood: poles.reduce((n, p) => n + p.length, 0), warnings: [...check.problems, ...warningsFor(project, poles, surfaces, cfg), ...campWarnings({ poles, surfaces, vehicles }, cfg)] };
}

// Points les plus proches de deux perches : [distance, point au milieu, position 0-1 sur p, position 0-1 sur q].
export function closest(p, q) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = v => Math.min(1, Math.max(0, v));
  const u = sub(p.b, p.a), v = sub(q.b, q.a), w = sub(p.a, q.a), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), det = a * c - b * b;
  if (det < 0.03 * a * c) return null; // presque parallèles : tenues par le poteau, pas l'une par l'autre
  let s = clamp((b * e - c * d) / det); const t = clamp((b * s + e) / c); s = clamp((b * t - d) / a);
  const P = p.a.map((n, i) => n + u[i] * s), Q = q.a.map((n, i) => n + v[i] * t);
  return [distance(P, Q), P.map((n, i) => (n + Q[i]) / 2), s, t];
}

// Endroits où deux perches se touchent et peuvent être brêlées.
export function findContacts(poles, diameter, cfg = PILOTIS) {
  const contacts = [], reach = diameter * cfg.lashReach + 1e-6, low = poles.map(p => p.a.map((v, i) => Math.min(v, p.b[i]) - reach)), high = poles.map(p => p.a.map((v, i) => Math.max(v, p.b[i]) + reach));
  // Un brelage demande quelques centimètres de perche de chaque côté, sauf en haut d'un poteau.
  const holds = (p, at) => p.direction === 'vertical' || Math.min(at, 1 - at) * p.length >= 0.04;
  for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) {
    if ([0, 1, 2].some(k => low[i][k] > high[j][k] || low[j][k] > high[i][k])) continue;
    const c = closest(poles[i], poles[j]);
    if (c && c[0] <= reach && holds(poles[i], c[2]) && holds(poles[j], c[3])) contacts.push({ i, j, at: [c[2], c[3]], point: c[1], group: contacts.length, post: poles[i].direction === 'vertical' ? i : poles[j].direction === 'vertical' ? j : null });
  }
  return contacts;
}

// Nœuds : les contacts regroupés, numérotés N01, N02… du bas vers le haut.
export function findNodes(poles, contacts, cfg = PILOTIS) {
  const root = n => { while (contacts[n].group !== n) n = contacts[n].group; return n; };
  for (let a = 0; a < contacts.length; a++) for (let b = a + 1; b < contacts.length; b++) {
    const A = contacts[a], B = contacts[b];
    if (poles[A.i].object === 'ladder' || (A.i !== B.i && A.i !== B.j && A.j !== B.i && A.j !== B.j) || distance(A.point, B.point) > cfg.nodeMerge) continue;
    // Deux poteaux proches (pieds d'un meuble) restent deux nœuds.
    const ra = contacts[root(a)], rb = contacts[root(b)];
    if (ra === rb || (ra.post !== null && rb.post !== null && ra.post !== rb.post)) continue;
    rb.group = root(a); ra.post ??= rb.post;
  }
  const groups = new Map();
  contacts.forEach((c, n) => { const k = root(n); groups.set(k, [...(groups.get(k) || []), c]); });
  const nodes = [...groups.values()].map(list => {
    const members = [...new Set(list.flatMap(c => [c.i, c.j]))].map(n => poles[n]), post = members.find(p => p.direction === 'vertical');
    const point = [0, 1, 2].map(k => list.reduce((n, c) => n + c.point[k], 0) / list.length);
    if (post) { point[0] = post.a[0]; point[1] = post.a[1]; }
    // Autour d'un poteau, chaque perche est brêlée au poteau ; ailleurs, chaque croisement compte.
    return { point: vec(point), poles: members.map(p => p.label), lashings: post ? members.filter(p => p.direction !== 'vertical').length : list.length, post: Boolean(post), object: members.filter(p => !p.object).length > 1 ? undefined : members.find(p => p.object)?.object, level: members.find(p => p.level)?.level };
  });
  // Poteaux en plusieurs morceaux : un nœud par joint, avec un brelage en long au-dessus et un en dessous.
  const joints = new Map();
  for (const p of poles) for (const j of p.joints || []) joints.set(j, [...(joints.get(j) || []), p]);
  for (const list of joints.values()) { const splint = list.find(p => p.splint), post = list.find(p => !p.splint); if (splint && post) nodes.push({ point: vec([post.a[0], post.a[1], (splint.a[2] + splint.b[2]) / 2]), poles: list.map(p => p.label), lashings: 2, post: true, joint: true }); }
  const near = v => Math.round(v * 2);
  nodes.sort((p, q) => (p.object ? 1 : 0) - (q.object ? 1 : 0) || near(p.point[2]) - near(q.point[2]) || near(p.point[1]) - near(q.point[1]) || p.point[0] - q.point[0] || p.point[1] - q.point[1] || p.point[2] - q.point[2]);
  const width = Math.max(2, String(nodes.length).length);
  nodes.forEach((n, i) => { n.label = `N${String(i + 1).padStart(width, '0')}`; n.poles.sort(); });
  return nodes;
}

function warningsFor(project, poles, surfaces, cfg) {
  const cross = crossingPairs(poles, project.settings.diameter), out = cross.length ? [`Se traversent : ${cross.slice(0, 8).map(([p, q]) => `${p.label} et ${q.label}`).join(', ')}${cross.length > 8 ? '…' : ''}. Déplace un des deux éléments.`] : [], max = longestStock(project), decks = [...new Set([...project.squares.map(q => q.z), ...project.surfaces.filter(f => DECKS.includes(f.type)).map(f => round(f.z, 2))])].sort((a, b) => a - b), high = decks.filter(z => z > cfg.maxHeight + 1e-6);
  const missing = [!project.objects.some(o => o.type === 'brace') && !poles.some(p => p.direction === 'oblique' && !p.object) && 'aucune croix', !project.objects.some(o => o.type === 'rail') && 'aucun garde-corps'].filter(Boolean);
  if (high.length) out.push(`Plancher à ${high.map(z => metres(z)).join(' et ')} : la hauteur prévue est ${metres(cfg.maxHeight)}. Fais valider la structure par un chef et ajoute garde-corps et croix de stabilité.${missing.length ? ` Pour l’instant : ${missing.join(' et ')}.` : ''}`);
  const long = poles.filter(p => p.length > max + 1e-6);
  if (long.length) out.push(`Plus long que ta plus grande perche (${metres(max)}) : ${[...new Set(long.map(p => p.length))].sort((a, b) => a - b).map(l => `${compactLabels(long.filter(p => p.length === l).map(p => p.label))} (${metres(l)})`).join(', ')}. Prévois des perches plus longues, ou raccourcis.`);
  const posts = postsOf(project);
  for (const f of surfaces.filter(x => x.type === 'tent' && x.z > 0.01 && !isBig(x))) {
    if (![...posts.values()].some(p => p.floors.has(round(f.z, 2)) && underRidge(f, p.x, p.y)) && !poles.some(p => p.direction === 'vertical' && !p.object && underRidge(f, p.a[0], p.a[1]) && Math.min(p.a[2], p.b[2]) < f.z && Math.max(p.a[2], p.b[2]) > f.z + 0.15)) out.push(`${f.label} : aucun poteau sous le faîte. Centre la tente sur une rangée de poteaux.`);
    const m = project.settings.module, over = project.squares.find(q => q.z > f.z + 0.01 && q.z < f.z2 && q.i * m < f.x1 - 0.05 && (q.i + 1) * m > f.x0 + 0.05 && q.j * m < f.y1 - 0.05 && (q.j + 1) * m > f.y0 + 0.05);
    if (over) out.push(`${f.label} traverse l’étage à ${metres(over.z)} : monte cet étage ou déplace la tente.`);
    if (!project.settings.tension) out.push(`${f.label} est sur un plancher : coche « Structure de tendeurs » pour attacher ses tendeurs.`);
    // Ceux de l'avancée du double toit vont normalement au sol.
    else if (f.guys.some(g => g.kind === 'ground' && !g.awning)) out.push(`${f.label} : des tendeurs de côté vont jusqu’au sol, faute de perches de tendeurs à cet endroit.`);
  }
  const bases = decks;
  const floating = project.objects.filter(o => o.z > 0.01 && !bases.some(z => onFloor(z, o.z)));
  if (floating.length) out.push(`Posé dans le vide : ${floating.map(o => OBJECT_NAMES[o.type].toLowerCase()).join(', ')}. Il n’y a pas de plancher à cette hauteur.`);
  return out;
}

// Pourquoi cet objet ne peut pas se poser là (il traverserait une perche, ou en décrocherait une), ou null s'il a sa place.
export function clashOf(project, object, cfg = PILOTIS) {
  const d = project.settings.diameter, build = objects => buildModel({ ...project, objects }, cfg), id = nextId(project), before = build(project.objects), after = build([...project.objects, { id, ...object }]), pairs = m => crossingPairs(m.poles, d);
  // Deux tables, deux toits… l'un dans l'autre.
  const tops = o => prefabSurfaces(o, cfg, postsFor(project), project.settings.module).filter(f => f.type !== 'wall' && f.type !== 'pit'), built = fitted({ ...project, objects: [...project.objects, { id, ...object }] }, cfg), mine = tops(built[built.length - 1]), over = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.3 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.3 && Math.max(Math.min(a.z, a.z2), Math.min(b.z, b.z2)) - Math.min(Math.max(a.z, a.z2), Math.max(b.z, b.z2)) < 0.25;
  const taken = built.slice(0, -1).find(o => (o.type === object.type && Math.hypot(o.x - object.x, o.y - object.y) < 0.3 && o.dir % 2 === object.dir % 2 && Math.abs(o.z - object.z) < 0.1) || tops(o).some(a => mine.some(b => over(a, b)))); if (taken) return `Pas la place ici : il y a déjà ${{ ladder: 'une ', table: 'une ', shelf: 'une ', fire: 'une ', brace: 'une ', latrine: 'des ' }[taken.type] || 'un '}${OBJECT_NAMES[taken.type].toLowerCase().split(' et ')[0]}.`;
  const cross = pairs(after); if (cross.length > pairs(before).length) { const [p, q] = cross.find(([a, b]) => a.objectId === id || b.objectId === id) || cross[0], other = p.objectId === id ? q : p; return `Pas la place ici : ${other.object ? OBJECT_NAMES[other.object].toLowerCase() : 'la perche'} ${other.label} est sur le passage.`; }
  // Seul, l'objet tient ; avec les autres, il n'y a plus moyen de tout brêler.
  if (before.coherent && !after.coherent && build([{ id, ...object }]).coherent) return 'Pas la place ici : un autre élément occupe déjà ces poteaux (souvent une croix de stabilité). Déplace-le d’abord.';
  return null;
}

// ── Retouches ───────────────────────────────────────────────────────────────
// nudge : décalage d'assemblage affiché à l'écran, à retirer avant d'enregistrer.
export function setPoleEnds(project, key, a, b, nudge = null) {
  if (distance(a, b) < 0.05) return false;
  if (nudge) ({ a, b } = drawn({ a, b, nudge }));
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
