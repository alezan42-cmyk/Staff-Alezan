// Logique pure des albums photo (rôle Photos) : saison, état de fraîcheur, rapprochement avec le calendrier.
import { planKind } from './camp-plan-suggestions.js';

const pad = n => String(n).padStart(2, '0');
const endOf = event => event.ends_at || event.starts_at;

// « 2026-2027 » avec début en août → du 2026-08-01 au 2027-07-31.
export function seasonRange(season, firstMonth = 8) {
  const [from] = String(season).split('-').map(Number);
  const start = `${from}-${pad(firstMonth)}-01`;
  const endYear = firstMonth === 1 ? from : from + 1;
  const endMonth = firstMonth === 1 ? 12 : firstMonth - 1;
  const lastDay = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
  return { start, end: `${endYear}-${pad(endMonth)}-${pad(lastDay)}` };
}

export function daysBetween(fromISO, toISO) {
  return Math.round((Date.parse(`${toISO}T12:00:00Z`) - Date.parse(`${fromISO}T12:00:00Z`)) / 86400000);
}

// missing : pas de lien ; never : lien mais aucune photo signalée ; stale : trop ancien ; fresh : à jour.
export function albumFreshness(album, todayISO, reminderDays) {
  if (!album?.url) return { state: 'missing', days: null };
  if (!album.last_added_on) return { state: 'never', days: null };
  const days = Math.max(0, daysBetween(album.last_added_on, todayISO));
  return { state: days > reminderDays ? 'stale' : 'fresh', days };
}

export const isHttpsUrl = value => {
  try { return new URL(String(value).trim()).protocol === 'https:'; } catch { return false; }
};

// Organise la page : albums permanents, albums par événement du calendrier (camps, hikes) et albums sans événement.
export function albumPlan({ season, albums, events, todayISO, permanent, eventKinds, reminderDays, firstMonth }) {
  const range = seasonRange(season, firstMonth);
  const mine = albums.filter(album => album.season === season);
  const permanentSlots = permanent.map(def => {
    const album = mine.find(a => a.kind === def.kind) || null;
    return { def, album, freshness: albumFreshness(album, todayISO, reminderDays) };
  });
  const rules = eventKinds.map(k => [k.word, k.kind]);
  const used = new Set();
  const activities = events
    .filter(event => !event.audience_ids?.length && event.starts_at <= range.end && endOf(event) >= range.start)
    .map(event => ({ event, kind: planKind(event, rules) }))
    .filter(item => item.kind)
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at))
    .map(({ event, kind }) => {
      const album = mine.find(a => !used.has(a.id) && a.kind === kind && a.event_start === event.starts_at && a.event_end === endOf(event)) || null;
      if (album) used.add(album.id);
      const state = endOf(event) < todayISO ? 'past' : event.starts_at > todayISO ? 'upcoming' : 'ongoing';
      return { kind, event, album, state, start: event.starts_at, end: endOf(event) };
    });
  const permanentKinds = new Set(permanent.map(p => p.kind));
  const others = mine.filter(a => !permanentKinds.has(a.kind) && !used.has(a.id)).sort((a, b) => (a.event_start || '').localeCompare(b.event_start || '') || a.title.localeCompare(b.title, 'fr-BE'));
  const groups = eventKinds.map(k => ({ ...k, items: activities.filter(item => item.kind === k.kind) })).filter(g => g.items.length);
  const toFill = permanentSlots.filter(s => ['missing', 'never', 'stale'].includes(s.freshness.state));
  const toCreate = activities.filter(item => !item.album && item.state !== 'upcoming');
  return { range, permanent: permanentSlots, groups, others, toFill, toCreate };
}
