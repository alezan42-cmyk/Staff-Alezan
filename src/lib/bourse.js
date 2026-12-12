// Logique de la bourse des patrouilles (sans interface) : état, cours, achats / ventes, épreuves, classement.
// Toutes les fonctions modifient l'état passé en paramètre ; l'appelant garde un instantané pour « Annuler ».
import { BOURSE } from '../config/bourse.config.js';

export function freshState(start = BOURSE.startBudget, names = BOURSE.teamNames, cfg = BOURSE) {
  return {
    start, selected: cfg.stocks[0].id,
    stocks: Object.fromEntries(cfg.stocks.map(s => [s.id, { price: s.price, history: [s.price] }])),
    teams: names.map(name => ({ name, cash: start, shares: Object.fromEntries(cfg.stocks.map(s => [s.id, 0])) })),
    log: []
  };
}

// Rend un état sauvegardé sûr et complet (ou null s'il est inutilisable).
export function normalizeState(raw, cfg = BOURSE) {
  if (!raw || !Array.isArray(raw.teams) || !raw.teams.length || !raw.stocks) return null;
  const state = freshState(Number(raw.start) || 0, raw.teams.map((t, i) => String(t?.name || cfg.teamNames[i] || `Patrouille ${i + 1}`).slice(0, 30)), cfg);
  for (const stock of cfg.stocks) {
    const old = raw.stocks[stock.id];
    if (old && Number.isFinite(old.price)) state.stocks[stock.id] = { price: old.price, history: Array.isArray(old.history) && old.history.length ? old.history.filter(Number.isFinite).slice(-cfg.historyMax) : [old.price] };
  }
  state.teams = state.teams.map((team, i) => ({ ...team, cash: Number(raw.teams[i].cash) || 0, shares: Object.fromEntries(cfg.stocks.map(s => [s.id, Number(raw.teams[i].shares?.[s.id]) || 0])) }));
  state.log = (raw.log || []).map(x => (typeof x === 'string' ? { t: null, text: x } : x)).slice(0, cfg.logMax);
  state.selected = state.stocks[raw.selected] ? raw.selected : cfg.stocks[0].id;
  return state;
}

export const portfolio = (state, team, cfg = BOURSE) => cfg.stocks.reduce((sum, s) => sum + team.shares[s.id] * state.stocks[s.id].price, 0);
export const total = (state, team, cfg = BOURSE) => team.cash + portfolio(state, team, cfg);
export const rankTeams = (state, cfg = BOURSE) => state.teams.map((team, i) => ({ team, i, total: total(state, team, cfg) })).sort((a, b) => b.total - a.total);
export const changePct = (state, stock) => (state.stocks[stock.id].price / stock.price - 1) * 100;

export function addLog(state, text, now = Date.now(), cfg = BOURSE) { state.log.unshift({ t: now, text }); if (state.log.length > cfg.logMax) state.log.length = cfg.logMax; }

export function movePrice(state, id, pct, cfg = BOURSE) {
  const stock = state.stocks[id];
  stock.price = Math.max(1, stock.price * (1 + pct / 100));
  stock.history.push(stock.price);
  if (stock.history.length > cfg.historyMax) stock.history.shift();
}

// Variation du cours choisi (boutons +/−, aléatoire).
export function marketMove(state, pct, label, fmt, now) {
  const id = state.selected;
  movePrice(state, id, pct);
  addLog(state, `${id} : ${label} (${pct > 0 ? '+' : ''}${pct} %). Nouveau cours : ${fmt.euro(state.stocks[id].price)}.`, now);
}

export function randomPct(rng = Math.random, cfg = BOURSE) { return cfg.randomMovesPct[Math.floor(rng() * cfg.randomMovesPct.length)]; }

export function shock(state, rng = Math.random, now, cfg = BOURSE) {
  const parts = cfg.stocks.map(s => { const pct = Math.round(rng() * cfg.shockRangePct * 2 - cfg.shockRangePct) || 2; movePrice(state, s.id, pct); return `${s.id} ${pct > 0 ? '+' : ''}${pct} %`; });
  addLog(state, `🌪️ Choc de marché : ${parts.join(' · ')}.`, now);
}

// Épreuve : ajoute ou retire des liquidités sans toucher aux cours. Renvoie { error } ou { ok }.
export function recordResult(state, i, won, amount, fmt, now) {
  const team = state.teams[i];
  if (!(amount > 0)) return { error: 'Indique une somme pour l’épreuve' };
  if (!won && team.cash <= 0) return { error: `${team.name} n’a plus de liquidités` };
  if (won) { team.cash += amount; addLog(state, `${team.name} gagne l’épreuve : +${fmt.euro(amount)} de liquidités.`, now); }
  else { const lost = Math.min(amount, team.cash); team.cash -= lost; addLog(state, `${team.name} perd l’épreuve : −${fmt.euro(lost)} de liquidités.`, now); }
  return { ok: true };
}

// Achat / vente (kind : 'buy', 'sell' ou 'sellAll'). Le cours bouge au prorata de la somme échangée.
export function trade(state, i, stockId, kind, amount, fmt, now, cfg = BOURSE) {
  const team = state.teams[i], stock = state.stocks[stockId];
  let qty, traded;
  if (kind === 'buy') {
    if (!(amount > 0)) return { error: 'Indique un montant à investir' };
    traded = Math.min(amount, team.cash);
    if (traded < 0.01) return { error: `${team.name} n’a plus de liquidités` };
    qty = traded / stock.price;
  } else {
    const held = team.shares[stockId];
    if (held < 1e-6) return { error: `${team.name} ne détient pas d’action ${stockId}` };
    if (kind === 'sell' && !(amount > 0)) return { error: 'Indique un montant à vendre' };
    qty = kind === 'sellAll' ? held : Math.min(amount / stock.price, held);
    traded = qty * stock.price;
  }
  if (kind === 'buy') { team.shares[stockId] += qty; team.cash -= traded; }
  else { team.shares[stockId] -= qty; if (team.shares[stockId] < 1e-6) team.shares[stockId] = 0; team.cash += traded; }
  const impact = Math.min(cfg.maxImpactPct, (traded / 100) * cfg.impactPctPer100Eur), pct = kind === 'buy' ? impact : -impact;
  movePrice(state, stockId, pct);
  addLog(state, `${team.name} ${kind === 'buy' ? 'achète' : 'vend'} ${fmt.num(qty)} ${stockId} pour ${fmt.euro(traded)} : le cours ${pct > 0 ? 'monte' : 'baisse'} de ${fmt.num(Math.abs(pct))} % → ${fmt.euro(stock.price)}.`, now);
  return { ok: true };
}

export function renameTeam(state, i, name, now) {
  const clean = String(name || '').trim().slice(0, 30), team = state.teams[i];
  if (!clean || clean === team.name) return false;
  addLog(state, `${team.name} s’appelle désormais ${clean}.`, now);
  team.name = clean;
  return true;
}

export const formatters = {
  euro: n => new Intl.NumberFormat('fr-BE', { style: 'currency', currency: 'EUR' }).format(n),
  num: (n, d = 2) => n.toFixed(d).replace('.', ',')
};
