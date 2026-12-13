// Page publique des horaires scouts : mise en forme pure (testable), sans donnée personnelle.
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const parts = iso => { const [y, m, d] = String(iso).split('-').map(Number); return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
const hhmm = t => String(t || '').slice(0, 5);

export function dateText(startISO, endISO) {
  const a = parts(startISO), b = parts(endISO || startISO);
  const one = p => `${DAYS[p.dow]} ${p.d} ${MONTHS[p.m - 1]}`;
  if (!endISO || endISO === startISO) return one(a);
  if (a.y === b.y && a.m === b.m) return `du ${DAYS[a.dow]} ${a.d} au ${DAYS[b.dow]} ${b.d} ${MONTHS[b.m - 1]}`;
  return `du ${one(a)} au ${one(b)}`;
}

export function timeText(row) {
  if (row.all_day) return 'Toute la journée';
  const s = hhmm(row.starts_time), e = hhmm(row.ends_time);
  if (s && e) return `${s} – ${e}`;
  return s ? `à partir de ${s}` : '';
}

export function monthKey(iso) { const p = parts(iso); return `${p.y}-${String(p.m).padStart(2, '0')}`; }
export function monthLabel(key) { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}`; }

export function groupByMonth(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = monthKey(row.starts_at);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups].map(([key, items]) => ({ key, label: monthLabel(key), items }));
}

// Lien à partager : le jeton est dans le fragment (#), donc jamais envoyé aux serveurs ni dans les en-têtes Referer.
export function shareUrl(pageHref, token) {
  const url = new URL('horaires.html', pageHref);
  url.search = ''; url.hash = token;
  return url.href;
}

// Abonnement agenda (iPhone, Google Agenda, Outlook) : même jeton, servi par la fonction Edge calendar-feed.
export function scoutFeedUrl(baseUrl, token) {
  return `${baseUrl}/functions/v1/calendar-feed?token=${encodeURIComponent(token)}&audience=scouts`;
}
export const toWebcal = url => url.replace(/^https?:/, 'webcal:');
