// Préfabriqués du simulateur de pilotis : chaque objet (échelle, table, palier, garde-corps…) devient des perches et des planchers.
// Dimensions de départ : `prefabs` dans src/config/pilotis.config.js. Un objet : { type, x, y, dir, z, h, w, l }
// x, y = centre ; dir = quart de tour ; z = sol ou plancher où il est posé ; h = hauteur au-dessus de z ; w = largeur ; l = profondeur.
import { PILOTIS } from '../config/pilotis.config.js';
import { NETS, netPoles, netPosts, topAt } from './pilotis-roofs.js';

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // avant, droite, arrière, gauche
const same = (a, b) => Math.abs(a - b) < 0.06, round = n => Math.round(n * 1000) / 1000;

// Repère de l'objet : `side` le long de sa largeur, `front` vers son avant, `z` au-dessus de sa base.
function placer(o) { const [fx, fy] = DIRS[o.dir]; return (side, front, z) => [o.x - fy * side + fx * front, o.y + fx * side + fy * front, o.z + z]; }

// Passage du plan au repère de l'objet, et retour.
export function localOf(o) { const [fx, fy] = DIRS[o.dir], at = placer(o); return { out: (s, f) => at(s, f, 0), into: p => [(p[0] - o.x) * -fy + (p[1] - o.y) * fx, (p[0] - o.x) * fx + (p[1] - o.y) * fy, p[2] - o.z] }; }

// Table ou banc tenus par des poteaux. Rend { cols, legs } : colonnes de poteaux ([-1, 1] = un carré) et coins sans poteau, où l'objet plante un pied.
// null = montage sur pieds séparés (aucun poteau à côté, ou quand une croix de stabilité occupe le bord).
export function seatIn(o, posts, module) {
  if (o.type !== 'table' && o.type !== 'bench') return null;
  const table = o.type === 'table', at = placer(o), half = module / 2, tall = o.z + o.h + 0.03, has = (s, f) => { const [x, y] = at(s, f, 0); return posts.some(p => !p.brace && same(p.x, x) && same(p.y, y) && p.top >= tall && p.low < o.z + 0.3); };
  if (table && o.l > module) return null;
  const corners = w => [-w / 2, w / 2].flatMap(s => (table ? [[s, -half], [s, half]] : [[s, 0]])), free = w => corners(w).filter(([s, f]) => !has(s, f));
  const whole = Math.max(1, Math.round(o.w / module)) * module, w = [...new Set([whole, module])].map(v => ({ v, left: free(v).length, all: corners(v).length })).filter(x => x.left < x.all).sort((x, y) => x.left - y.left)[0]?.v ?? o.w, legs = free(w);
  if (legs.length === corners(w).length || (legs.length && o.z > 0.01)) return null;
  // Une croix de stabilité occupe déjà les deux côtés des poteaux : pas de barre sur ce bord-là.
  const n = Math.max(1, Math.round(w / module)), sides = table ? [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * module).flatMap(s => [[s, -half], [s, half]])] : [[0, 0]];
  if (posts.some(p => p.brace && Math.abs(p.low - o.z) < 0.3 && sides.some(([s, f]) => { const [x, y] = at(s, f, 0); return same(p.x, x) && same(p.y, y); }))) return null;
  const cols = [-w / 2, w / 2]; if (table) for (let s = -w / 2 + module; s < w / 2 - 0.1; s += module) if (has(s, -half) && has(s, half)) cols.push(s);
  return { cols: cols.sort((a, b) => a - b), legs };
}
// Cale une table au milieu du carré, ou un banc sur son bord, dès qu'un poteau peut les tenir : la place qui en a le plus gagne.
export function snapSeat(o, posts, module) {
  if (o.type !== 'table' && o.type !== 'bench') return o;
  const half = module / 2, mid = v => (Math.floor(v / module) + 0.5) * module, line = v => Math.round(v / module) * module, tries = o.type === 'table' ? [{ x: mid(o.x), y: mid(o.y) }] : [{ x: mid(o.x), y: line(o.y), dir: 0 }, { x: line(o.x), y: mid(o.y), dir: 1 }], all = o.type === 'table' ? 4 : 2;
  const far = t => Math.hypot(t.x - o.x, t.y - o.y), hit = tries.map(t => ({ ...o, ...t, w: module })).map(t => ({ t, seat: far(t) < 1.45 * half && seatIn(t, posts, module) })).filter(x => x.seat && x.seat.legs.length < all).sort((x, y) => x.seat.legs.length - y.seat.legs.length || far(x.t) - far(y.t))[0];
  return hit ? hit.t : o;
}

// Vaisseliers voisins qui se partagent un poteau : `corners[-1 | 1]` = { kind, l, first, ahead } au bout concerné.
// in = coin rentrant (deux bords d'un même carré), out = coin sortant (ils font le tour du pilotis), side = dans le prolongement, back = de part et d'autre d'un mur.
// `first` tisse le coin (ou porte le poteau commun) ; `ahead` : back, l'autre vaisselier est du côté de sa tablette.
const KINDS = ['back', 'side', 'out', 'in'];
export function dishCorners(objects, module) {
  const dishes = objects.filter(o => o.type === 'dish' && o.w > module - 0.01); if (dishes.length < 2) return objects;
  return objects.map(o => {
    if (!dishes.includes(o)) return o; const corners = {}, at = placer(o), front = DIRS[o.dir];
    for (const k of [-1, 1]) for (const q of dishes) {
      if (q === o || Math.abs(q.z - o.z) > 0.03 || Math.abs(q.h - o.h) > 0.03) continue;
      const [x, y] = at(k * o.w / 2, 0, 0), other = placer(q); if (![-1, 1].some(j => { const p = other(j * q.w / 2, 0, 0); return same(p[0], x) && same(p[1], y); })) continue;
      const way = Math.sign(round((q.x - x) * front[0] + (q.y - y) * front[1])), toward = Math.sign(round(DIRS[q.dir][0] * (o.x - x) + DIRS[q.dir][1] * (o.y - y))); let kind = null;
      if (q.dir === o.dir) kind = same(q.l, o.l) && !same(q.x + q.y, o.x + o.y) ? 'side' : null; else if ((q.dir + o.dir) % 2) kind = way !== toward ? 'back' : way > 0 ? 'in' : 'out';
      if (kind && KINDS.indexOf(kind) > KINDS.indexOf(corners[k]?.kind)) corners[k] = { kind, l: q.l, first: kind === 'side' ? k > 0 : o.dir % 2 === 0, ahead: way > 0 };
    }
    return Object.keys(corners).length ? { ...o, corners } : o;
  });
}

// Poteaux du pilotis utilisés par l'objet : [x, y, hauteur à atteindre]. Le pilotis les allonge si besoin.
export function postNeeds(o, module, d = PILOTIS.defaults.diameter) {
  if (NETS.includes(o.type)) { const at = placer(o); return netPosts(o, module, d).map(([s, f, z]) => at(s, f, z)); }
  if (!['rail', 'bunk', 'dish'].includes(o.type)) return [];
  const at = placer(o), half = o.type === 'dish' ? Math.max(o.w, module) / 2 : o.w / 2;
  return [-half, half].map(side => { const p = at(side, 0, o.h + 0.1); return p; });
}

// Perches d'un objet. `posts` = poteaux du pilotis [{ x, y }] : un objet accroché à deux poteaux n'en ajoute pas.
export function prefabPoles(o, settings, posts, cfg = PILOTIS) {
  const { diameter: r, burial, overhang, module } = settings;
  const at = placer(o), out = [], add = (a, b) => out.push([a, b]), W = o.w / 2, L = o.l / 2;
  // Au sol, les pieds sont enterrés ; sur un plancher, ils descendent le long des perches pour y être brêlés.
  const foot = o.z > 0.01 ? -3 * r : -burial, light = o.z > 0.01 ? -3 * r : -cfg.lightBurial;
  const hasPost = side => { const [x, y] = at(side, 0, 0); return posts.some(p => same(p.x, x) && same(p.y, y)); };
  const seat = seatIn(o, posts, module);
  // Quatre pieds et des cadres (deux traverses, deux longueurs) aux hauteurs données.
  const frame = (w, l, tops, depth, legTop) => {
    const s = w / 2 - 0.1, f = l / 2 - 0.1;
    for (const side of [-s, s]) for (const front of [-f, f]) add(at(side, front, depth), at(side, front, legTop));
    for (const h of tops) {
      for (const side of [-s + r, s - r]) add(at(side, -l / 2, h - 1.5 * r), at(side, l / 2, h - 1.5 * r));
      for (const front of [-f + r, f - r]) add(at(-w / 2, front, h - 0.5 * r), at(w / 2, front, h - 0.5 * r));
    }
  };
  if (NETS.includes(o.type)) { for (const [a, b] of netPoles(o, settings, foot, (s, f) => { const [x, y] = at(s, f, 0); return posts.some(p => same(p.x, x) && same(p.y, y)); })) add(at(...a), at(...b)); } else if (seat) {
    // La table repose sur des traverses d'un poteau à l'autre, et chaque banc est une perche entre les poteaux du bord. Un pied seulement là où il manque un poteau.
    const { cols, legs } = seat, first = cols[0], last = cols[cols.length - 1], half = module / 2;
    for (const [s, f] of legs) add(at(s, f, light), at(s, f, o.h + 0.05));
    if (o.type === 'table') { for (const s of cols) add(at(s + (s === last ? -r : r), -half - overhang, o.h - 0.5 * r), at(s + (s === last ? -r : r), half + overhang, o.h - 0.5 * r)); for (const f of [-half + r, half - r]) add(at(first - overhang, f, cfg.bench.height - r / 2), at(last + overhang, f, cfg.bench.height - r / 2)); }
    else add(at(first - overhang, r, o.h - r / 2), at(last + overhang, r, o.h - r / 2));
  } else if (o.type === 'ladder') {
    const c = cfg.ladder, front = z => c.lean * (o.h - z), half = o.w / 2, top = o.h + c.above, rung = half + 0.1;
    for (const side of [-half, half]) add(at(side, front(0), 0), at(side, front(top), top));
    for (let z = c.step; z <= o.h + 1e-6; z += c.step) add(at(-rung, front(z) + r, z), at(rung, front(z) + r, z));
  } else if (o.type === 'table') {
    frame(o.w, o.l, [o.h], light, o.h);
    const c = cfg.bench;
    for (const front of [-L - c.gap, L + c.gap]) {
      for (const side of [-W + 0.3, W - 0.3]) add(at(side, front, light), at(side, front, c.height - r));
      add(at(-W, front, c.height - r / 2), at(W, front, c.height - r / 2));
    }
  } else if (o.type === 'bench') {
    for (const side of [-W + 0.3, W - 0.3]) add(at(side, 0, light), at(side, 0, o.h - r));
    add(at(-W, 0, o.h - r / 2), at(W, 0, o.h - r / 2));
  } else if (o.type === 'latrine') {
    // Quatre poteaux et un cadre pour les bâches ; assise portée par deux longueurs ; un dossier à l'arrière.
    const seat = cfg.latrineSeat, s = o.w / 2 - 0.1, f = o.l / 2 - 0.1; frame(o.w, o.l, [o.h], light, o.h + 0.1);
    for (const side of [-s + r, s - r]) add(at(side, -L, seat - 1.5 * r), at(side, L, seat - 1.5 * r));
    for (const front of latrineBars(o)) add(at(-W, front, seat - 0.5 * r), at(W, front, seat - 0.5 * r));
    add(at(-W, -f + r, seat + 0.45), at(W, -f + r, seat + 0.45));
  } else if (o.type === 'fire') frame(o.w, o.l, [o.h], 0, o.h);
  else if (o.type === 'landing') frame(o.w, o.l, [o.h], foot, o.h);
  else if (o.type === 'shelf') frame(o.w, o.l, shelvesOf(o, cfg), light, o.h + 0.1);
  else if (o.type === 'dish') {
    // Console murale, vue de côté un triangle rectangle pointe en bas : le mur, la tablette, et une perche en biais.
    // Tablette moins large que le mur : elle s'accroche à deux perches posées entre les poteaux.
    const direct = hasPost(-W) && hasPost(W), M = module / 2, rails = !direct && hasPost(-M) && hasPost(M), wall = rails ? M : W, start = rails ? 2 * r : 0;
    // Comme au plancher : les perches gauche-droite passent dessous, les avant-arrière dessus. Deux vaisseliers en coin se croisent donc sans se toucher.
    const up = !rails && o.dir % 2 ? r : 0, top = o.h - 1.5 * r + up, across = top + (up ? -r : r), end = k => (!rails && o.corners?.[k]) || {};
    const low = Math.max(0.15, top - o.l + ([-1, 1].some(k => end(k).kind === 'out') && up ? 0.15 : 0));
    if (!direct && !rails) for (const s of [-W, W]) add(at(s, 0, foot), at(s, 0, o.h + 0.1));
    const reach = (k, plain) => k * (end(k).kind === 'out' ? W + end(k).l + 0.1 : end(k).kind === 'in' ? W + overhang : plain);
    const back = k => (end(k).kind === 'back' && end(k).ahead ? k * (W + end(k).l + 0.1) : reach(k, wall + overhang)); // sa longueur porte aussi le bout de l'autre
    add(at(back(-1), r, top), at(back(1), r, top));
    if (rails) add(at(-wall - overhang, r, low), at(wall + overhang, r, low));
    add(at(reach(-1, W + 0.2), o.l, top), at(reach(1, W + 0.2), o.l, top));
    // La perche en biais passe juste sous le bord de la tablette et dépasse à chaque bout pour les brelages.
    const len = Math.hypot(o.l - start, top - low), c = (o.l - start) / len, n = (top - low) / len, A = [start, low], B = [o.l + r * n, top - r * c];
    const L2 = Math.hypot(B[0] - A[0], B[1] - A[1]), dir = [(B[0] - A[0]) / L2, (B[1] - A[1]) / L2], tail = rails ? 0.2 : 0.12;
    for (const k of [-1, 1]) {
      // En coin, les longueurs de l'autre vaisselier portent ce bout. Coin rentrant : pas de perche en biais. Coin sortant : elle passe de l'autre côté du poteau.
      // Dans le prolongement : une seule perche en biais et une seule traverse pour les deux.
      const { kind, first, ahead } = end(k); if (!kind || (kind === 'side' && !first)) add(at(k * (W - r), -0.1 + (rails ? r : 0), across), at(k * (W - r), o.l + 0.1, across));
      const s = k * (kind === 'out' || kind === 'side' || (kind === 'back' && ahead) ? W - r : W + r); if (kind !== 'in' && (kind !== 'side' || first)) add(at(s, A[0] - dir[0] * tail, A[1] - dir[1] * tail), at(s, B[0] + dir[0] * 0.12, B[1] + dir[1] * 0.12));
    }
  }
  else if (o.type === 'gate') {
    for (const side of [-W, W]) add(at(side, 0, foot), at(side, 0, o.h));
    for (const h of [o.h - 0.2, o.h - 0.7]) add(at(-W - 0.3, r, h), at(W + 0.3, r, h));
  } else if (o.type === 'rail') {
    // Deux garde-corps voisins passent chacun d'un côté du poteau commun.
    const along = DIRS[o.dir][0] === 0 ? o.x : o.y, side = Math.round((along - W) / module) % 2 ? -r : r, low = DIRS[o.dir][0] ? r : 0; // au coin, une main courante passe sous l'autre
    for (const s of [-W, W]) if (!hasPost(s)) add(at(s, 0, foot), at(s, 0, o.h + 0.1));
    for (const h of [o.h / 2, o.h]) add(at(-W - overhang, side, h - low), at(W + overhang, side, h - low));
  } else if (o.type === 'brace') {
    const low = 0.2, high = o.h - 0.45, len = Math.hypot(o.w, high - low), ex = o.w / len * 0.15, ez = (high - low) / len * 0.15;
    for (const k of [1, -1]) add(at(-k * (W + ex), k * r, low - ez), at(k * (W + ex), k * r, high + ez));
  } else if (o.type === 'bunk') {
    for (const side of [-W, W]) { if (!hasPost(side)) add(at(side, 0, foot), at(side, 0, o.h + 0.1)); add(at(side, o.l, foot), at(side, o.l, o.h + 0.1)); }
    for (const side of [-W + r, W - r]) add(at(side, -0.15, o.h - 1.5 * r), at(side, o.l + 0.15, o.h - 1.5 * r));
    for (const front of [r, o.l - r]) add(at(-W - overhang, front, o.h - 0.5 * r), at(W + overhang, front, o.h - 0.5 * r));
  }
  return out;
}

// Les deux barres sous les planches, de part et d'autre du trou.
const latrineBars = o => [-o.l / 2 + 0.38, -o.l / 2 + 0.82];
const shelvesOf = (o, cfg) => { const n = cfg.prefabs[o.type].shelves; return Array.from({ length: n }, (_, i) => o.h * (n === 1 ? 1 : 0.25 + 0.75 * i / (n - 1))); };

// Planchers et tissages compris dans un objet.
export function prefabSurfaces(o, cfg = PILOTIS, posts = [], module = PILOTIS.defaults.module) {
  const at = placer(o), rect = (type, s0, s1, f0, f1, h) => { const a = at(s0, f0, h), b = at(s1, f1, h); return { type, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), z: a[2], z2: a[2], axis: 'x', color: cfg.colors[type] }; };
  const W = o.w / 2, L = o.l / 2;
  if (o.type === 'nook') return [rect('weave', -W, W, -L, L, o.h)];
  if (o.type === 'pitch') {
    const back0 = o.rest === undefined ? -L - 0.1 : o.rest - 0.05;
    // La bâche dépasse du côté bas, pour que l'eau tombe hors du pilotis.
    const f = rect('slope', -W - 0.05, W + 0.05, back0, L + 0.25, 0), high = o.z + topAt(o, back0) + 0.03, low = o.z + topAt(o, L + 0.25) + 0.03, back = o.dir === 0 || o.dir === 1;
    return [{ ...f, axis: o.dir % 2 ? 'y' : 'x', z: back ? high : low, z2: back ? low : high }];
  }
  const seat = seatIn(o, posts, module); if (seat && o.type === 'table') return [rect('floor', seat.cols[0], seat.cols[seat.cols.length - 1], -L, L, o.h)];
  if (['table', 'landing', 'fire'].includes(o.type)) return [rect('floor', -W, W, -L, L, o.h)];
  if (o.type === 'latrine') {
    const [a, b] = latrineBars(o), wall = (s0, f0, s1, f1) => ({ ...rect('wall', s0, s1, f0, f1, 0.05), x0: at(s0, f0, 0)[0], y0: at(s0, f0, 0)[1], x1: at(s1, f1, 0)[0], y1: at(s1, f1, 0)[1], z2: o.z + o.h, color: cfg.colors.roof }), s = W - 0.05, f = L - 0.05;
    return [rect('floor', -W + 0.2, W - 0.2, a - 0.1, a + 0.1, cfg.latrineSeat), rect('floor', -W + 0.2, W - 0.2, b - 0.1, b + 0.1, cfg.latrineSeat), rect('pit', -W + 0.3, W - 0.3, a + 0.02, b - 0.02, 0.02), wall(-s, -f, s, -f), wall(-s, -f, -s, f), wall(s, -f, s, f)];
  }
  if (o.type === 'dish') { const edge = k => { const { kind, l, first } = o.corners?.[k] || {}; return k * (W + (kind === 'out' && first ? l : kind === 'in' && !first ? -l : 0)); }; return [rect('weave', edge(-1), edge(1), 0, o.l, o.h)]; } // un seul des deux tisse le coin
  if (o.type === 'shelf') return shelvesOf(o, cfg).map(h => rect('floor', -W, W, -L, L, h));
  if (o.type === 'bunk') return [rect('weave', -W, W, 0, o.l, o.h)];
  return [];
}
