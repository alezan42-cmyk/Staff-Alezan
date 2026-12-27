// Recherche du site : calculée dans le navigateur sur les données déjà chargées. Rien n'est envoyé ni mémorisé.
export const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Tous les mots doivent être trouvés. Priorité : début du titre, puis début d'un mot, puis ailleurs.
export function scoreItem(item, words) {
  const title = normalize(item.title), text = `${title} ${normalize(item.text)}`;
  let score = 0;
  for (const word of words) {
    if (!text.includes(word)) return 0;
    score += title.startsWith(word) ? 4 : title.split(/[\s/'’-]+/).some(part => part.startsWith(word)) ? 3 : title.includes(word) ? 2 : 1;
  }
  return score;
}

export function searchItems(items, query, limit = 24) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items.filter(item => item.quick);
  return items.map(item => ({ item, score: scoreItem(item, words) })).filter(x => x.score)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, 'fr')).slice(0, limit).map(x => x.item);
}
