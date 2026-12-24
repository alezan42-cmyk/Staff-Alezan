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

// Un poteau trop court monte jusqu'à la perche dessinée (ou mise en pente) qui passe juste au-dessus de lui.
export function raisePosts(built, d, reach) {
  const lines = built.filter(p => !p.object && (p.manual || p.edited) && lies(p));
  return built.map(p => {
    if (p.object || p.joints?.length || !isUpright(p)) return p;
    const high = p.a[2] < p.b[2] ? 'b' : 'a', needs = lines.map(q => { const t = along(q, p.a); return t < 0 || t > 1 || Math.hypot(p.a[0] - at(q, t)[0], p.a[1] - at(q, t)[1]) > 1.2 * d ? 0 : at(q, t)[2] + 1.5 * d; }).filter(z => z > p[high][2] && z <= p[high][2] + reach);
    return needs.length ? { ...p, [high]: [p[high][0], p[high][1], round(Math.max(...needs))] } : p;
  });
}

const toSegment = (v, { a, b }) => { const u = b.map((n, i) => n - a[i]), len = u.reduce((n, x) => n + x * x, 0) || 1, t = Math.min(1, Math.max(0, v.reduce((n, x, i) => n + (x - a[i]) * u[i], 0) / len)); return distance(v, a.map((n, i) => n + u[i] * t)); };
const gap = (p, q) => { const c = closest(p, q); return c ? c[0] : Math.min(toSegment(p.a, q), toSegment(p.b, q), toSegment(q.a, p), toSegment(q.b, p)); };
const shifted = (p, da, db = da) => ({ ...p, a: p.a.map((n, i) => n + da[i]), b: p.b.map((n, i) => n + db[i]) });
const apart = (p, q, reach) => [0, 1, 2].some(k => Math.min(p.a[k], p.b[k]) > Math.max(q.a[k], q.b[k]) + reach || Math.min(q.a[k], q.b[k]) > Math.max(p.a[k], p.b[k]) + reach);
const run = p => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
// Perche couchée, à plat ou en pente, dans n'importe quelle direction.
const lies = p => run(p) > 0.05 && Math.abs(p.b[2] - p.a[2]) <= 0.8 * run(p);
const slopes = p => Math.abs(p.b[2] - p.a[2]) > 0.03 * run(p);
const at = (p, t) => p.a.map((n, i) => n + (p.b[i] - n) * t);
const along = (p, v) => ((v[0] - p.a[0]) * (p.b[0] - p.a[0]) + (v[1] - p.a[1]) * (p.b[1] - p.a[1])) / run(p) ** 2;
// Croisement vu de dessus : position 0-1 sur chaque perche, ou null. `rise` = écart en hauteur qui les fait juste se toucher, pour un diamètre de 1.
function crossing(p, q, loose = false) {
  const u = p.b.map((n, i) => n - p.a[i]), v = q.b.map((n, i) => n - q.a[i]), det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < 0.2 * run(p) * run(q)) return null;
  const w = [q.a[0] - p.a[0], q.a[1] - p.a[1]], t = (w[0] * v[1] - w[1] * v[0]) / det, s = (w[0] * u[1] - w[1] * u[0]) / det;
  if (!loose && (t < 0 || t > 1 || s < 0 || s > 1)) return null;
  return { t, s, rise: Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], det) / Math.abs(det) };
}

// Range chaque perche dessinée : d'abord à côté des poteaux, puis posée sur celles qui la portent. Une perche en pente repose vraiment sur ses pannes.
// Une perche de carré mise en pente se pose aussi sur les autres, sans changer de côté.
export function settle(built, surfaces, d) {
  const solid = built.filter(p => !p.object), hand = solid.filter(p => (p.manual && !isUpright(p)) || (p.edited && lies(p) && slopes(p))), fixed = solid.filter(p => !hand.includes(p)), uprights = fixed.filter(isUpright), now = new Map(solid.map(p => [p, p]));
  const NEAR = 1.75 * d, meets = new Map(hand.map(p => [p, lies(p) ? solid.flatMap(q => { if (q === p || !lies(q)) return []; const c = crossing(p, q); return c && Math.abs(at(p, c.t)[2] - at(q, c.s)[2]) <= NEAR ? [q] : []; }) : []]));

  // 1. À côté des poteaux et des perches de la même file, en gardant de quoi brêler à chaque bout.
  const done = [...fixed];
  for (const p of hand.filter(x => x.manual)) {
    const len = run(p) || 1, n = [-(p.b[1] - p.a[1]) / len, (p.b[0] - p.a[0]) / len], sign = (Math.abs(n[0]) > Math.abs(n[1]) ? n[0] : n[1]) < 0 ? -1 : 1, flat = lies(p), mine = meets.get(p), beside = done.filter(q => !mine.includes(q) && !(flat && lies(q) && crossing(p, q))).map(q => now.get(q)).filter(q => !apart(p, q, 4 * d)), held = uprights.filter(q => gap(p, q) < 0.9 * d);
    let best = null;
    for (const k of [0, 1, -1, 2, -2]) {
      const v = [n[0] * k * d * sign, n[1] * k * d * sign, 0], moved = shifted(p, v);
      const lost = meets.get(p).filter(q => { const o = now.get(q), c = crossing(moved, o); return !c || Math.min(c.t, 1 - c.t) * run(p) < 0.04 || Math.min(c.s, 1 - c.s) * run(o) < 0.04; }).length + held.filter(q => gap(moved, q) > 1.25 * d).length;
      const cost = 10 * beside.filter(q => gap(moved, q) < 0.95 * d).length + 3 * lost + Math.abs(k) * 0.1;
      if (!best || cost < best.cost - 1e-9) best = { cost, moved };
      if (cost === 0) break;
    }
    now.set(p, best.moved); done.push(p);
  }
  // Une perche écartée du poteau peut passer juste au-delà du bout d'une autre : celle-ci s'allonge de quelques centimètres pour garder son brelage.
  for (const p of hand.filter(x => x.manual)) for (const q of meets.get(p)) {
    const me = now.get(p), c = crossing(me, now.get(q), true), len = run(me), spare = 0.08 / len, most = 2.5 * d / len; if (!c) continue;
    if (c.t < spare && c.t > -most) now.set(p, { ...me, a: at(me, c.t - spare) }); else if (c.t > 1 - spare && c.t < 1 + most) now.set(p, { ...me, b: at(me, c.t + spare) });
  }

  // 2. Qui porte qui : 0 et 1 = horizontales puis transversales d'un plancher, 2 = chevrons, 3 = perche posée par-dessus (tendeurs, lattes de toit).
  const ranks = new Map(), rank = p => {
    if (ranks.has(p)) return ranks.get(p);
    const way = lying(p), post = uprights.some(q => gap(p, q) < 1.3 * d), mid = at(p, 0.5), touching = meets.get(p) || [];
    const deck = () => surfaces.some(f => (f.type === 'floor' || f.type === 'weave') && Math.abs(f.z - mid[2]) < 0.2 && mid[0] > f.x0 - 0.05 && mid[0] < f.x1 + 0.05 && mid[1] > f.y0 - 0.05 && mid[1] < f.y1 + 0.05);
    const r = slopes(p) ? 2 : !post && hand.includes(p) && touching.some(slopes) ? 3 : way === 'x' ? (post || !hand.includes(p) || deck() ? 0 : 3) : way === 'y' ? 1 : 1.5;
    ranks.set(p, r); return r;
  };
  const order = hand.filter(lies).sort((p, q) => rank(p) - rank(q));
  for (const p of order) {
    const me = now.get(p), r = rank(p), under = meets.get(p).filter(q => rank(q) < r || (rank(q) === r && r >= 1.5 && order.indexOf(q) < order.indexOf(p) && order.includes(q))), over = meets.get(p).filter(q => rank(q) > r && rank(q) < 2);
    // Plancher : le dessus des transversales arrive à la hauteur dessinée, les horizontales passent juste dessous.
    if (r < 2) { const dz = r === 0 ? (over.length ? -1.5 : 0) : under.length || over.length ? -0.5 : 0; if (dz) now.set(p, shifted(me, [0, 0, dz * d])); if (r < 1.5) continue; }
    const line = now.get(p), lifts = under.flatMap(q => { const c = crossing(line, now.get(q)); return c ? [{ t: c.t, up: at(now.get(q), c.s)[2] + c.rise * d - at(line, c.t)[2] }] : []; }).sort((x, y) => x.t - y.t);
    if (!lifts.length) continue;
    const first = lifts[0], last = lifts[lifts.length - 1]; let za = Math.max(...lifts.map(l => l.up)), zb = za;
    // Portée à deux endroits écartés : elle prend exactement la pente de ses appuis, si ce n'est qu'un ajustement.
    if (last.t - first.t > 0.25 && Math.abs(last.up - first.up) < 1.2 * d) { const k = (last.up - first.up) / (last.t - first.t), up = t => first.up + k * (t - first.t), more = Math.max(0, ...lifts.map(l => l.up - up(l.t))); za = up(0) + more; zb = up(1) + more; }
    now.set(p, shifted(line, [0, 0, za], [0, 0, zb]));
  }
  return built.map(p => { const q = now.get(p); if (!q || q === p) return p; const nudge = { a: q.a.map((n, i) => round(n - p.a[i])), b: q.b.map((n, i) => round(n - p.b[i])) }; return [...nudge.a, ...nudge.b].some(n => Math.abs(n) > 1e-6) ? { ...p, a: q.a, b: q.b, nudge } : p; });
}
// Les meubles sont faits de perches plus fines.
const thick = p => (p.object && !p.heavy ? 0.75 : 1);
// Distance entre deux perches, moins ce qu'il faut pour qu'elles se touchent sans se traverser. Négatif = elles se traversent.
export function clearance(p, q, d) {
  const g = gap(p, q); if (g > d) return g - d;
  // Une perche posée debout sur (ou butée contre) une autre s'arrête à sa surface.
  const butts = (u, v) => ['a', 'b'].some(k => { const e = u[k], o = u[k === 'a' ? 'b' : 'a'], c = closest({ a: e, b: e.map((n, i) => n + (e[i] - o[i]) / distance(e, o) * 2 * d) }, v); return c && toSegment(e, v) <= g + 1e-6 && c[0] < 0.02 && c[2] * 2 * d >= 0.45 * d; });
  return butts(p, q) || butts(q, p) ? 0 : g - 0.9 * d * (thick(p) + thick(q)) / 2;
}
const sameJoint = (p, q) => p.splint || q.splint || (p.joints?.length && q.joints?.length);
export const crossingPairs = (poles, d) => poles.flatMap((p, i) => poles.slice(i + 1).filter(q => !apart(p, q, d) && !sameJoint(p, q) && clearance(p, q, d) < -1e-6).map(q => [p, q]));

// Un seul poteau par endroit : les pieds d'un objet se confondent avec le poteau déjà là, ou avec ceux d'un autre objet.
export function shareLegs(built) {
  const out = [];
  for (const p of [...built].sort((x, y) => (x.object ? 1 : 0) - (y.object ? 1 : 0))) {
    const k = p.object && isUpright(p) ? out.findIndex(q => isUpright(q) && !q.joints?.length && near(p, q) && touches(p, q)) : -1;
    if (k < 0) out.push(p); else out[k] = { ...out[k], ...union(out[k], p) };
  }
  const order = new Map(built.map((p, i) => [p.key, i])); return out.sort((p, q) => order.get(p.key) - order.get(q.key));
}
// Deux objets voisins dont les poutres sont dans le même axe : une seule poutre plus longue, si une perche reçue suffit.
export function joinBeams(built, max) {
  const out = [...built], flat = p => p.object && !isUpright(p) && Math.abs(p.a[2] - p.b[2]) < 0.01 && lying(p);
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const p = out[i], q = out[j], way = flat(p); if (!way || flat(q) !== way || p.objectId === q.objectId || Boolean(p.heavy) !== Boolean(q.heavy) || Math.abs(p.a[2] - q.a[2]) > 0.02) continue;
    const k = way === 'x' ? 0 : 1, P = [p.a[k], p.b[k]], Q = [q.a[k], q.b[k]], from = Math.min(...P, ...Q), to = Math.max(...P, ...Q);
    if (Math.abs(p.a[1 - k] - q.a[1 - k]) > 0.02 || Math.max(Math.min(...P), Math.min(...Q)) > Math.min(Math.max(...P), Math.max(...Q)) + 0.02 || Math.min(Math.max(...P), Math.max(...Q)) - Math.max(Math.min(...P), Math.min(...Q)) > 0.5 || to - from > max) continue; // seuls les bouts se recouvrent
    const end = v => { const e = [...p.a]; e[k] = v; return e; }; out[i] = { ...p, a: end(from), b: end(to) }; out.splice(j, 1); j = i;
  }
  return out;
}
const LOOSE = ['ladder', 'table', 'bench', 'shelf', 'fire', 'latrine', 'gate', 'landing'];
// Dernier passage : une perche d'objet qui en traverse une autre se décale, en gardant ses points d'attache.
export function separate(built, d) {
  const now = [...built], push = (p, v) => { const was = p.nudge || { a: [0, 0, 0], b: [0, 0, 0] }; return { ...shifted(p, v), nudge: { a: was.a.map((n, k) => round(n + v[k])), b: was.b.map((n, k) => round(n + v[k])) } }; };
  // Une échelle ou un meuble se décale d'un bloc, sauf s'il est brêlé aux poteaux du pilotis : là, ce sont ses barres qui s'écartent.
  const ids = [...new Set(now.filter(p => LOOSE.includes(p.object) && !p.seat).map(p => p.objectId))];
  for (const id of ids) {
    const mine = now.flatMap((p, i) => (p.objectId === id ? [i] : [])), parts = mine.map(i => now[i]), rest = now.filter(q => q.objectId !== id && parts.some(p => !apart(p, q, 5 * d))), hits = list => list.reduce((n, p) => n + rest.filter(q => clearance(p, q, d) < -1e-6).length, 0); if (!parts.some(isUpright) && parts[0].object !== 'ladder') continue;
    const links = parts.flatMap((p, i) => rest.filter(q => gap(p, q) <= 1.3 * d).map(q => [i, q])), lost = list => links.filter(([i, q]) => gap(list[i], q) > 1.3 * d).length; if (!hits(parts)) continue;
    let best = null; const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4];
    for (const x of steps) for (const y of steps) { const list = parts.map(p => shifted(p, [x * d, y * d, 0])), cost = 10 * hits(list) + 3 * lost(list) + Math.hypot(x, y) * 0.3; if (!best || cost < best.cost - 1e-9) best = { cost, v: [x * d, y * d, 0] }; }
    if (best.v.some(Boolean)) mine.forEach(i => { now[i] = push(now[i], best.v); });
  }
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < now.length; i++) {
      const p = now[i]; if (!p.object || (p.seat && isUpright(p))) continue;
      const around = now.filter(q => q !== p && !apart(p, q, 5 * d) && !sameJoint(p, q)), bad = around.filter(q => clearance(p, q, d) < -1e-6); if (!bad.length) continue;
      const held = around.filter(q => gap(p, q) <= 1.3 * d), len = run(p), side = len > 0.05 ? [-(p.b[1] - p.a[1]) / len, (p.b[0] - p.a[0]) / len] : null, tries = [];
      if (side) for (const k of [0, 1, -1, 2, -2, 3, -3, 0.5, -0.5, 1.5, -1.5]) for (const z of [0, -1, 1, -0.5, 0.5, -2, 2]) tries.push([side[0] * k * d, side[1] * k * d, z * d]);
      else for (const x of [0, 1, -1, 2, -2]) for (const y of [0, 1, -1, 2, -2]) tries.push([x * d, y * d, 0]);
      let best = null;
      for (const v of tries) { const q = shifted(p, v), cost = 10 * around.filter(o => clearance(q, o, d) < -1e-6).length + 4 * held.filter(o => gap(q, o) > 1.3 * d).length + Math.hypot(...v) / d * 0.3 + (p.seat ? Math.abs(v[2]) / d * 0.3 : 0); if (!best || cost < best.cost - 1e-9) best = { cost, v }; } // une table reste à sa hauteur
      if (best.v.some(n => Math.abs(n) > 1e-9)) { now[i] = push(p, best.v); moved = true; }
    }
    if (!moved) break;
  }
  return now;
}

// Chevrons d'un toit et séparations d'un plancher : à égale distance de leurs deux voisines, ou au plus près si une autre perche est sur le passage.
export function spread(built, d) {
  const now = [...built], free = p => !p.edited && !p.manual && ((p.object === 'pitch' && slopes(p)) || /^g:[IJ]:/.test(p.key));
  const flat = p => Math.abs(p.a[0] - p.b[0]) < Math.abs(p.a[1] - p.b[1]) ? 0 : 1; // axe dans lequel la perche peut glisser
  const family = (p, q) => (p.object ? q.objectId === p.objectId && slopes(q) : !q.object && !q.manual && !q.rail && q.level === p.level && lies(q)) && flat(q) === flat(p);
  const shared = (p, q, k) => Math.min(Math.max(p.a[k], p.b[k]), Math.max(q.a[k], q.b[k])) - Math.max(Math.min(p.a[k], p.b[k]), Math.min(q.a[k], q.b[k])) > 0.6;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < now.length; i++) {
      const p = now[i]; if (!free(p)) continue;
      const k = flat(p), pos = p.a[k], line = now.filter(q => q !== p && family(p, q) && shared(p, q, 1 - k)).map(q => q.a[k]), before = Math.max(...line.filter(v => v < pos)), after = Math.min(...line.filter(v => v > pos));
      if (!Number.isFinite(before) || !Number.isFinite(after)) continue; // au bord : elle ne bouge pas
      const goal = (before + after) / 2, off = Math.abs(goal - pos); if (off < 0.02) continue;
      const near = now.filter(q => q !== p && !apart(p, q, off + 5 * d) && !sameJoint(p, q)), held = near.filter(q => gap(p, q) <= 1.3 * d && lies(q)), slide = v => shifted(p, k ? [0, v - pos, 0] : [v - pos, 0, 0]);
      for (let n = 0; n * 0.025 < off - 0.015; n++) {
        const spot = [goal + n * 0.025, goal - n * 0.025].find(v => { const q = slide(v); return v > before + d && v < after - d && near.every(o => clearance(q, o, d) >= -1e-6) && held.every(o => gap(q, o) <= 1.3 * d); });
        if (spot !== undefined) { const v = [0, 0, 0], was = p.nudge || { a: [0, 0, 0], b: [0, 0, 0] }; v[k] = spot - pos; now[i] = { ...slide(spot), nudge: { a: was.a.map((x, j) => round(x + v[j])), b: was.b.map((x, j) => round(x + v[j])) } }; moved = true; break; }
      }
    }
    if (!moved) break;
  }
  return now;
}

// Bâche plate posée sur des chevrons : hauteurs à ses deux bords et sens de la pente, ou null si rien n'est en pente dessous.
export function pitchOf(poles, { x0, x1, y0, y1 }, d) {
  const under = poles.filter(p => { const m = at(p, 0.5); return !p.object && lies(p) && slopes(p) && lying(p) && m[0] > x0 - 0.15 && m[0] < x1 + 0.15 && m[1] > y0 - 0.15 && m[1] < y1 + 0.15; }), way = under[0] && lying(under[0]), k = way === 'x' ? 0 : 1;
  const climbs = under.map(p => (p.b[2] - p.a[2]) / (p.b[k] - p.a[k])); if (!under.length || under.some(p => lying(p) !== way) || Math.max(...climbs) - Math.min(...climbs) > 0.12) return null;
  const top = v => round(Math.max(...under.map((p, i) => p.a[2] + climbs[i] * (v - p.a[k]))) + 0.7 * d); return { z: top(k ? y0 : x0), z2: top(k ? y1 : x1), axis: k ? 'x' : 'y' };
}
// La perche telle qu'elle a été dessinée, sans le décalage d'assemblage.
export const drawn = p => (p.nudge ? { a: p.a.map((n, i) => n - p.nudge.a[i]), b: p.b.map((n, i) => n - p.nudge.b[i]) } : { a: [...p.a], b: [...p.b] });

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
