// Plan de camp : calculs purs (effectifs, quantités à acheter, récapitulatifs). Aucune dépendance au navigateur.
import { repeatDates } from './recurrence.js';

const strip = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'oe');

// Clé de regroupement d'un produit : sans accent, sans casse, singulier approximatif.
export function normalizeName(name) {
  return strip(name).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
    .split(' ').map(word => (word.length > 3 ? word.replace(/[sx]$/, '') : word)).join(' ');
}

// Retire une date finale « (10/07) » des titres importés : une recette sert à plusieurs jours.
export function cleanRecipeTitle(title) {
  return String(title ?? '').replace(/\s*\(\d{1,2}\/\d{1,2}(\/\d{2,4})?\)\s*$/, '').trim();
}

// Repas sans recette, sans nom, sans produit ni note : simple emplacement à remplir (ignoré dans les exports).
export function isEmptyMeal(meal) {
  return !meal.recipe_id && !String(meal.label || '').trim() && !String(meal.notes || '').trim()
    && !(meal.extra_items || []).some(item => String(item.name || '').trim());
}

export function campDates(start, end, max = 61) {
  return repeatDates(start, end, 1, max);
}

const count = value => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

export function stewardsOnDay(stewards, day) {
  return (stewards || []).filter(s => (!s.present_from || s.present_from <= day) && (!s.present_to || s.present_to >= day)).length;
}

// Effectifs d'une journée : chefs (par défaut ceux du plan), intendants (présence saisie, ou valeur forcée), scouts, autres.
// Scouts présents un jour donné : avant l'arrivée des 4e personne ; puis les 4e ; puis tout le monde.
export function autoScouts(plan, day, auto = {}) {
  if (plan?.all_from && day >= plan.all_from) return auto.all || 0;
  if (plan?.fourth_from && day >= plan.fourth_from) return auto.fourth || 0;
  return 0;
}

export function dayHeadcount(plan, dayRow, stewards, auto = {}) {
  if (plan?.kind === 'hike') return { hike: true, chefs: 0, stewards: 0, scouts: 0, others: 0, vegetarians: count(dayRow?.vegetarians), total: count(plan.people) };
  const chefs = dayRow?.chefs ?? auto.chefs ?? plan?.default_chefs ?? 0;
  const day = dayRow?.day;
  const stewardCount = dayRow?.stewards_override ?? (day ? stewardsOnDay(stewards, day) : 0);
  const scouts = dayRow?.scouts != null ? count(dayRow.scouts) : (day ? autoScouts(plan, day, auto) : 0), others = count(dayRow?.others);
  return { chefs: count(chefs), stewards: count(stewardCount), scouts, others, vegetarians: count(dayRow?.vegetarians), total: count(chefs) + count(stewardCount) + scouts + others };
}

// Unités → famille + montant de base (g, ml, pièces…). Les cuillères restent séparées : impossible de les convertir.
export function toBase(quantity, unit) {
  const q = Number(quantity);
  const amount = Number.isFinite(q) && q > 0 ? q : 0;
  const u = strip(unit).toLowerCase().trim();
  if (u === 'g') return { family: 'mass', amount };
  if (u === 'kg') return { family: 'mass', amount: amount * 1000 };
  if (u === 'ml') return { family: 'volume', amount };
  if (u === 'cl') return { family: 'volume', amount: amount * 10 };
  if (u === 'l') return { family: 'volume', amount: amount * 1000 };
  if (u === 'c. a cafe') return { family: 'c. à café', amount };
  if (u === 'c. a soupe') return { family: 'c. à soupe', amount };
  if (u === 'a adapter') return { family: 'adapt', amount: 0 };
  return { family: 'count', amount };
}

const trimNumber = value => String(Math.round(value * 100) / 100).replace('.', ',');

// Montant lisible, arrondi vers le haut pour ne jamais manquer : 10 g près sous 1 kg, 100 g près au-delà.
export function formatAmount(family, amount) {
  const ceil = (value, step) => Math.ceil(value / step - 1e-9) * step;
  if (family === 'adapt') return 'à adapter';
  if (family === 'mass') return amount < 1000 ? `${ceil(amount, 10)} g` : `${trimNumber(ceil(amount, 100) / 1000)} kg`;
  if (family === 'volume') return amount < 1000 ? `${ceil(amount, 10)} ml` : `${trimNumber(ceil(amount, 100) / 1000)} l`;
  if (family === 'count') return `${ceil(amount, 1)}`;
  return `${ceil(amount, 1)} ${family}`;
}

// Catégorie d'achat d'un produit (voir SHOPPING_CATEGORIES dans staff.config.js).
export function aisleFor(name, categories, fallback, overrides = {}) {
  const key = normalizeName(name);
  if (overrides[key] && categories.some(c => c.id === overrides[key])) return overrides[key];
  const text = ` ${key} `;
  for (const category of categories) {
    if ((category.keywords || []).some(keyword => keyword.includes(' ') && text.includes(` ${normalizeName(keyword)} `))) return category.id;
  }
  for (const token of key.split(' ')) {
    for (const category of categories) {
      if ((category.keywords || []).some(keyword => !keyword.includes(' ') && normalizeName(keyword) === token)) return category.id;
    }
  }
  return fallback;
}

// Lignes de produits d'un repas : ingrédients de la recette × nombre de personnes + produits ajoutés à la main.
export function mealLines(meal, recipe, people) {
  const lines = [];
  for (const item of recipe?.ingredients_per_person || []) {
    const base = toBase(item.quantity, item.unit);
    if (item.name && (base.amount > 0 || base.family === 'adapt')) lines.push({ name: String(item.name).trim(), family: base.family, amount: base.amount * people });
  }
  for (const item of meal?.extra_items || []) {
    const base = toBase(item.quantity, item.unit);
    if (item.name && (base.amount > 0 || base.family === 'adapt')) lines.push({ name: String(item.name).trim(), family: base.family, amount: base.amount * (item.per_person ? people : 1) });
  }
  return lines;
}

// Additionne les lignes de même produit et de même famille d'unités.
export function aggregateLines(lines, categories, fallback, overrides = {}) {
  const map = new Map();
  for (const line of lines) {
    const key = `${normalizeName(line.name)}|${line.family}`;
    const known = map.get(key);
    if (known) known.amount += line.amount;
    else map.set(key, { name: line.name, key: normalizeName(line.name), family: line.family, amount: line.amount, aisle: aisleFor(line.name, categories, fallback, overrides) });
  }
  return [...map.values()];
}

// Regroupe par catégorie d'achat, dans l'ordre de la configuration, produits triés par nom.
export function groupByAisle(items, categories) {
  return categories
    .map(category => ({
      category,
      items: items.filter(item => item.aisle === category.id)
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
        .map(item => ({ ...item, text: formatAmount(item.family, item.amount) }))
    }))
    .filter(group => group.items.length);
}

// Modèle complet d'un plan : sert à l'écran, au PDF et au LaTeX (une seule source de calcul).
export function buildCampModel({ plan, auto = {}, stewards = [], responsibles = [], days = [], meals = [], recipes = [], slots, categories, fallback }) {
  const overrides = plan?.aisle_overrides || {};
  const recipeById = new Map(recipes.map(r => [r.id, r]));
  const dayRows = new Map(days.map(d => [d.day, d]));
  const dates = plan?.start_date && plan?.end_date ? campDates(plan.start_date, plan.end_date) : [];
  const allLines = [];
  const modelDays = dates.map(date => {
    const row = dayRows.get(date) || { day: date };
    const headcount = dayHeadcount(plan, row, stewards, auto);
    const dayLines = [];
    const slotModels = slots.map(slot => {
      const slotMeals = meals.filter(m => m.day === date && m.slot === slot.id && !isEmptyMeal(m)).sort((a, b) => (a.position || 0) - (b.position || 0))
        .map(meal => {
          const recipe = meal.recipe_id ? recipeById.get(meal.recipe_id) : null;
          const people = meal.people ?? headcount.total;
          const lines = aggregateLines(mealLines(meal, recipe, people), categories, fallback, overrides);
          dayLines.push(...mealLines(meal, recipe, people));
          return { id: meal.id, title: cleanRecipeTitle(recipe?.title) || meal.label || 'Repas libre', recipeId: meal.recipe_id || null, people, notes: meal.notes || '', lines: lines.map(l => ({ ...l, text: formatAmount(l.family, l.amount) })), missingRecipe: Boolean(meal.recipe_id && !recipe) };
        });
      return { slot, meals: slotMeals };
    });
    allLines.push(...dayLines);
    return { date, label: row.label || '', notes: row.notes || '', headcount, slots: slotModels, summary: groupByAisle(aggregateLines(dayLines, categories, fallback, overrides), categories) };
  });
  const totals = groupByAisle(aggregateLines(allLines, categories, fallback, overrides), categories);
  // Par catégorie puis par jour : la liste à donner à chaque fournisseur.
  const byCategory = totals.map(group => ({
    category: group.category,
    supplier: (plan?.suppliers || {})[group.category.id] || null,
    total: group.items,
    days: modelDays.map(day => ({ date: day.date, items: day.summary.find(g => g.category.id === group.category.id)?.items || [] })).filter(d => d.items.length)
  }));
  return { plan, stewards, responsibles, days: modelDays, totals, byCategory };
}
