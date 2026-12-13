// Suggestions de plans de camp / hike à partir des événements du calendrier (logique pure, testable).
const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const endOf = event => event.ends_at || event.starts_at;

export function planKind(event, rules) {
  const haystack = ` ${normalize(event.scout_kind)} ${normalize(event.title)} `.replace(/[^a-z0-9]+/g, ' ');
  // mot entier (avec pluriel) : « camp » reconnaît « Camp de Noël » mais pas « Campagne »
  for (const [word, kind] of rules) if (haystack.includes(` ${normalize(word)} `) || haystack.includes(` ${normalize(word)}s `)) return kind;
  return null;
}

// Événements à venir de type camp / hike / veillée, ouverts à tout le staff, qui n'ont pas encore de plan aux mêmes dates.
export function planSuggestions({ events, plans, todayISO, rules }) {
  const planned = new Set(plans.map(plan => `${plan.start_date}|${plan.end_date}`));
  return events
    .filter(event => !event.audience_ids?.length && endOf(event) >= todayISO && !planned.has(`${event.starts_at}|${endOf(event)}`))
    .map(event => ({ event, kind: planKind(event, rules) }))
    .filter(item => item.kind)
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at))
    .map(({ event, kind }) => ({ title: event.title.trim(), start: event.starts_at, end: endOf(event), kind, label: event.scout_kind || '' }));
}
