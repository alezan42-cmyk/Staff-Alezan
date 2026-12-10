// Audience d'un événement : tout le staff (liste vide) ou des personnes précises. Règles pures, testées.
// La base applique la même règle (private.can_see_event) : visible par les personnes ciblées et par le créateur.
export const personLabel = person => String(person?.totem || person?.name || person?.display_name || '').trim();

export function eventVisibleTo(event, userId) {
  const audience = event?.audience_ids || [];
  return audience.length === 0 || audience.includes(userId) || event?.created_by === userId;
}

export function audienceFromForm(mode, ids) {
  if (mode !== 'some') return [];
  const list = [...new Set([].concat(ids || []).filter(Boolean))];
  if (!list.length) throw new Error('Choisis au moins une personne, ou « Tout le staff ».');
  return list;
}

export function audienceLabel(event, people) {
  const audience = event?.audience_ids || [];
  if (!audience.length) return '';
  return audience.map(id => people.find(p => p.id === id)).filter(Boolean).map(personLabel).filter(Boolean).join(', ') || 'Personnel';
}
