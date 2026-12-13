// Recettes (Intendance) : calculs et filtres purs, testables.
const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// 56.25 g × 3 → 168.75, sans erreurs d'arrondi flottant (2 décimales max).
export const scaleQuantity = (quantity, count) => Number((Number(quantity) * Math.max(1, Number(count) || 1)).toFixed(2));

export const ingredientLine = (item, count = 1) => `${scaleQuantity(item.quantity, count)}${item.unit ? ` ${item.unit}` : ''} ${item.name}`.trim();

export function matchesRecipe(recipe, query, category) {
  if (category && category !== 'all' && (recipe.category || 'souper') !== category) return false;
  const q = normalize(query).trim();
  if (!q) return true;
  const haystack = normalize([recipe.title, recipe.description, ...(recipe.ingredients_per_person || []).map(item => item.name)].join(' '));
  return q.split(/\s+/).every(word => haystack.includes(word));
}

export function groupRecipes(recipes, categories) {
  const known = new Set(categories);
  const groups = categories.map(category => ({ category, items: [] }));
  const extra = new Map();
  for (const recipe of recipes) {
    const category = recipe.category || 'souper';
    if (known.has(category)) groups[categories.indexOf(category)].items.push(recipe);
    else { if (!extra.has(category)) extra.set(category, []); extra.get(category).push(recipe); }
  }
  for (const [category, items] of extra) groups.push({ category, items });
  groups.forEach(group => group.items.sort((a, b) => String(a.title).localeCompare(String(b.title), 'fr')));
  return groups.filter(group => group.items.length);
}
