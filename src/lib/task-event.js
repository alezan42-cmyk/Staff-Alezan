// Échéance d'une tâche liée à un événement du calendrier. Logique pure, testée.
import { addDays } from './recurrence.js';

// Même règle que private.event_key() en base : reconnaît « Semaine Vélo 🚴 » et « semaine vélo 2028 » comme le même rendez-vous.
export const eventKey = title => String(title || '').toLowerCase().replace(/20[0-9][0-9]/g, '').replace(/[^a-z0-9àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ]+/g, '');

export const isStaffEvent = event => !event.audience_ids?.length;
export const dueFromEvent = (event, offsetDays) => addDays(event.starts_at, -(Number(offsetDays) || 0));

const seasonOf = iso => { const [y, m] = iso.split('-').map(Number), start = m >= 8 ? y : y - 1; return `${start}-${start + 1}`; };
// L'édition de l'événement qui tombe dans la saison (la première s'il y en a plusieurs).
export function eventForSeason(events, title, season) {
  const key = eventKey(title);
  if (!key) return null;
  return events.filter(event => isStaffEvent(event) && eventKey(event.title) === key && seasonOf(event.starts_at) === season).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] || null;
}

// Événements proposés : à venir, plus celui déjà choisi. Une série hebdomadaire ne montre que ses prochaines dates.
export function eventChoices(events, today, currentId = null, perSeries = 4) {
  const seen = new Map();
  return events.filter(event => event.id === currentId || isStaffEvent(event) && (event.ends_at || event.starts_at) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .filter(event => { if (!event.series_id || event.id === currentId) return true; const n = (seen.get(event.series_id) || 0) + 1; seen.set(event.series_id, n); return n <= perSeries; });
}

export function offsetLabel(offsets, days) {
  const found = offsets.find(([value]) => value === Number(days));
  return found ? found[1] : `${days} jours avant`;
}
