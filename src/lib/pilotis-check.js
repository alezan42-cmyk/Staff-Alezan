// Contrôle de cohérence du pilotis : tout doit être porté jusqu'au sol. Rien ne calcule la résistance du bois.
import { PILOTIS } from '../config/pilotis.config.js';

const horizontal = p => p.direction !== 'vertical';
// Point le plus bas, compté depuis le sol à cet endroit.
const low = p => Math.min(p.a[2], p.b[2]) - (p.lift || 0);
const flat = p => p.direction === 'x' || p.direction === 'y';

// contacts : [{ i, j, at: [position 0-1 sur i, position 0-1 sur j] }] (indices dans poles).
export function checkStructure({ poles, surfaces, contacts, project }, cfg = PILOTIS) {
  const m = project.settings.module, links = poles.map(() => []);
  for (const c of contacts) { links[c.i].push([c.j, c.at[0]]); links[c.j].push([c.i, c.at[1]]); }
  const carried = new Set(), queue = [], start = n => { if (!carried.has(n)) { carried.add(n); queue.push(n); } };
  const spread = () => { while (queue.length) for (const [n] of links[queue.pop()]) start(n); };
  poles.forEach((p, n) => { if (low(p) <= 0.05) start(n); });
  spread();

  // Un plancher ou un lit tient s'il a une perche portée près de deux bords opposés.
  const holdsEdge = (f, axis, at) => poles.some((p, n) => {
    if (!carried.has(n) || !flat(p)) return false;
    const top = p.a[2], along = 1 - axis, lo = [f.x0, f.y0][along], hi = [f.x1, f.y1][along];
    if (top > f.z + 0.03 || top < f.z - 0.3 || p.direction !== (along === 0 ? 'x' : 'y')) return false;
    return Math.abs(p.a[axis] - at) <= 0.26 && Math.min(p.a[along], p.b[along]) <= lo + 0.3 && Math.max(p.a[along], p.b[along]) >= hi - 0.3;
  });
  // Bord long porté par plusieurs perches bout à bout : on teste carré par carré.
  const holds = f => { const parts = (lo, hi) => { const n = Math.max(1, Math.round((hi - lo) / m)); return Array.from({ length: n }, (_, k) => [lo + (hi - lo) * k / n, lo + (hi - lo) * (k + 1) / n]); };
    const byRows = parts(f.x0, f.x1).every(([a, b]) => [f.y0, f.y1].every(at => holdsEdge({ ...f, x0: a, x1: b }, 1, at))), byColumns = parts(f.y0, f.y1).every(([a, b]) => [f.x0, f.x1].every(at => holdsEdge({ ...f, y0: a, y1: b }, 0, at)));
    // Un lit se tisse entre ses deux longs côtés.
    return f.type === 'weave' ? (f.x1 - f.x0 <= f.y1 - f.y0 + 0.01 ? byColumns : byRows) : byRows || byColumns; };
  const own = surfaces.filter(f => !f.object), decks = own.filter(f => f.type === 'floor' || f.type === 'weave'), loose = new Set(decks.filter(f => f.z > 0.05 && !holds(f)).map(f => f.key));
  // Un meuble peut être posé sur un plancher qui tient.
  const boards = decks.filter(f => f.type === 'floor' && !loose.has(f.key));
  poles.forEach((p, n) => { const foot = p.a[2] < p.b[2] ? p.a : p.b; if (p.object && !carried.has(n) && !flat(p) && boards.some(f => foot[2] <= f.z + 0.05 && foot[2] >= f.z - 0.5 && foot[0] > f.x0 - 0.05 && foot[0] < f.x1 + 0.05 && foot[1] > f.y0 - 0.05 && foot[1] < f.y1 + 0.05)) start(n); });
  spread();

  const flying = poles.filter((p, n) => !carried.has(n)), single = [], long = [];
  poles.forEach((p, n) => {
    if (!horizontal(p) || !carried.has(n) || low(p) <= 0.05) return;
    const at = links[n].filter(([k]) => carried.has(k)).map(x => x[1] * p.length), lo = Math.min(...at), hi = Math.max(...at);
    if (hi - lo < Math.min(0.25, p.length / 3)) single.push(p); else if (Math.max(lo, p.length - hi) > cfg.maxCantilever + 1e-6) long.push(p);
  });
  // Une échelle doit s'appuyer sur autre chose qu'elle-même.
  const leaning = new Set(contacts.filter(c => poles[c.i].objectId !== poles[c.j].objectId).flatMap(c => [poles[c.i], poles[c.j]]).filter(p => p.object === 'ladder').map(p => p.objectId));
  const ladders = project.objects.filter(o => o.type === 'ladder' && !leaning.has(o.id) && poles.some(p => p.objectId === o.id));
  const onDeck = (x, y, z) => project.squares.some(q => Math.abs(q.z - z) < 0.011 && x > q.i * m - 0.05 && x < (q.i + 1) * m + 0.05 && y > q.j * m - 0.05 && y < (q.j + 1) * m + 0.05) || decks.some(f => !loose.has(f.key) && Math.abs(f.z - z) < 0.011 && x > f.x0 - 0.05 && x < f.x1 + 0.05 && y > f.y0 - 0.05 && y < f.y1 + 0.05);
  const tents = own.filter(f => f.type === 'tent' && !(f.posts > 0) && f.z > 0.01 && [f.x0 + 0.1, f.x1 - 0.1].some(x => [f.y0 + 0.1, f.y1 - 0.1].some(y => !onDeck(x, y, f.z))));
  const name = list => list.slice(0, 12).map(p => p.label).join(', ') + (list.length > 12 ? '…' : '');
  const problems = [];
  if (flying.length) problems.push(`Ne tient à rien : ${name(flying)}. Accroche ${flying.length > 1 ? 'ces perches' : 'cette perche'} à un poteau ou à une perche portée.`);
  if (single.length) problems.push(`Tenue par un seul point : ${name(single)}. Il faut deux brelages écartés.${single.some(p => p.direction === 'oblique') ? ' Pour une pente, ajoute une perche à la bonne hauteur sous le côté qui ne repose sur rien.' : ''}`);
  if (long.length) problems.push(`Dépasse trop sans appui : ${name(long)}.`);
  if (loose.size) problems.push(`Pas porté sur deux bords opposés : ${name(decks.filter(f => loose.has(f.key)))}.`);
  if (tents.length) problems.push(`${name(tents)} dépasse du plancher.`);
  if (ladders.length) problems.push(`${ladders.length > 1 ? 'Des échelles ne s’appuient' : 'Une échelle ne s’appuie'} sur aucune perche en haut.`);
  return { problems, flying: new Set([...flying, ...single].map(p => p.key).concat([...loose], tents.map(f => f.key))) };
}
