// Personnages à l'échelle : ils montrent la taille du pilotis et ne comptent ni dans les perches ni dans la découpe.
// Tailles : `people` dans src/config/pilotis.config.js. Un personnage : { id, type, x, y, z, dir, h, color } ; z = sol ou plancher où il est debout.
import { PILOTIS } from '../config/pilotis.config.js';
import { roofAt } from './pilotis-camp.js';
import { heightAt } from './pilotis-walls.js';

const round = n => Math.round(n * 1000) / 1000;
const kindOf = (type, cfg) => cfg.people.find(p => p.id === type);
export const personName = (p, cfg = PILOTIS) => kindOf(p.type, cfg)?.name || 'Personne';
export const sizeText = h => `${Math.floor(round(h) + 1e-6)} m ${String(Math.round((h % 1) * 100)).padStart(2, '0')}`;
export const peopleOf = (project, ground = null, cfg = PILOTIS) => (project.people || []).map(p => ({ ...p, key: `h:${p.id}`, z: p.z < 0.01 && ground ? round(ground(p.x, p.y)) : p.z, label: `${personName(p, cfg)} ${sizeText(p.h)}` }));
const under = (f, x, y) => x > Math.min(f.x0, f.x1) - 0.01 && x < Math.max(f.x0, f.x1) + 0.01 && y > Math.min(f.y0, f.y1) - 0.01 && y < Math.max(f.y0, f.y1) + 0.01;

// Debout sur le plancher visé, ou sur ce qu'il y a de plus haut en dessous.
export function personAt(project, model, type, x, y, work, dir = 0, cfg = PILOTIS) {
  const kind = kindOf(type, cfg), m = project.settings.module, decks = [0, ...project.squares.filter(q => x >= q.i * m && x <= (q.i + 1) * m && y >= q.j * m && y <= (q.j + 1) * m).map(q => q.z),
    ...model.surfaces.filter(f => (f.type === 'floor' || f.type === 'weave') && (!f.object || f.object === 'nook') && under(f, x, y)).map(f => f.z)];
  return { type, x: round(x), y: round(y), z: Math.max(...decks.filter(z => z < work + 0.05)), dir, h: kind.h, color: kind.color };
}
// Place entre sa tête et ce qui se trouve au-dessus (perche, plancher, bâche, tente). Négatif = il se cogne ; null = rien au-dessus.
export function headroom(model, p, d = 0.1) {
  const from = p.z + p.h * 0.6, over = [];
  for (const q of model.poles) {
    const n = Math.max(1, Math.ceil(q.length / 0.1)); if (q.direction === 'vertical') continue;
    for (let i = 0; i <= n; i++) { const [x, y, z] = q.a.map((v, k) => v + (q.b[k] - v) * i / n); if (z > from && Math.hypot(x - p.x, y - p.y) < 0.2) over.push(z - d / 2); }
  }
  for (const f of model.surfaces) {
    if (f.type === 'wall' || f.type === 'pit' || !under(f, p.x, p.y)) continue;
    const z = f.type === 'tent' ? roofAt(f, p.x, p.y) : f.type === 'slope' || f.type === 'roof' ? heightAt(f, p.x, p.y) : f.z; if (z !== null && z > from) over.push(z);
  }
  return over.length ? round(Math.min(...over) - p.z - p.h) : null;
}
