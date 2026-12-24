// Ce qui se pose sur la prairie autour du pilotis : chapiteau, shelters et véhicules.
// Leurs mâts sont en métal et les véhicules sont là pour l'échelle : rien ne compte dans les perches ni dans la découpe.
import { PILOTIS } from '../config/pilotis.config.js';

const round = n => Math.round(n * 1000) / 1000;
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const isBig = f => f.type === 'tent' && f.posts > 0;

// Repère d'une tente : a le long du faîte, b en travers.
export function tentAxes(f) {
  const flip = f.axis === 'y', [a0, a1, b0, b1] = flip ? [f.y0, f.y1, f.x0, f.x1] : [f.x0, f.x1, f.y0, f.y1], hip = Math.min(f.hip || 0, (a1 - a0) / 2);
  return { a0, a1, b0, b1, c: (b0 + b1) / 2, r0: a0 + hip, r1: a1 - hip, eave: f.z + Math.min(f.wall, f.z2 - f.z), P: (a, b, h) => (flip ? [b, a, h] : [a, b, h]).map(round) };
}

// Toile : toit à deux ou quatre pans, et murs avec une porte au milieu du côté avant.
export function bigTentQuads(f, cfg = PILOTIS) {
  const { a0, a1, b0, b1, c, r0, r1, eave: e, P } = tentAxes(f), z = f.z, out = [b0, b1].map(b => [P(a0, b, e), P(a1, b, e), P(r1, c, f.z2), P(r0, c, f.z2)]);
  if (f.hip > 0) for (const [a, r] of [[a0, r0], [a1, r1]]) out.push([P(a, b0, e), P(a, b1, e), P(r, c, f.z2), P(r, c, f.z2)]);
  if (f.open) return out;
  if (f.arch) {
    for (const b of [b0, b1]) out.push([P(a0, b, z), P(a1, b, z), P(a1, b, e), P(a0, b, e)]);
    if (f.shut) for (const a of [a0, a1]) out.push([P(a, b0, z), P(a, b1, z), P(a, b1, e), P(a, b0, e)], [P(a, b0, e), P(a, b1, e), P(a, c, f.z2), P(a, c, f.z2)]);
    return out;
  }
  const wall = (p, q) => out.push([P(...p, z), P(...q, z), P(...q, e), P(...p, e)]), door = Math.min(cfg.bigTentDoor, (a1 - a0) / 2) / 2, mid = (a0 + a1) / 2;
  wall([a0, b0], [a1, b0]); wall([a0, b0], [a0, b1]); wall([a1, b0], [a1, b1]); wall([a0, b1], [mid - door, b1]); wall([mid + door, b1], [a1, b1]);
  if (!(f.hip > 0)) for (const a of [a0, a1]) out.push([P(a, b0, e), P(a, b1, e), P(a, c, f.z2), P(a, c, f.z2)]);
  return out;
}

// Mâts, faîtière et poteaux de côté, avec la direction vers laquelle tire chaque tendeur.
export function bigTentFrame(f) {
  const { a0, a1, b0, b1, c, r0, r1, eave: e, P } = tentAxes(f), z = f.z, half = Math.max(2, Math.round(f.posts / 2)), L = a1 - a0, W = b1 - b0, posts = [];
  const sides = f.open || f.arch, side = sides ? half - 1 : Math.min(half - 1, Math.max(1, Math.round(half * L / (L + W)))), end = sides ? 0 : half - side;
  for (const [b, t] of [[b0, -1], [b1, 1]]) for (let i = 0; i <= side; i++) posts.push({ a: a0 + L * i / side, b, pull: [f.arch ? 0 : i === 0 ? -1 : i === side ? 1 : 0, t] });
  for (const [a, t] of [[a0, -1], [a1, 1]]) for (let i = 1; i < end; i++) posts.push({ a, b: b0 + W * i / end, pull: [t, 0] });
  const masts = Array.from({ length: f.masts }, (_, i) => (f.masts === 1 ? (r0 + r1) / 2 : r0 + (r1 - r0) * i / (f.masts - 1)));
  const rafters = f.arch ? posts.map(p => [P(p.a, p.b, e), P(p.a, c, f.z2)]) : [];
  return { rafters, masts: masts.map(a => [P(a, c, z), P(a, c, f.z2)]), ridge: r1 - r0 > 0.05 ? [P(r0, c, f.z2), P(r1, c, f.z2)] : null, posts: posts.map(p => ({ line: [P(p.a, p.b, z), P(p.a, p.b, e)], at: [p.a, p.b], pull: p.pull })) };
}
// Un tendeur et une sardine par poteau ; un toit à deux pans en a un de plus à chaque bout du faîte.
export function bigTentGuys(f) {
  const { a0, a1, c, eave, P } = tentAxes(f), out = [], add = (kind, a, b) => out.push({ kind, awning: false, a, b, length: Math.ceil(len(a, b) * 10) / 10 }), reach = Math.max(1, (eave - f.z) * 0.8);
  for (const { line, at, pull } of bigTentFrame(f).posts) { const corner = pull[0] && pull[1], r = reach * (corner ? Math.SQRT1_2 : 1); add(corner ? 'corner' : 'ground', line[1], P(at[0] + pull[0] * r, at[1] + pull[1] * r, 0)); }
  if (!(f.hip > 0) && !f.arch) for (const [a, t] of [[a0, -1], [a1, 1]]) add('end', P(a, c, f.z2), P(a + t * Math.max(1.2, (f.z2 - f.z) * 0.7), c, 0));
  return out;
}
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export const frameText = f => (!isBig(f) ? '' : f.arch ? `${f.posts / 2} arceaux, ${f.guys.length} tendeurs` : `${plural(f.masts, 'mât', 'mâts')}, ${f.posts} poteaux de côté, ${f.guys.length} sardines`);

// Hauteur de la toile au-dessus d'un point, ou null en dehors.
export function roofAt(f, x, y) {
  const { a0, a1, b0, b1, c, r0, r1, eave } = tentAxes(f), [a, b] = f.axis === 'y' ? [y, x] : [x, y];
  if (a < a0 || a > a1 || b < b0 || b > b1) return null;
  const across = 1 - Math.abs(b - c) / ((b1 - b0) / 2), along = f.hip > 0 ? Math.min(1, a < r0 ? (a - a0) / (r0 - a0) : a > r1 ? (a1 - a) / (a1 - r1) : 1) : 1;
  return eave + (f.z2 - eave) * Math.min(across, along);
}

// ── Véhicules ── dir : 0 = nez à droite, 1 = vers l'avant, 2 = à gauche, 3 = vers l'arrière.
export const vehicleAt = (type, x, y, dir = 0, cfg = PILOTIS) => { const v = cfg.vehicles.find(m => m.id === type); return { type, x: round(x), y: round(y), dir, w: v.w, l: v.l, h: v.h, color: v.color }; };
export const vehicleShape = (v, cfg = PILOTIS) => cfg.vehicles.find(m => m.id === v.type)?.shape || 'car';
export const vehicleName = (v, cfg = PILOTIS) => cfg.vehicles.find(m => m.id === v.type)?.name || 'Véhicule';
export function vehicleBox(v) { const [dx, dy] = v.dir % 2 ? [v.w / 2, v.l / 2] : [v.l / 2, v.w / 2]; return { ...v, x0: round(v.x - dx), x1: round(v.x + dx), y0: round(v.y - dy), y1: round(v.y + dy), z: 0, z2: v.h }; }
export const campVehicles = (project, cfg = PILOTIS) => (project.vehicles || []).map((v, i) => ({ ...vehicleBox(v), key: `c:${v.id}`, label: cfg.vehiclePrefix + String(i + 1).padStart(2, '0') }));

// ── Contrôles : ce qui se rentre dedans, et ce que le groupe n'a pas en stock ──
const crosses = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.02 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.02;
const pointsOf = p => { const n = Math.max(1, Math.ceil(p.length / 0.2)); return Array.from({ length: n + 1 }, (_, i) => p.a.map((v, k) => v + (p.b[k] - v) * i / n)); };
export function campWarnings({ poles, surfaces, vehicles }, cfg = PILOTIS) {
  const out = [], tents = surfaces.filter(f => f.type === 'tent'), big = tents.filter(isBig), hit = test => poles.some(p => pointsOf(p).some(test));
  for (const f of big) {
    if (f.z > 0.01) out.push(`${f.label} se monte au sol : mets « Posée à » sur 0.`);
    if (hit(([x, y, z]) => { const roof = roofAt(f, x, y); return roof !== null && z > roof + 0.02; })) out.push(`${f.label} : des perches traversent la toile. Écarte la tente du pilotis.`);
    for (const g of tents) if (g !== f && g.z < f.z2 && (!isBig(g) || g.label > f.label) && crosses(f, g)) out.push(`${f.label} et ${g.label} se chevauchent.`);
  }
  vehicles.forEach((v, i) => {
    if (hit(([x, y, z]) => z >= 0 && z < v.h && x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1)) out.push(`${v.label} est garé sur des perches.`);
    for (const g of [...tents.filter(t => t.z < v.h), ...vehicles.slice(i + 1)]) if (crosses(v, g)) out.push(`${v.label} et ${g.label} se chevauchent.`);
  });
  for (const m of cfg.bigTents) { const n = big.filter(f => f.model === m.id).length; if (m.owned && n > m.owned) out.push(`${m.name} : ${n} posés, mais ${m.owned} en stock.`); }
  return out;
}
