// Programme de réunion : règles pures (testées) partagées par l'interface.
export const MAX_GAMES = 30;

// Clé qui identifie un chef dans « responsible_names » : son totem, à défaut son nom affiché.
export const responsibleKey = person => String(person?.totem || person?.name || person?.display_name || '').trim();

export function isResponsible(event, person) {
  const key = responsibleKey(person);
  return Boolean(key) && (event?.responsible_names || []).includes(key);
}

// Prochain événement (aujourd'hui compris) ; ordre par date puis heure.
export function nextMeeting(events, today) {
  return [...(events || [])]
    .filter(e => (e.ends_at || e.starts_at) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || String(a.starts_time || '').localeCompare(String(b.starts_time || '')))[0] || null;
}

// Nettoie la liste de jeux : nom obligatoire, lien http(s) uniquement, doublons retirés.
export function cleanGames(list) {
  const seen = new Set(), out = [];
  for (const item of Array.isArray(list) ? list : []) {
    const name = String(item?.name || '').trim().slice(0, 120);
    if (!name) continue;
    let url = String(item?.url || '').trim();
    if (url && !/^https?:\/\//i.test(url)) url = '';
    const key = `${name.toLowerCase()}|${url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, url: url.slice(0, 500) });
    if (out.length >= MAX_GAMES) break;
  }
  return out;
}

// Événements à venir dont la personne est responsable et pour lesquels il reste à poster le programme
// (ni programme, ni document de réunion déjà joint à l'événement).
export function eventsNeedingProgram(events, programs, person, today) {
  const done = new Set((programs || []).map(p => p.event_id));
  return (events || [])
    .filter(e => (e.ends_at || e.starts_at) >= today && !done.has(e.id) && !e.file_url && isResponsible(e, person))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || String(a.starts_time || '').localeCompare(String(b.starts_time || '')));
}

export function parseGames(json) {
  try { return cleanGames(JSON.parse(json || '[]')); } catch { return []; }
}
