// Outil « Bourse des patrouilles » : jeu de bourse pour les patrouilles (épreuves → liquidités, achats / ventes → cours).
// Écran de jeu pour les animateurs + « écran des cours » plein écran pour le projecteur (autre onglet, même navigateur).
// Réglages : src/config/bourse.config.js. Logique testée : src/lib/bourse.js. Sauvegarde locale du navigateur uniquement.
import './bourse.css';
import { BOURSE } from '../config/bourse.config.js';
import { freshState, normalizeState, portfolio, total, rankTeams, changePct, marketMove, randomPct, shock, recordResult, trade, renameTeam, addLog, formatters as fmt } from '../lib/bourse.js';
import { esc } from '../lib/escape-html.js';
import { config } from '../config/staff.config.js';

const { euro, num } = fmt;
const CHANNEL = 'alz-scout-market';
const pctTxt = n => (n > -0.05 ? '+' : '−') + num(Math.abs(n), 1) + ' %';
const time = t => (t ? new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : '');
const stockById = id => BOURSE.stocks.find(s => s.id === id);
const teamColor = i => BOURSE.teamColors[i % BOURSE.teamColors.length];
const symbols = () => BOURSE.stocks.map(s => s.id).join(', ');

function loadState() {
  try { const saved = normalizeState(JSON.parse(localStorage.getItem(BOURSE.storageKey))); if (saved) return saved; } catch { /* sauvegarde absente ou illisible */ }
  return freshState();
}

// ---------------------------------------------------------------- écran de jeu
export function renderBourse() {
  return `<div class="bourse"><div class="wrap">
  <header class="head"><div class="brand"><div class="logo">B</div><div><h2 style="margin:0;font-size:19px">${esc(BOURSE.title)}</h2><div class="tag">${esc(config.staffName)}</div></div></div>
    <div class="headbtns"><button data-b="undo" class="gray" title="Annuler la dernière action (Ctrl+Z)">↶ Annuler</button><button data-b="openMarket">Écran des cours ↗</button></div></header>
  <section class="intro"><h2>Choisissez vos investissements !</h2><p>Chaque patrouille choisit ses actions. Les épreuves changent les liquidités ; les achats, les ventes et les boutons du marché font bouger les cours.</p></section>
  <section class="layout">
    <article class="card"><div class="priceLine"><div><h3 data-b="chartTitle">Cours de l’action</h3><div class="muted" data-b="chartSub"></div></div><div class="price" data-b="price"></div></div>
      <div class="chips" data-b="chips"></div><div class="chart"><canvas data-b="chart" aria-label="Évolution du cours de l’action sélectionnée"></canvas></div>
      <div class="row"><button data-b="up">+ ${BOURSE.marketStepPct} %</button><button data-b="down" class="red">− ${BOURSE.marketStepPct} %</button><button data-b="random" class="gray">🎲 Aléatoire</button><button data-b="shock" class="gray" title="Variation aléatoire de toutes les actions">🌪️ Choc sur tout le marché</button></div></article>
    <div class="side">
      <article class="card"><h3>Classement</h3><div class="muted">Valeur totale = liquidités + portefeuille, et évolution depuis le départ.</div><ol class="rank" data-b="rank"></ol></article>
      <article class="card"><h3>Préparer la partie</h3><div class="basebox"><label>Budget de départ (€)<input data-b="base" type="number" min="0" step="50" value="${BOURSE.startBudget}"></label><button data-b="newGame">Nouvelle partie</button></div>
        <details class="note"><summary>Règles du marché</summary><p><b>Épreuve :</b> ajoute ou retire de l’argent sans toucher aux cours.<br><b>Achat :</b> fait monter le cours de l’action achetée.<br><b>Vente :</b> fait baisser le cours de l’action vendue.<br>Le cours varie au prorata de la somme : ${BOURSE.impactPctPer100Eur} % par 100 € échangés, maximum ${BOURSE.maxImpactPct} % par transaction.</p></details></article>
    </div>
    <article class="card teams"><h3>Les patrouilles</h3><div class="muted">Choisis une action dans la fiche de la patrouille pour investir ou vendre. ✎ pour renommer.</div><div class="teamgrid" data-b="teams"></div></article>
  </section>
  <article class="card" style="margin-top:14px"><h3>Journal de la partie</h3><div class="log" data-b="log"></div></article>
  <div class="footer">${esc(BOURSE.stocks.map(s => s.name).join(', '))} : chaque section a son action. Les données sont sauvegardées dans ce navigateur uniquement.</div>
  </div><div class="toast" data-b="toast" role="status" aria-live="polite"></div></div>`;
}

export function mountBourse(root) {
  const q = name => root.querySelector(`[data-b="${name}"]`);
  let state = loadState(), undoStack = [], ui = [], toastTimer;
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
  try { undoStack = JSON.parse(localStorage.getItem(`${BOURSE.storageKey}-undo`)) || []; } catch { /* pas d'historique */ }
  const syncUi = () => { ui = state.teams.map((_, i) => ui[i] || { stock: BOURSE.stocks[0].id, trade: 100, amount: 100 }); };
  const toast = message => { const el = q('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200); };
  const snapshot = () => { undoStack.push(JSON.stringify(state)); if (undoStack.length > BOURSE.undoMax) undoStack.shift(); };
  const save = () => { try { localStorage.setItem(BOURSE.storageKey, JSON.stringify(state)); localStorage.setItem(`${BOURSE.storageKey}-undo`, JSON.stringify(undoStack)); } catch { /* stockage plein ou bloqué */ } channel?.postMessage(state); };
  // Applique une action du modèle : instantané pour « Annuler » seulement si elle réussit.
  const act = fn => { const backup = JSON.stringify(state), result = fn(); if (result?.error) { toast(result.error); return; } undoStack.push(backup); if (undoStack.length > BOURSE.undoMax) undoStack.shift(); render(); };

  function teamCard(team, i, rank) {
    const u = ui[i], inv = portfolio(state, team);
    const holdings = BOURSE.stocks.filter(s => team.shares[s.id] > 1e-4).map(s => `<span class="hold" style="--c:${s.color}">${s.id} ${num(team.shares[s.id])} · ${euro(team.shares[s.id] * state.stocks[s.id].price)}</span>`).join('') || '<span class="muted">Aucune action détenue</span>';
    return `<section class="team" style="--team:${teamColor(i)}">
      <div class="topline"><span class="name">${esc(team.name)}<button class="link" data-act="rename" data-i="${i}" title="Renommer" aria-label="Renommer ${esc(team.name)}">✎</button></span><span class="badge">#${rank}</span></div>
      <div class="total">${euro(team.cash + inv)}</div>
      <div class="details"><span>Liquidités <b>${euro(team.cash)}</b></span><span>Bourse <b>${euro(inv)}</b></span></div>
      <div class="holdings">${holdings}</div>
      <div class="sub">Résultat d’épreuve</div>
      <div class="btnrow"><input type="number" min="0" step="10" value="${u.amount}" data-field="amount" data-i="${i}" aria-label="Somme de l’épreuve pour ${esc(team.name)}"><button data-act="win" data-i="${i}">Gagné +</button><button class="red" data-act="lose" data-i="${i}">Perdu −</button></div>
      <div class="investment"><div class="sub">Bourse</div>
        <div class="btnrow"><select data-field="stock" data-i="${i}" aria-label="Action choisie par ${esc(team.name)}">${BOURSE.stocks.map(s => `<option value="${s.id}"${s.id === u.stock ? ' selected' : ''}>${s.id} · ${esc(s.name)} (${euro(state.stocks[s.id].price)})</option>`).join('')}</select><input type="number" min="0" step="10" value="${u.trade}" data-field="trade" data-i="${i}" aria-label="Montant pour ${esc(team.name)}"></div>
        <div class="btnrow"><button data-act="buy" data-i="${i}">Acheter</button><button class="gray" data-act="sell" data-i="${i}">Vendre</button><button class="gray" data-act="sellAll" data-i="${i}"${team.shares[u.stock] > 1e-6 ? '' : ' disabled'}>Tout vendre</button></div></div></section>`;
  }

  function draw() {
    const canvas = q('chart'); if (!canvas || !canvas.offsetParent) return;
    const rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width, h = rect.height, pad = { l: 48, r: 12, t: 12, b: 14 }, stock = stockById(state.selected), values = state.stocks[state.selected].history;
    const lo = Math.min(...values, stock.price), hi = Math.max(...values, stock.price), margin = (hi - lo || 10) * 0.2, min = Math.max(0, lo - margin), max = hi + margin;
    const X = i => pad.l + i * (w - pad.l - pad.r) / Math.max(1, values.length - 1), Y = n => pad.t + (max - n) * (h - pad.t - pad.b) / (max - min);
    ctx.clearRect(0, 0, w, h); ctx.font = '10px system-ui'; ctx.lineWidth = 1;
    for (let j = 0; j < 4; j++) { const n = min + (max - min) * j / 3, y = Y(n); ctx.strokeStyle = '#e4e6dc'; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); ctx.fillStyle = '#748078'; ctx.fillText(`${n.toFixed(0)} €`, 2, y + 3); }
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#a9b3aa'; ctx.beginPath(); ctx.moveTo(pad.l, Y(stock.price)); ctx.lineTo(w - pad.r, Y(stock.price)); ctx.stroke(); ctx.setLineDash([]);
    const path = () => { ctx.beginPath(); values.forEach((n, i) => (i ? ctx.lineTo(X(i), Y(n)) : ctx.moveTo(X(i), Y(n)))); };
    const gradient = ctx.createLinearGradient(0, pad.t, 0, h - pad.b); gradient.addColorStop(0, `${stock.color}33`); gradient.addColorStop(1, `${stock.color}00`);
    path(); ctx.lineTo(X(values.length - 1), h - pad.b); ctx.lineTo(X(0), h - pad.b); ctx.closePath(); ctx.fillStyle = gradient; ctx.fill();
    path(); ctx.strokeStyle = stock.color; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(values.length - 1), Y(values[values.length - 1]), 4, 0, Math.PI * 2); ctx.fillStyle = stock.color; ctx.fill();
  }

  function render() {
    syncUi();
    const selected = state.selected, stock = stockById(selected), current = state.stocks[selected], change = changePct(state, stock);
    q('chips').innerHTML = BOURSE.stocks.map(s => { const c = changePct(state, s); return `<button class="chip${s.id === selected ? ' active' : ''}" data-stock="${s.id}" style="--c:${s.color}"><span class="chip-id">${s.id}</span><span class="chip-price">${euro(state.stocks[s.id].price)}</span><span class="chip-ch ${c >= 0 ? 'up' : 'down'}">${pctTxt(c)}</span></button>`; }).join('');
    q('chartTitle').textContent = `Cours de ${stock.name} (${stock.id})`;
    q('chartSub').innerHTML = `Ouverture : ${euro(stock.price)} · <b class="${change >= 0 ? 'up' : 'down'}">${pctTxt(change)}</b>`;
    q('price').textContent = euro(current.price);
    const ranked = rankTeams(state);
    q('rank').innerHTML = ranked.map((r, k) => { const d = state.start ? (r.total / state.start - 1) * 100 : null; return `<li><span class="pos">${k + 1}</span><span class="rname" style="color:${teamColor(r.i)}">${esc(r.team.name)}</span><span class="rtot">${euro(r.total)}</span><span class="rch ${d >= 0 ? 'up' : 'down'}">${d == null ? '' : pctTxt(d)}</span></li>`; }).join('');
    q('teams').innerHTML = state.teams.map((team, i) => teamCard(team, i, ranked.findIndex(r => r.i === i) + 1)).join('');
    q('undo').disabled = !undoStack.length;
    q('log').innerHTML = state.log.map(x => `<div><span class="time">${time(x.t)}</span>${esc(x.text)}</div>`).join('') || '<div class="muted">Les résultats et mouvements du marché apparaîtront ici.</div>';
    draw(); save();
  }

  function undo() {
    if (!undoStack.length) return toast('Rien à annuler');
    state = normalizeState(JSON.parse(undoStack.pop())); q('base').value = state.start; syncUi(); render(); toast('Dernière action annulée');
  }

  q('chips').addEventListener('click', e => { const b = e.target.closest('[data-stock]'); if (b) { state.selected = b.dataset.stock; render(); } });
  q('teams').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const i = Number(b.dataset.i), action = b.dataset.act, u = ui[i];
    if (action === 'win' || action === 'lose') act(() => recordResult(state, i, action === 'win', u.amount, fmt));
    else if (action === 'rename') { const name = prompt('Nouveau nom de la patrouille :', state.teams[i].name); if (name != null) act(() => (renameTeam(state, i, name) ? {} : { error: 'Nom inchangé' })); }
    else act(() => trade(state, i, u.stock, action, u.trade, fmt));
  });
  q('teams').addEventListener('input', e => { const f = e.target.dataset.field; if (!f) return; const i = Number(e.target.dataset.i); if (f === 'stock') { ui[i].stock = e.target.value; render(); } else ui[i][f] = Math.max(0, Number(e.target.value) || 0); });
  q('teams').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.field === 'trade') { const i = Number(e.target.dataset.i); act(() => trade(state, i, ui[i].stock, 'buy', ui[i].trade, fmt)); } });
  q('up').onclick = () => act(() => marketMove(state, BOURSE.marketStepPct, 'hausse', fmt));
  q('down').onclick = () => act(() => marketMove(state, -BOURSE.marketStepPct, 'baisse', fmt));
  q('random').onclick = () => act(() => marketMove(state, randomPct(), 'variation aléatoire', fmt));
  q('shock').onclick = () => act(() => shock(state));
  q('newGame').onclick = () => {
    const value = Math.max(0, Number(q('base').value) || 0);
    if (!confirm(`Démarrer une nouvelle partie avec ${euro(value)} par patrouille ?\nLes noms sont conservés. (Annulable avec ↶)`)) return;
    snapshot(); state = freshState(value, state.teams.map(t => t.name)); addLog(state, `Nouvelle partie : ${euro(value)} de liquidités par patrouille.`); ui = []; render();
  };
  q('undo').onclick = undo;
  q('openMarket').onclick = () => window.open(`${location.origin}${location.pathname}#/outils/bourse-ecran`, '_blank');
  const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('input,select,textarea')) { e.preventDefault(); undo(); } };
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', draw);
  q('base').value = state.start; syncUi(); render();
  return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', draw); clearTimeout(toastTimer); channel?.close(); };
}

// ---------------------------------------------------------------- écran des cours (projecteur)
export function renderBourseScreen() {
  return `<div class="bourse"><section class="market-view">
  <div class="mk-head"><div><h1>${esc(BOURSE.title)}</h1><p>Cours en direct · ${esc(symbols())}</p></div><button data-b="fullscreen" class="gray">⛶ Plein écran</button></div>
  <div class="mk-layout"><div class="market-grid" data-b="grid"></div><aside class="mk-side"><div class="mk-panel"><h2>Classement</h2><ol data-b="rank"></ol></div><div class="mk-panel"><h2>Dernières nouvelles</h2><div data-b="news"></div></div></aside></div>
  <div class="market-status" data-b="status">En attente des cours…</div></section></div>`;
}

function sparkline(history, color, base) {
  const w = 300, h = 70, lo = Math.min(...history, base), hi = Math.max(...history, base), range = hi - lo || 1;
  const X = i => i * w / Math.max(1, history.length - 1), Y = n => h - 4 - (n - lo) / range * (h - 8);
  const points = history.map((n, i) => `${X(i).toFixed(1)},${Y(n).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${w}" y1="${Y(base)}" y2="${Y(base)}" stroke="#c9d0c7" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

export function mountBourseScreen(root) {
  const q = name => root.querySelector(`[data-b="${name}"]`), last = {};
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
  function paint(raw) {
    const data = normalizeState(raw); if (!data) return;
    q('grid').innerHTML = BOURSE.stocks.map(s => {
      const { price, history } = data.stocks[s.id], change = changePct(data, s), up = change >= 0, previous = last[s.id];
      const flash = previous == null || Math.abs(previous - price) < 1e-9 ? '' : price > previous ? ' flash-up' : ' flash-down';
      last[s.id] = price;
      return `<article class="market-tile${flash}" style="--stock-color:${s.color};--change-color:${up ? '#176b4a' : '#b8493d'}"><div><div class="market-name">${esc(s.name)}</div><div class="market-symbol">${s.id}</div></div><div><div class="market-price">${euro(price)}</div><div class="market-change">${up ? '▲' : '▼'} ${pctTxt(change)} depuis l’ouverture</div>${sparkline(history, s.color, s.price)}</div></article>`;
    }).join('');
    q('rank').innerHTML = rankTeams(data).map((r, k) => `<li><span class="pos">${['🥇', '🥈', '🥉'][k] || k + 1}</span><span class="rname">${esc(r.team.name)}</span><span class="rtot">${euro(r.total)}</span></li>`).join('');
    q('news').innerHTML = data.log.slice(0, 4).map(x => `<div class="news"><span class="time">${time(x.t)}</span>${esc(x.text)}</div>`).join('') || '<div class="news">La séance va commencer…</div>';
    q('status').textContent = `Mis à jour à ${new Date().toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  }
  const onStorage = e => { if (e.key === BOURSE.storageKey && e.newValue) { try { paint(JSON.parse(e.newValue)); } catch { /* valeur illisible */ } } };
  if (channel) channel.onmessage = e => { if (e.data?.stocks) paint(e.data); };
  window.addEventListener('storage', onStorage);
  q('fullscreen').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  paint(loadState());
  return () => { window.removeEventListener('storage', onStorage); channel?.close(); };
}
