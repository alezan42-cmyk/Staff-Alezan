// Agenda du calendrier : logique pure (testable), sans DOM.
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const endOf = event => event.ends_at || event.starts_at;
const ymd = iso => String(iso).split('-').map(Number);

export function overlaps(event, fromISO, toISO) {
  return event.starts_at <= toISO && endOf(event) >= fromISO;
}

// Événements à lister : tout le mois, ou un seul jour choisi dans la grille.
// Un événement n'apparaît qu'une fois, au jour où il commence (ou le premier jour affiché s'il a commencé avant).
export function agendaGroups(events, monthStartISO, monthEndISO, selectedDay = null) {
  const from = selectedDay || monthStartISO, to = selectedDay || monthEndISO;
  const groups = new Map();
  events.filter(event => overlaps(event, from, to))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || String(a.starts_time || '').localeCompare(String(b.starts_time || '')) || String(a.title).localeCompare(String(b.title)))
    .forEach(event => {
      const key = event.starts_at < from ? from : event.starts_at;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    });
  return [...groups].map(([key, items]) => ({ key, items }));
}

export function dayHeading(key, todayKey) {
  const [y, m, d] = ymd(key);
  const text = `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
  return { text: text[0].toUpperCase() + text.slice(1), relative: key === todayKey ? 'Aujourd’hui' : '' };
}

const hhmm = value => String(value || '').slice(0, 5);
export function timeBlock(event) {
  if (event.all_day || !event.starts_time) return { main: 'Journée', sub: '' };
  return { main: hhmm(event.starts_time), sub: event.ends_time ? hhmm(event.ends_time) : '' };
}

export function rangeText(event) {
  const end = endOf(event);
  if (end === event.starts_at) return '';
  const [, m1, d1] = ymd(event.starts_at), [, m2, d2] = ymd(end);
  return `${d1} ${MONTHS[m1 - 1].slice(0, 4)}. → ${d2} ${MONTHS[m2 - 1].slice(0, 4)}.`;
}

// Types proposés : ceux de la configuration + ceux déjà utilisés dans des événements (ajoutés à la volée).
export function kindOptions(configured, used, current = '') {
  const seen = new Set(), list = [];
  for (const kind of [...configured, ...used, current]) {
    const value = String(kind || '').trim();
    if (value && !seen.has(value.toLowerCase())) { seen.add(value.toLowerCase()); list.push(value); }
  }
  return list;
}

export const NEW_KIND = '__new__';
export function resolveKind(selected, typed) {
  const value = selected === NEW_KIND ? String(typed || '').trim() : String(selected || '').trim();
  return value.slice(0, 40);
}
