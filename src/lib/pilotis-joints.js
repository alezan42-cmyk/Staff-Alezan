// Assemblage des perches dessinées à la main : elles se posent à côté des poteaux et les unes sur les autres, comme sur le terrain.
// Le dessin garde l'axe voulu ; le décalage (`nudge`) est recalculé à chaque fois, donc rien ne dérive quand on modifie le plan.
import { closest, distance } from './pilotis.js';

const round = n => { const r = Math.round(n * 1000) / 1000; return r === 0 ? 0 : r; };
const near = (p, q) => Math.abs(p.a[0] - q.a[0]) < 0.06 && Math.abs(p.a[1] - q.a[1]) < 0.06;
const bottom = p => Math.min(p.a[2], p.b[2]), top = p => Math.max(p.a[2], p.b[2]);
const touches = (p, q) => bottom(p) <= top(q) + 0.15 && bottom(q) <= top(p) + 0.15;
export const isUpright = p => Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1]) < 0.03 * distance(p.a, p.b);
// Sens d'une perche couchée, même en légère pente (toit) : 'x', 'y', ou null si elle est trop raide ou en diagonale.
export function lying({ a, b }, maxSlope = 0.6) {
  const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), dz = Math.abs(b[2] - a[2]);
  if (dz > maxSlope * Math.hypot(dx, dy) || Math.max(dx, dy) < 0.05) return null;
  return dy < 0.05 * dx ? 'x' : dx < 0.05 * dy ? 'y' : null;
}
const union = (p, q) => ({ a: [p.a[0], p.a[1], Math.min(bottom(p), bottom(q))], b: [p.b[0], p.b[1], Math.max(top(p), top(q))] });

// Deux poteaux dessinés dans le prolongement l'un de l'autre n'en font qu'un. Le plus récent garde son numéro.
export function mergeUprights(project) {
  for (let n = project.poles.length - 1; n > 0; n--) for (let k = n - 1; k >= 0; k--) {
    const p = project.poles[n], q = project.poles[k];
    if (!p || !isUpright(p) || !isUpright(q) || !near(p, q) || !touches(p, q)) continue;
    Object.assign(p, union(p, q)); project.poles.splice(k, 1); n = project.poles.length; break;
  }
}
// De même entre un poteau dessiné et celui d'un carré : le poteau dessiné reprend toute la hauteur.
export function absorbPosts(built) {
  const out = [...built];
  for (const p of built.filter(x => x.manual && isUpright(x))) { const at = out.findIndex(q => !q.manual && !q.object && !q.joints?.length && isUpright(q) && near(p, q) && touches(p, q)); if (at >= 0) { out[out.indexOf(p)] = { ...p, ...union(p, out[at]) }; out.splice(at, 1); } }
  return out;
}

const toSegment = (v, { a, b }) => { const u = b.map((n, i) => n - a[i]), len = u.reduce((n, x) => n + x * x, 0) || 1, t = Math.min(1, Math.max(0, v.reduce((n, x, i) => n + (x - a[i]) * u[i], 0) / len)); return distance(v, a.map((n, i) => n + u[i] * t)); };
const gap = (p, q) => { const c = closest(p, q); return c ? c[0] : Math.min(toSegment(p.a, q), toSegment(p.b, q), toSegment(q.a, p), toSegment(q.b, p)); };
const shifted = (p, v) => ({ ...p, a: p.a.map((n, i) => n + v[i]), b: p.b.map((n, i) => n + v[i]) });
const apart = (p, q, reach) => [0, 1, 2].some(k => Math.min(p.a[k], p.b[k]) > Math.max(q.a[k], q.b[k]) + reach || Math.min(q.a[k], q.b[k]) > Math.max(p.a[k], p.b[k]) + reach);

// Décale chaque perche dessinée qui en traverse une autre. Couches, comme pour les carrés : les horizontales portent les transversales.
export function settle(built, surfaces, d) {
  const solid = built.filter(p => !p.object), hand = solid.filter(p => p.manual && !isUpright(p)), done = solid.filter(p => !hand.includes(p)), moves = new Map(), wide = 4 * d;
  const crossings = p => { const way = lying(p); return way ? solid.filter(q => { const other = q !== p && lying(q); if (!other || other === way || apart(p, q, d)) return false; const c = closest(p, q); return c && c[0] < 0.9 * d; }) : []; };
  const layers = new Map(hand.map(p => {
    const cross = crossings(p), way = lying(p); if (!cross.length) return [p, 0];
    if (way === 'y') return [p, -0.5];
    // Une horizontale sans poteau ni plancher au-dessus est une perche de tendeurs : elle se pose sur le bout des transversales.
    const mid = p.a.map((v, i) => (v + p.b[i]) / 2), posts = done.some(q => isUpright(q) && !apart(p, q, d) && gap(p, q) < 0.9 * d), deck = surfaces.some(f => (f.type === 'floor' || f.type === 'weave') && Math.abs(f.z - mid[2]) < 0.1 && mid[0] > f.x0 - 0.05 && mid[0] < f.x1 + 0.05 && mid[1] > f.y0 - 0.05 && mid[1] < f.y1 + 0.05);
    return [p, posts || deck ? -1.5 : 0.5];
  }));
  const placed = p => shifted(p, moves.get(p) || [0, 0, (layers.get(p) || 0) * d]);
  for (const p of hand) {
    const z = layers.get(p) * d, len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), n = [-(p.b[1] - p.a[1]) / len, (p.b[0] - p.a[0]) / len], sign = (Math.abs(n[0]) > Math.abs(n[1]) ? n[0] : n[1]) < 0 ? -1 : 1, cross = crossings(p), around = done.filter(q => !apart(p, q, wide));
    let best = null;
    for (const k of [0, 1, -1, 2, -2]) {
      const v = [n[0] * k * d * sign, n[1] * k * d * sign, z], moved = shifted(p, v);
      // Une place où l'on traverse une perche est mauvaise ; une place où il ne reste plus de bout pour le brelage aussi, mais moins.
      const cost = 10 * around.filter(q => gap(moved, q) < 0.95 * d).length + 3 * cross.filter(q => { const o = placed(q), c = closest(moved, o); return !c || Math.min(c[2], 1 - c[2]) * distance(p.a, p.b) < 0.04 || Math.min(c[3], 1 - c[3]) * distance(q.a, q.b) < 0.04; }).length + Math.abs(k) * 0.1;
      if (!best || cost < best.cost - 1e-9) best = { cost, v };
      if (cost === 0) break;
    }
    moves.set(p, best.v); done.push(shifted(p, best.v));
  }
  return built.map(p => { const v = moves.get(p); return v?.some(n => Math.abs(n) > 1e-6) ? { ...shifted(p, v), nudge: v.map(round) } : p; });
}

// Structure de tendeurs pour une tente posée sur une structure dessinée à la main : les transversales des poteaux s'avancent, une perche se pose au bout.
export function addRails(project, f, nextId) {
  const { tensionReach: reach, overhang: o } = project.settings, k = f.axis === 'x' ? 0 : 1, way = k ? 'x' : 'y', [a0, a1, b0, b1] = k ? [f.y0, f.y1, f.x0, f.x1] : [f.x0, f.x1, f.y0, f.y1], posts = project.poles.filter(isUpright); let added = 0;
  for (const [b, s] of [[b0, -1], [b1, 1]]) {
    const w = b + s * reach, ends = p => (s * p.b[1 - k] > s * p.a[1 - k] ? 'b' : 'a');
    if (project.poles.some(p => lying(p) === (k ? 'y' : 'x') && Math.abs(p.a[2] - f.z) < 0.35 && s * (p.a[1 - k] - b) > 0.4 && s * (p.a[1 - k] - b) < 1.6 && Math.min(p.a[k], p.b[k]) < a0 + 1.1 && Math.max(p.a[k], p.b[k]) > a1 - 1.1)) continue;
    const arms = project.poles.filter(p => lying(p) === way && Math.abs(p.a[2] - f.z) < 0.35 && Math.abs(p.b[2] - p.a[2]) < 0.1 && p.a[k] > a0 - 0.15 && p.a[k] < a1 + 0.15 && s * (p[ends(p)][1 - k] - b) > -0.35 && posts.some(q => Math.abs(q.a[k] - p.a[k]) < 0.2 && Math.abs(q.a[1 - k] - b) < 0.35));
    if (arms.length < 2) continue;
    for (const p of arms) { const end = ends(p); if (s * (p[end][1 - k] - w) < o) p[end][1 - k] = round(w + s * o); }
    const at = v => (k ? [w, v, f.z] : [v, w, f.z]), along = arms.map(p => p.a[k]); project.poles.push({ id: nextId(project), a: at(round(Math.min(...along) - o)), b: at(round(Math.max(...along) + o)) }); added++;
  }
  return added;
}
