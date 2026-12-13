// Page publique « horaires scouts » : aucune connexion. Le jeton secret est dans le fragment de l'URL.
import { config } from './config/staff.config.js';
import { applyTheme, loadCachedTheme } from './lib/theme.js';
import { dateText, timeText, groupByMonth, scoutFeedUrl, toWebcal } from './lib/scout-schedule.js';
import { esc } from './lib/escape-html.js';

applyTheme(loadCachedTheme());
document.title = `Horaires · ${config.staffName}`;
document.querySelector('.brand-mark').textContent = (config.staffName.trim()[0] || 'S').toUpperCase();
document.querySelector('#scout-staff').textContent = config.staffName;
const main = document.querySelector('#scout-main');
const token = decodeURIComponent(location.hash.slice(1));

const card = row => {
  const when = [timeText(row), row.location].filter(Boolean);
  return `<article class="scout-card"><span class="scout-kind">${esc(row.kind)}</span><h3>${esc(dateText(row.starts_at, row.ends_at))}</h3>${when.length ? `<p class="scout-when">${when.map(esc).join(' · ')}</p>` : ''}${row.note ? `<div class="scout-note"><strong>Note pour les scouts</strong><p>${esc(row.note)}</p></div>` : ''}</article>`;
};

const calendarBlock = () => {
  const url = scoutFeedUrl(config.url, token);
  return `<section class="scout-sync"><div><strong>Dans mon agenda</strong><p>Reçois automatiquement les nouvelles activités dans ton calendrier.</p></div><div class="scout-sync-actions"><a class="button" href="${esc(toWebcal(url))}">Ajouter à mon agenda</a><button type="button" class="button secondary" id="scout-copy-feed">Copier le lien</button></div><p class="muted" id="scout-sync-help"><small>iPhone / Mac : touche « Ajouter », puis « S’abonner ». Google Agenda : Autres agendas → À partir de l’URL → colle le lien copié.</small></p></section>`;
};
function bindCalendar() {
  const button = document.querySelector('#scout-copy-feed'); if (!button) return;
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(scoutFeedUrl(config.url, token)); button.textContent = 'Lien copié ✓'; }
    catch { document.querySelector('#scout-sync-help').textContent = scoutFeedUrl(config.url, token); }
  };
}

async function load() {
  if (!config.url || !config.key) return fail('Cette page n’est pas configurée.');
  if (token.length < 32) return fail('Lien incomplet. Demande-le à ton staff.');
  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/scout_schedule`, {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', apikey: config.key },
      body: JSON.stringify({ p_token: token })
    });
    if (!response.ok) return fail('Ce lien n’est plus valide. Demande le nouveau lien à ton staff.');
    const rows = await response.json();
    main.innerHTML = (rows.length ? calendarBlock() : '') + (rows.length
      ? groupByMonth(rows).map(group => `<section><h2>${esc(group.label)}</h2>${group.items.map(card).join('')}</section>`).join('')
      : '<p class="muted">Aucune activité annoncée pour le moment.</p>');
    bindCalendar();
  } catch {
    fail('Impossible de charger les horaires. Vérifie ta connexion et réessaie.');
  }
}
function fail(message) { main.innerHTML = `<p class="notice" role="alert">${esc(message)}</p>`; }
load();
window.addEventListener('hashchange', () => location.reload());
