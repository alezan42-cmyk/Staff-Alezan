// Limites de la page des scouts : `scoutLimits` dans src/config/pilotis.config.js.
// Une avancée = une case construite (plancher, terrasse, toit ou coin coussins) hors du pilotis de base.
const inside = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.3;

export function sizeOf(project, limits) {
  const m = project.settings.module, cells = new Map(), add = (i, j) => cells.set(`${i},${j}`, [i, j]), levels = [], level = z => { if (!levels.some(v => Math.abs(v - z) < 0.6)) levels.push(z); };
  const cover = (x0, x1, y0, y1) => { for (let i = Math.floor(x0 / m); i <= Math.floor(x1 / m); i++) for (let j = Math.floor(y0 / m); j <= Math.floor(y1 / m); j++) if (inside(x0, x1, i * m, (i + 1) * m) && inside(y0, y1, j * m, (j + 1) * m)) add(i, j); };
  for (const q of [...project.squares].sort((a, b) => a.z - b.z)) { add(q.i, q.j); level(q.z); }
  for (const f of project.surfaces) if ((f.type === 'floor' || f.type === 'weave') && f.z > 0.3) { cover(f.x0, f.x1, f.y0, f.y1); level(f.z); }
  for (const o of project.objects) if (o.type === 'pitch' || o.type === 'nook') { const [w, l] = o.dir % 2 ? [o.l, o.w] : [o.w, o.l]; cover(o.x - w / 2, o.x + w / 2, o.y - l / 2, o.y + l / 2); }
  const all = [...cells.values()], [cw, cl] = limits.core;
  const core = Math.max(0, ...all.flatMap(([i, j]) => Array.from({ length: cw * cl }, (_, n) => { const a = i - n % cw, b = j - Math.floor(n / cw); return all.filter(([x, y]) => x >= a && x < a + cw && y >= b && y < b + cl).length; })));
  return { floors: levels.length, extras: all.length - core };
}
const count = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export const limitText = (limits, module) => `un pilotis de ${limits.core[0] * module} × ${limits.core[1] * module} m, ${count(limits.floors, 'étage', 'étages')} et ${count(limits.extras, 'avancée', 'avancées')} de ${module} × ${module} m au maximum`;
// Raison du refus quand un changement dépasse les limites, ou null. Un projet déjà trop grand peut encore être réduit.
export function refusal(before, after, limits) {
  const was = sizeOf(before, limits), now = sizeOf(after, limits), m = after.settings.module;
  if (now.floors > Math.max(limits.floors, was.floors)) return `Pas possible : ${count(limits.floors, 'seul étage', 'étages')} au maximum.`;
  if (now.extras > Math.max(limits.extras, was.extras)) return `Pas possible : ${count(limits.extras, 'avancée', 'avancées')} de ${m} × ${m} m au maximum autour du pilotis de ${limits.core[0] * m} × ${limits.core[1] * m} m. Retires-en une d’abord.`;
  return null;
}
