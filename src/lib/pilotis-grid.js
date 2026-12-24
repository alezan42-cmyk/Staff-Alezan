// Grille de construction : l'agrandir, la réduire et la placer sans toucher à ce qui est déjà construit.
// Les cases se comptent depuis le coin arrière gauche : ajouter une case à gauche ou à l'arrière décale donc tout le projet d'autant.
import { PILOTIS } from '../config/pilotis.config.js';
import { moveKey } from './pilotis-merge.js';
import { isBig } from './pilotis-camp.js';

const round = n => { const r = Math.round(n * 1000) / 1000; return r === 0 ? 0 : r; };
// Cases occupées : les carrés, et les poteaux dessinés à la main.
export function usedCells(p) {
  const m = p.settings.module, up = p.poles.filter(o => Math.abs(o.a[0] - o.b[0]) < 0.03 && Math.abs(o.a[1] - o.b[1]) < 0.03), clamp = (v, max) => Math.min(max, Math.max(0, v));
  const is = p.squares.flatMap(q => [q.i, q.i + 1]).concat(up.map(o => clamp(o.a[0] / m, p.cols))), js = p.squares.flatMap(q => [q.j, q.j + 1]).concat(up.map(o => clamp(o.a[1] / m, p.rows)));
  if (!is.length) return null;
  const span = list => { const from = Math.floor(Math.min(...list) + 1e-6); return [from, Math.max(1, Math.ceil(Math.max(...list) - 1e-6) - from)]; }, [i, cols] = span(is), [j, rows] = span(js);
  return { i: Math.min(i, p.cols - 1), j: Math.min(j, p.rows - 1), cols, rows };
}
export const SIDES = { left: 'Gauche', right: 'Droite', back: 'Arrière', front: 'Avant' };
const slide = (o, dx, dy) => { o.x = round(o.x + dx); o.y = round(o.y + dy); };
const slideSheet = (f, dx, dy) => { f.x0 = round(f.x0 + dx); f.x1 = round(f.x1 + dx); f.y0 = round(f.y0 + dy); f.y1 = round(f.y1 + dy); };

function shiftAll(p, di, dj) {
  if (!di && !dj) return;
  const m = p.settings.module, dx = di * m, dy = dj * m, same = { get: id => id };
  p.squares.forEach(q => { q.i += di; q.j += dj; });
  for (const o of p.poles) { o.a = [round(o.a[0] + dx), round(o.a[1] + dy), o.a[2]]; o.b = [round(o.b[0] + dx), round(o.b[1] + dy), o.b[2]]; }
  for (const o of [...p.objects, ...p.vehicles, ...p.people, ...p.zones]) slide(o, dx, dy);
  p.surfaces.forEach(f => slideSheet(f, dx, dy));
  p.overrides = Object.fromEntries(Object.entries(p.overrides).map(([k, o]) => [moveKey(k, di, dj, m, same), o]));
}
// Combien de cases on peut encore ajouter ou enlever d'un côté : on s'arrête à ce qui est construit.
export function gridRoom(p, side, cfg = PILOTIS) {
  const wide = side === 'left' || side === 'right', size = wide ? p.cols : p.rows, used = usedCells(p);
  const free = !used ? size - 1 : { left: used.i, right: p.cols - used.i - used.cols, back: used.j, front: p.rows - used.j - used.rows }[side];
  return { less: Math.max(0, free), more: Math.max(0, cfg.maxGrid - size) };
}
// n cases en plus (ou en moins) d'un côté. Rend le nombre réellement appliqué.
export function resizeGrid(p, side, n, cfg = PILOTIS) {
  const { less, more } = gridRoom(p, side, cfg), k = Math.max(-less, Math.min(more, Math.round(n))) || 0, wide = side === 'left' || side === 'right', first = side === 'left' || side === 'back';
  if (!k) return 0;
  if (wide) p.cols += k; else p.rows += k;
  if (first) shiftAll(p, wide ? k : 0, wide ? 0 : k);
  // La place du terrain se compte depuis le milieu de la grille : on compense, pour qu'il ne bouge pas.
  if (p.terrain) { const axis = wide ? 'x' : 'y'; p.terrain[axis] = round(p.terrain[axis] + (first ? 1 : -1) * k * p.settings.module / 2); }
  return k;
}
// Agrandit juste assez pour contenir ces cases. Rend le décalage [di, dj] de l'ancien contenu, ou null si c'est trop grand.
export function growTo(p, i0, j0, i1 = i0, j1 = j0, cfg = PILOTIS) {
  const need = { left: Math.max(0, -i0), right: Math.max(0, i1 + 1 - p.cols), back: Math.max(0, -j0), front: Math.max(0, j1 + 1 - p.rows) };
  if (p.cols + need.left + need.right > cfg.maxGrid || p.rows + need.back + need.front > cfg.maxGrid) return null;
  for (const side of Object.keys(need)) resizeGrid(p, side, need[side], cfg);
  return [need.left, need.back];
}
export const nearGrid = (p, i, j, cfg = PILOTIS) => i >= -cfg.gridReach && j >= -cfg.gridReach && i < p.cols + cfg.gridReach && j < p.rows + cfg.gridReach;
export function trimGrid(p) { if (!usedCells(p)) return [0, 0]; const cut = Object.fromEntries(Object.keys(SIDES).map(s => [s, resizeGrid(p, s, -gridRoom(p, s).less)])); return [cut.left, cut.back]; }

// ── Place du pilotis sur le terrain ──
// Le pilotis garde ses coordonnées : c'est ce qui l'entoure (terrain, zones, feuillées, grandes tentes, véhicules) qui glisse.
const around = p => [...p.zones, ...p.vehicles, ...p.objects.filter(o => o.type === 'latrine')];
export const hasCamp = p => Boolean(p.terrain || around(p).length || p.surfaces.some(isBig));
export function slideCamp(p, dx, dy) {
  if (p.terrain) slide(p.terrain, dx, dy);
  around(p).forEach(o => slide(o, dx, dy)); p.surfaces.filter(isBig).forEach(f => slideSheet(f, dx, dy));
}
// Milieu du pilotis, ou de la grille tant qu'elle est vide.
export function gridCenter(p) { const u = usedCells(p) || { i: 0, j: 0, cols: p.cols, rows: p.rows }, m = p.settings.module; return [(u.i + u.cols / 2) * m, (u.j + u.rows / 2) * m]; }
// Tourne le terrain autour du pilotis, qui reste donc au même endroit de la prairie.
export function turnTerrain(p, angle) {
  const t = p.terrain, a = (angle - t.angle) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = p.settings.module, [px, py] = gridCenter(p), mx = p.cols * m / 2, my = p.rows * m / 2, x = mx + t.x - px, y = my + t.y - py;
  t.x = round(px + x * c - y * s - mx); t.y = round(py + x * s + y * c - my); t.angle = angle;
}
// Un nouveau pilotis garde le terrain et le camp déjà placés autour.
export function keepCamp(from, to) {
  const dx = (to.cols * to.settings.module - from.cols * from.settings.module) / 2, dy = (to.rows * to.settings.module - from.rows * from.settings.module) / 2, copy = JSON.parse(JSON.stringify({ terrain: from.terrain, zones: from.zones, vehicles: from.vehicles }));
  [...copy.zones, ...copy.vehicles].forEach(o => slide(o, dx, dy));
  return { ...to, ...copy };
}
