// Pose un modèle entier dans un autre (plusieurs pilotis sur le même terrain).
import { PILOTIS } from '../config/pilotis.config.js';
import { nextId, pruneOverrides, squareKey } from './pilotis.js';

const round = n => { const r = Math.round(n * 1000) / 1000; return r === 0 ? 0 : r; };
// Emprise des carrés, en cases.
export function modelSize(project) {
  if (!project.squares.length) return null;
  const is = project.squares.map(q => q.i), js = project.squares.map(q => q.j), i = Math.min(...is), j = Math.min(...js);
  return { i, j, cols: Math.max(...is) - i + 1, rows: Math.max(...js) - j + 1 };
}
// Le nom interne d'une perche contient sa case : il suit le déplacement, pour garder les retouches faites à la main.
export function moveKey(key, di, dj, m, ids) {
  const p = key.split(':'), pair = (s, d, sep) => s.split(sep).map(Number).map((n, k) => n + (Array.isArray(d) ? d[k] : d)).join(sep), add = (s, d) => String(round(Number(s) + d));
  if (p[0] === 'o') { p[1] = ids.get(Number(p[1])); return p[1] === undefined ? null : p.join(':'); }
  if (p[1] === 'V' || p[1] === 'S') p[2] = pair(p[2], [di, dj], ',');
  else if ('HTIJ'.includes(p[1])) { const row = p[1] === 'H' || p[1] === 'J'; p[3] = add(p[3], row ? dj : di); p[p.length - 1] = pair(p[p.length - 1], row ? di : dj, '-'); }
  else if (p[1] === 'R') { const x = p[3] === 'x'; p[5] = add(p[5], (x ? dj : di) * m); p[6] = pair(p[6], x ? di : dj, '-'); }
  return p.join(':');
}
// i, j : case où arrive le coin arrière gauche du modèle ajouté. Rend un message si c'est impossible, sinon null.
export function mergeModel(target, source, i, j, cfg = PILOTIS) {
  const size = modelSize(source), m = target.settings.module;
  if (!size) return 'Ce modèle ne contient aucun carré.';
  if (Math.abs(source.settings.module - m) > 0.001) return 'Ce modèle utilise des carrés d’une autre taille.';
  if (i < 0 || j < 0 || i + size.cols > cfg.maxGrid || j + size.rows > cfg.maxGrid) return 'Pas assez de place ici : la grille est au maximum, pose le modèle ailleurs.';
  const di = i - size.i, dj = j - size.j, dx = di * m, dy = dj * m, taken = new Set(target.squares.map(squareKey)), squares = source.squares.map(q => ({ ...q, i: q.i + di, j: q.j + dj }));
  if (squares.some(q => taken.has(squareKey(q)))) return 'Il y a déjà un pilotis à cet endroit.';
  target.cols = Math.max(target.cols, i + size.cols); target.rows = Math.max(target.rows, j + size.rows);
  target.squares.push(...squares); target.floors = [...new Set([...target.floors, ...source.floors])].sort((a, b) => a - b);
  let id = nextId(target); const ids = new Map(), fresh = old => { ids.set(old, id); return id++; }, at = p => [round(p[0] + dx), round(p[1] + dy), p[2]];
  for (const p of source.poles) target.poles.push({ ...p, id: fresh(p.id), a: at(p.a), b: at(p.b) });
  for (const o of source.objects) target.objects.push({ ...o, id: fresh(o.id), x: round(o.x + dx), y: round(o.y + dy) });
  for (const f of source.surfaces) target.surfaces.push({ ...f, id: fresh(f.id), x0: round(f.x0 + dx), x1: round(f.x1 + dx), y0: round(f.y0 + dy), y1: round(f.y1 + dy) });
  for (const k of ['vehicles', 'people']) for (const v of source[k] || []) target[k].push({ ...v, id: fresh(v.id), x: round(v.x + dx), y: round(v.y + dy) });
  for (const z of source.zones || []) target.zones.push({ ...z, id: fresh(z.id), x: round(z.x + dx), y: round(z.y + dy) });
  for (const [key, o] of Object.entries(source.overrides)) { const k = moveKey(key, di, dj, m, ids); if (k) target.overrides[k] = JSON.parse(JSON.stringify(o)); }
  pruneOverrides(target);
  return null;
}
