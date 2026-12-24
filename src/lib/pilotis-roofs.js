// Toit en pente et coin coussins : une nappe de perches de plusieurs cases, accrochée aux poteaux du pilotis (ou aux siens s'il n'y en a pas).
// Repère de l'objet : `side` le long de sa largeur, `front` vers le côté bas. h = hauteur du dessus côté arrière, fall = différence de hauteur.
import { splitRun } from './pilotis.js';

export const NETS = ['pitch', 'nook'];
const round = (n, d = 3) => { const f = 10 ** d, r = Math.round(n * f) / f; return r === 0 ? 0 : r; };
const drop = o => (o.type === 'pitch' ? o.fall || 0 : 0);
export const topAt = (o, front) => o.h - drop(o) * (front + o.l / 2) / o.l;
const cells = (size, m) => Math.max(1, Math.round(size / m));
const lines = (size, m) => Array.from({ length: cells(size, m) + 1 }, (_, i) => round(-size / 2 + i * size / cells(size, m)));

// Endroits où il faut un poteau : [side, front, hauteur à atteindre].
export function netPosts(o, m, d) {
  // Un toit appuyé sur la poutre du pilotis n'a pas besoin de poteaux de ce côté-là.
  return lines(o.l, m).slice(o.rest === undefined ? 0 : 1).flatMap(f => lines(o.w, m).map(s => [s, f, round(topAt(o, f) - 1.4 * d)]));
}
// Pannes d'un poteau à l'autre, puis chevrons (ou transversales) posés dessus tous les mètres.
export function netPoles(o, { diameter: d, module: m, spacing, overhang, max = Infinity }, foot, hasPost) {
  const out = [], lean = Math.hypot(1, drop(o) / o.l), rows = lines(o.l, m), cols = lines(o.w, m), last = rows.length - 1;
  for (const [s, f, z] of netPosts(o, m, d)) if (!hasPost(s, f)) out.push([[s, f, foot], [s, f, z]]);
  const beams = splitRun(cols, overhang, overhang, overhang, max, 2), spare = overhang + (beams.length > 1 ? d : 0);
  // Chaque panne passe à côté des poteaux ; deux pannes bout à bout passent chacune d'un côté.
  rows.forEach((f, i) => (i === 0 && o.rest !== undefined ? [] : beams).forEach((b, n) => { const at = f + (i === last ? -d : d) * (n % 2 ? -1 : 1), z = topAt(o, at) - (0.5 + 1) * d * lean; out.push([[b.from, at, z], [b.to, at, z]]); }));
  const roof = o.type === 'pitch', count = cells(o.w, m) * (roof ? Math.max(1, Math.round(m / spacing)) : 1); // coin coussins : un seul tissage par case, sans séparation
  const rafters = splitRun(rows, o.rest === undefined ? spare + (roof ? 0.05 : 0) : -o.l / 2 - o.rest + 0.07, spare + (roof ? 0.2 : 0), overhang + d, max / lean);
  for (let k = 0; k <= count; k++) {
    const s = -o.w / 2 + k * o.w / count, post = cols.some(c => Math.abs(c - s) < 0.05);
    rafters.forEach((r, n) => { const odd = n % 2, x = s + (k === 0 ? 1 + odd : k === count ? -1 - odd : post ? (odd ? -1 : 1) : odd) * d; out.push([[x, r.from, topAt(o, r.from) - 0.5 * d * lean], [x, r.to, topAt(o, r.to) - 0.5 * d * lean]]); });
  }
  return out;
}
// Toit collé au pilotis : si une poutre passe déjà le long de son côté haut, il s'appuie dessus au lieu d'en ajouter une.
export function leanOn(o, project, beams, local) {
  if (o.type !== 'pitch') return o;
  const { module: m, diameter: d } = project.settings, lean = Math.hypot(1, drop(o) / o.l), slope = drop(o) / o.l, high = o.z + o.h;
  const covered = (x, y) => project.squares.some(q => q.z > high - 0.6 && x > q.i * m && x < (q.i + 1) * m && y > q.j * m && y < (q.j + 1) * m) || project.surfaces.some(f => (f.type === 'floor' || f.type === 'weave') && f.z > high - 0.6 && x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1);
  for (let i = 0; i < cells(o.w, m); i++) { const [x, y] = local.out(-o.w / 2 + (i + 0.5) * m, -o.l / 2 + m / 2); if (covered(x, y)) return o; }
  const near = beams.map(p => [local.into(p.a), local.into(p.b)]).filter(([a, b]) => Math.abs(a[1] - b[1]) < 0.03 && Math.abs(a[2] - b[2]) < 0.03 && Math.abs(a[1] + o.l / 2) < 0.16 && Math.abs(a[2] - (o.h - 1.5 * d)) < 0.35);
  if (!near.length) return o;
  const at = near[0][0], spots = lines(o.w, m).map((s, i, l) => s + (i === 0 ? d : i === l.length - 1 ? -d : 0)), same = near.filter(([a]) => Math.abs(a[2] - at[2]) < 0.03);
  if (!spots.every(s => same.some(([a, b]) => Math.min(a[0], b[0]) < s - 0.04 && Math.max(a[0], b[0]) > s + 0.04))) return o;
  const front = Math.max(...same.map(([a]) => a[1]));
  return { ...o, rest: front, h: round(at[2] + 1.5 * d * lean + slope * (front + o.l / 2)) };
}
// Centre qui fait tomber les bords sur la grille, en gardant le coin arrière gauche au plus près.
export function onGrid(o, m) {
  const [w, l] = o.dir % 2 ? [o.l, o.w] : [o.w, o.l], fit = (c, size) => round(Math.round((c - size / 2) / m) * m + size / 2);
  return { x: fit(o.x, w), y: fit(o.y, l) };
}
// Nouveau nombre de cases : le coin arrière gauche ne bouge pas.
export function resizeNet(o, key, count, m) {
  const corner = () => { const [w, l] = o.dir % 2 ? [o.l, o.w] : [o.w, o.l]; return [o.x - w / 2, o.y - l / 2, w, l]; }, [x, y] = corner(), slope = o.l && drop(o) / o.l;
  o[key] = round(count * m); if (o.type === 'pitch' && key === 'l') o.fall = round(slope * o.l, 2);
  const [, , w, l] = corner(); o.x = round(x + w / 2); o.y = round(y + l / 2);
}
// Où se pose un toit ou un coin coussins visé à l'étage `work` : juste sous la terrasse s'il y en a une, sinon à cette hauteur ; au-dessus du plancher du dessous pour les coussins.
// Le plancher du dessus peut être dessiné à la main, à quelques centimètres de l'étage choisi. `poles` = perches du modèle : le toit passe sous celles qui portent ce plancher.
export function netAt(project, type, point, work, below, { cols, rows, dir, slope }, cfg, poles = []) {
  const { module: m, diameter: d } = project.settings, o = { type, x: point[0], y: point[1], dir, z: 0, h: work, w: cols * m, l: rows * m };
  const odd = (n, v) => (n % 2 ? (Math.floor(v / m) + 0.5) * m : Math.round(v / m) * m), [nx, ny] = dir % 2 ? [rows, cols] : [cols, rows]; o.x = odd(nx, o.x); o.y = odd(ny, o.y);
  const deck = z => project.squares.some(q => Math.abs(q.z - z) < 0.011 && inside(o, (q.i + 0.5) * m, (q.j + 0.5) * m)) || project.surfaces.some(f => (f.type === 'floor' || f.type === 'weave') && Math.abs(f.z - z) < 0.011 && inside(o, (f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2));
  o.z = below > 0.01 && deck(below) ? below : 0;
  if (type === 'nook') { o.h = round(cfg.prefabs.nook.h + below - o.z, 2); return o; }
  const steep = slope / 100, [w, l] = dir % 2 ? [o.l, o.w] : [o.w, o.l], over = (x0, x1, y0, y1) => Math.min(x1, o.x + w / 2) - Math.max(x0, o.x - w / 2) > 0.3 && Math.min(y1, o.y + l / 2) - Math.max(y0, o.y - l / 2) > 0.3;
  const floors = work > 0.01 ? [...project.squares.filter(q => over(q.i * m, (q.i + 1) * m, q.j * m, (q.j + 1) * m)), ...project.surfaces.filter(f => (f.type === 'floor' || f.type === 'weave') && over(f.x0, f.x1, f.y0, f.y1))].map(f => f.z).filter(z => Math.abs(z - work) < 0.35) : [];
  const floor = Math.min(...floors), beams = poles.filter(p => !p.object && Math.abs(p.a[2] - p.b[2]) < 0.35).map(p => ({ p, z: Math.min(p.a[2], p.b[2]) })).filter(({ p, z }) => z < floor + d && z > floor - 0.45 && [0.1, 0.3, 0.5, 0.7, 0.9].some(t => inside(o, p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t)));
  const top = floors.length ? Math.min(floor - 2 * d, ...beams.map(b => b.z - d / 2)) - 0.05 - steep * (2 * d + 0.1) : work || cfg.prefabs.pitch.h;
  o.h = round(top - o.z, 2); o.fall = round(Math.min(steep * o.l, Math.max(0.05, o.h - 0.4)), 2);
  return o;
}
const inside = (o, x, y) => { const [w, l] = o.dir % 2 ? [o.l, o.w] : [o.w, o.l]; return Math.abs(x - o.x) < w / 2 && Math.abs(y - o.y) < l / 2; };

// Deux toits côte à côte, à la même hauteur et dans le même sens, n'en font qu'un. Le plus récent garde son numéro.
export function mergeRoofs(project) {
  const m = project.settings.module, alike = (a, b) => Math.abs(a - b) < 0.06, across = o => (o.dir % 2 ? 'y' : 'x'), gone = [];
  for (let n = project.objects.length - 1; n > 0; n--) for (let k = n - 1; k >= 0; k--) {
    const p = project.objects[n], q = project.objects[k]; if (p?.type !== 'pitch' || q.type !== 'pitch' || p.dir !== q.dir || !['z', 'h', 'l', 'fall'].every(key => alike(p[key], q[key]))) continue;
    const s = across(p), f = s === 'x' ? 'y' : 'x'; if (!alike(p[f], q[f]) || !alike(Math.abs(p[s] - q[s]), (p.w + q.w) / 2) || p.w + q.w > 12 * m + 0.01) continue;
    const from = Math.min(p[s] - p.w / 2, q[s] - q.w / 2); p.w = round(p.w + q.w); p[s] = round(from + p.w / 2); gone.push(p.id, q.id); project.objects.splice(k, 1); n = project.objects.length; break;
  }
  // Leurs perches ne sont plus les mêmes : les retouches faites à la main sur ces toits ne valent plus.
  if (gone.length && project.overrides) for (const key of Object.keys(project.overrides)) if (gone.some(id => key.startsWith(`o:${id}:`))) delete project.overrides[key];
}
