// Défi vélo : carte « classement » sur Accueil et page de validation des km (rôle Site).
import { CYCLING } from '../config/cycling.config.js';
import { PERIODS, computeRanking, fetchCyclingData, callValidation } from '../lib/cycling.js';
import { esc } from '../lib/escape-html.js';

const nf = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 1 });
const km = n => `${nf.format(n)} km`;
const MEDALS = ['🥇', '🥈', '🥉'];
const list = rows => rows.length
  ? `<ol class="cycling-list">${rows.slice(0, CYCLING.topN).map((r, i) => `<li><span class="cycling-rank">${MEDALS[i] || i + 1}</span><span class="cycling-name">${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span><b>${km(r.km)}</b></li>`).join('')}</ol>`
  : '<p class="subheading">Pas encore de km sur cette période.</p>';

export function cyclingHomeCard() {
  return `<section class="card" id="cycling-card"><div class="list-head"><div><h2>${esc(CYCLING.title)}</h2><p class="subheading" style="margin-top:5px">Classement public des km validés.</p></div><div class="page-actions"><div class="segmented" role="tablist" aria-label="Période">${PERIODS.map(([value, label], i) => `<button type="button" role="tab" data-period="${value}" aria-selected="${i === 0}">${label}</button>`).join('')}</div><a class="button secondary small" href="${esc(CYCLING.siteUrl)}" target="_blank" rel="noopener">Ouvrir le site ↗</a></div></div>
  <div id="cycling-pending"></div><div id="cycling-body" class="subheading">Chargement…</div></section>`;
}

// supabase : client Staff ; onOpenValidation : ouvre la page de validation (si l'utilisateur en a le droit).
export async function mountCyclingHome(root, { supabase, onOpenValidation }) {
  const body = root.querySelector('#cycling-body');
  let data = null, period = PERIODS[0][0];
  const paint = () => {
    const r = computeRanking(data, period);
    body.className = '';
    body.innerHTML = `<div class="cycling-total"><b>${km(r.total)}</b><span>au total sur la période</span></div><div class="cycling-cols"><div><h3>Patrouilles</h3>${list(r.patrols)}</div><div><h3>Scouts</h3>${list(r.scouts)}</div></div>`;
  };
  root.querySelector('.segmented').addEventListener('click', event => {
    const button = event.target.closest('[data-period]'); if (!button) return;
    period = button.dataset.period;
    root.querySelectorAll('[data-period]').forEach(b => b.setAttribute('aria-selected', String(b === button)));
    if (data) paint();
  });
  try { data = await fetchCyclingData(); paint(); }
  catch (error) { body.textContent = `${error.message}. Réessaie plus tard.`; }
  // Sorties en attente : visible seulement si l'utilisateur a le droit de valider.
  try {
    const { data: who } = await supabase.rpc('cycling_validator');
    if (!who?.allowed) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const { items } = await callValidation(sessionData.session.access_token, { action: 'list' });
    if (!items.length) return;
    root.querySelector('#cycling-pending').innerHTML = `<div class="cycling-alert"><span><b>${items.length}</b> sortie${items.length > 1 ? 's' : ''} à valider</span><button class="button small" id="cycling-open-validation">Valider les km</button></div>`;
    root.querySelector('#cycling-open-validation').onclick = onOpenValidation;
  } catch { /* le classement reste affiché sans l'alerte */ }
}

export function cyclingValidationPage() {
  return `<section class="card" id="cycling-validation"><div class="list-head"><div><h2>Validation des km du défi vélo</h2><p class="subheading" style="margin-top:5px">Sorties en attente sur le site vélo. Valide si la preuve (capture, lien Strava) correspond ; refuser supprime la sortie. Chaque décision est enregistrée avec ton nom.</p></div><button class="button secondary small" id="cycling-refresh">Actualiser</button></div><div class="notice" id="cycling-notice" aria-live="polite"></div><div id="cycling-items" class="subheading">Chargement…</div></section>`;
}

export async function mountCyclingValidation(root, { supabase }) {
  const items = root.querySelector('#cycling-items'), notice = root.querySelector('#cycling-notice');
  const token = async () => (await supabase.auth.getSession()).data.session.access_token;
  async function load() {
    items.className = 'subheading'; items.textContent = 'Chargement…';
    try {
      const { items: rows } = await callValidation(await token(), { action: 'list' });
      items.className = '';
      items.innerHTML = rows.length ? rows.map(row => `<article class="cycling-item" data-id="${esc(row.id)}"><div class="row-main"><strong>${esc(row.who)}${row.patrol ? ` · ${esc(row.patrol)}` : ''}</strong><span>${esc(row.ride_date)} · ${esc(row.sport)} · <b>${km(row.km)}</b>${row.elevation_m ? ` · ${esc(row.elevation_m)} m D+` : ''}</span>${row.note ? `<span>${esc(row.note)}</span>` : ''}<span class="cycling-proofs">${row.proof_url ? `<a href="${esc(row.proof_url)}" target="_blank" rel="noopener noreferrer">Voir la preuve</a>` : ''}${row.strava_link ? `<a href="${esc(row.strava_link)}" target="_blank" rel="noopener noreferrer">Lien Strava</a>` : ''}${!row.proof_url && !row.strava_link ? '<em>Aucune preuve jointe</em>' : ''}</span></div><div class="page-actions"><button class="button small" data-decision="approved">Valider</button><button class="button danger small" data-decision="rejected">Refuser</button></div></article>`).join('') : '<div class="empty">Aucune sortie en attente. 🎉</div>';
    } catch (error) { items.className = ''; items.innerHTML = `<div class="empty">${esc(error.message)}</div>`; }
  }
  items.addEventListener('click', async event => {
    const button = event.target.closest('[data-decision]'); if (!button) return;
    const card = button.closest('[data-id]'), approved = button.dataset.decision === 'approved';
    if (!approved && !confirm('Refuser supprime définitivement cette sortie. Continuer ?')) return;
    card.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      await callValidation(await token(), { action: 'set', id: card.dataset.id, status: button.dataset.decision });
      notice.textContent = approved ? 'Sortie validée.' : 'Sortie refusée.';
      card.remove();
      if (!items.querySelector('.cycling-item')) items.innerHTML = '<div class="empty">Aucune sortie en attente. 🎉</div>';
    } catch (error) { notice.textContent = error.message; card.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  });
  root.querySelector('#cycling-refresh').onclick = load;
  await load();
}
