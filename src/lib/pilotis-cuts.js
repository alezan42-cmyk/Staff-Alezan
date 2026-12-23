// Plan de découpe : répartit les pièces dans les perches reçues en jetant le moins de bois possible.
// Calcul en centimètres entiers. Remplissage optimal perche par perche, puis essais « on défait quelques perches et on refait ».

function randomizer(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Sous-ensemble de `items` (triés) qui remplit au mieux `room`. Renvoie les indices choisis.
function bestFill(items, room, kerf) {
  const from = new Int32Array(room + 1).fill(-2); from[0] = -1;
  let best = 0;
  for (let n = 0; n < items.length && best < room; n++) {
    const w = items[n].cm + kerf;
    for (let c = room; c >= w; c--) if (from[c] === -2 && from[c - w] !== -2) { from[c] = n; if (c > best) best = c; }
  }
  const picked = [];
  // from[c] = premier objet qui atteint c : en remontant, les indices décroissent strictement.
  for (let c = best; c > 0;) { const n = from[c]; picked.push(n); c -= items[n].cm + kerf; }
  return picked;
}

function pack(pieces, stock, kerf, random) {
  const left = [...pieces].sort((a, b) => b.cm - a.cm), qty = stock.map(s => s.qty), bars = [], unplaced = [];
  while (left.length) {
    const first = left.shift();
    let rest = left;
    if (random) { rest = left.map(p => ({ p, r: random() })).sort((a, b) => a.r - b.r).map(x => x.p); if (random() < 0.5) rest = rest.filter(() => random() > 0.25); }
    let choice = null;
    stock.forEach((s, k) => {
      if (qty[k] <= 0 || s.cm < first.cm) return;
      const picked = bestFill(rest, s.cm - first.cm, kerf), items = [first, ...picked.map(n => rest[n])];
      const waste = s.cm - items.reduce((n, p) => n + p.cm, 0) - kerf * (items.length - 1);
      const score = waste + (random ? random() ** 3 * s.cm : 0);
      if (!choice || score < choice.score) choice = { k, items, score };
    });
    if (!choice) { unplaced.push(first); continue; }
    qty[choice.k]--;
    const used = new Set(choice.items);
    for (let n = left.length - 1; n >= 0; n--) if (used.has(left[n])) left.splice(n, 1);
    bars.push({ k: choice.k, items: choice.items });
  }
  return { bars, unplaced };
}

const offcut = (bar, stock, kerf) => Math.max(0, stock[bar.k].cm - bar.items.reduce((n, p) => n + p.cm + kerf, 0));
// D'abord tout placer, puis utiliser le moins de bois, puis regrouper les chutes en grands morceaux réutilisables.
function cost(plan, stock, kerf) { return plan.unplaced.reduce((n, p) => n + p.cm, 0) * 1e9 + plan.bars.reduce((n, b) => n + stock[b.k].cm, 0) * 1e4 - plan.bars.reduce((n, b) => n + offcut(b, stock, kerf) ** 2, 0) / 1e3; }

// Moins de bois possible en théorie : sert à dire si le plan est prouvé optimal.
function lowerBound(pieces, stock, kerf) {
  const sum = pieces.reduce((n, p) => n + p.cm, 0);
  if (!sum) return 0;
  if (stock.length === 1) {
    // Borne de Martello et Toth : les grosses pièces ne tiennent pas à deux, les petites doivent loger dans ce qui reste.
    const C = stock[0].cm + kerf, sizes = pieces.map(p => p.cm + kerf), add = list => list.reduce((n, v) => n + v, 0);
    const bound = K => { const big = sizes.filter(v => v > C - K).length, mid = sizes.filter(v => v > C / 2 && v <= C - K), small = sizes.filter(v => v >= K && v <= C / 2); return big + mid.length + Math.max(0, Math.ceil((add(small) - (mid.length * C - add(mid))) / C)); };
    return stock[0].cm * Math.max(...[0, ...new Set(sizes.filter(v => v <= C / 2))].map(bound));
  }
  const limit = sum + Math.max(...stock.map(s => s.cm)), ok = new Uint8Array(limit + 1); ok[0] = 1;
  for (let c = 1; c <= limit; c++) if (stock.some(s => c >= s.cm && ok[c - s.cm])) { ok[c] = 1; if (c >= sum) return c; }
  return sum;
}

// pieces : [{ label, length }] en mètres ; stock : [{ length, qty }] (qty null = autant qu'il en faut).
export function optimizeCuts(pieces, stock, { kerf = 0.01, rounds = 500, seed = 42 } = {}) {
  const cut = Math.round(kerf * 100), merged = new Map();
  for (const s of stock) { const cm = Math.floor(s.length * 100 + 1e-6), q = s.qty === null ? Infinity : s.qty; if (cm > 0 && q > 0) merged.set(cm, (merged.get(cm) || 0) + q); }
  const bins = [...merged].map(([cm, qty]) => ({ cm, qty })).sort((a, b) => b.cm - a.cm), longest = bins[0]?.cm || 0;
  const all = pieces.map(p => ({ ...p, cm: Math.ceil(p.length * 100 - 1e-6) }));
  const tooLong = all.filter(p => p.cm > longest), todo = all.filter(p => p.cm <= longest);
  let best = pack(todo, bins, cut), bestCost = cost(best, bins, cut);
  const bound = lowerBound(todo, bins, cut), random = randomizer(seed);
  const usedCm = plan => plan.bars.reduce((n, b) => n + bins[b.k].cm, 0);
  const proven = plan => !plan.unplaced.length && usedCm(plan) <= bound;
  for (let n = 0; n < rounds && todo.length > 1 && !(proven(best) && n > 40); n++) {
    let candidate;
    if (n % 10 === 0) candidate = pack(todo, bins, cut, random);
    else {
      // On défait surtout les perches qui ont le plus de chute.
      const order = best.bars.map((b, i) => ({ i, r: random() * (offcut(b, bins, cut) + 15) })).sort((a, b) => b.r - a.r).slice(0, 2 + Math.floor(random() * 5)), undo = new Set(order.map(x => x.i));
      const kept = best.bars.filter((_, i) => !undo.has(i)), loose = [...best.unplaced, ...best.bars.filter((_, i) => undo.has(i)).flatMap(b => b.items)];
      const redo = pack(loose, bins.map((s, k) => ({ ...s, qty: s.qty - kept.filter(b => b.k === k).length })), cut, random);
      candidate = { bars: [...kept, ...redo.bars], unplaced: redo.unplaced };
    }
    const c = cost(candidate, bins, cut);
    if (c < bestCost) { best = candidate; bestCost = c; }
  }
  const bars = best.bars.map(b => { const items = [...b.items].sort((x, y) => y.cm - x.cm || String(x.label).localeCompare(String(y.label))); return { stock: bins[b.k].cm / 100, items: items.map(({ cm, ...p }) => ({ ...p, length: cm / 100 })), offcut: offcut(b, bins, cut) / 100 }; })
    .sort((a, b) => b.stock - a.stock || b.items[0].length - a.items[0].length || a.offcut - b.offcut);
  bars.forEach((b, i) => { b.number = i + 1; });
  const strip = list => list.map(({ cm, ...p }) => p);
  const used = bins.map(s => { const count = bars.filter(b => b.stock === s.cm / 100).length; return { length: s.cm / 100, count, left: Number.isFinite(s.qty) ? s.qty - count : null }; });
  const total = usedCm(best) / 100, placed = bars.reduce((n, b) => n + b.items.reduce((m, p) => m + p.length, 0), 0);
  let missing = [];
  if (best.unplaced.length) missing = optimizeCuts(best.unplaced, bins.map(s => ({ length: s.cm / 100, qty: null })), { kerf, rounds: 100, seed }).used.filter(u => u.count).map(({ length, count }) => ({ length, count }));
  return { bars, used, total, placed, offcuts: bars.reduce((n, b) => n + b.offcut, 0), yield: total ? placed / total : 0, unplaced: strip(best.unplaced), missing, tooLong: strip(tooLong), optimal: proven(best) };
}

// Combien de perches commander si elles ont toutes la même longueur.
export const orderOptions = (pieces, lengths, options) => lengths.map(length => { const r = optimizeCuts(pieces, [{ length, qty: null }], { ...options, rounds: 150 }); return { length, count: r.bars.length, total: r.total, offcuts: r.offcuts, tooLong: r.tooLong }; });
