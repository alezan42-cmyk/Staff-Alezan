import { roleSection, summaryPills } from '../components/role-layout.js';

// Catégories de repas proposées dans le filtre (modifiable ici pour un autre staff).
export const RECIPE_CATEGORIES = ['petit dej', 'diner', 'souper', 'gouter', '5e bouffe'];

const ingredientLine = (item, esc, suffix = '') => `<li>${esc(item.quantity)} ${esc(item.unit || '')} ${esc(item.name)}${suffix}</li>`;

export function intendanceRolePage({ recipes, esc }) {
  const cards = recipes.map(recipe => {
    const items = recipe.ingredients_per_person || [];
    return `<article class="recipe-card" data-recipe-category="${esc(recipe.category || 'souper')}"><header><div><h4>${esc(recipe.title)}</h4><span class="tag recipe-category">${esc(recipe.category || 'souper')}</span></div><button class="button secondary small" data-edit-recipe="${recipe.id}">Modifier</button></header><p class="subheading">${esc(recipe.description || 'Recette du staff')}</p><label class="servings">Nombre de personnes<input class="field recipe-servings" type="number" min="1" value="1" data-servings="${recipe.id}"></label><div class="recipe-lists"><div><h5>Par personne</h5><ul data-recipe-ingredients="${recipe.id}">${items.map(i => ingredientLine(i, esc)).join('')}</ul></div><div><h5>À prévoir</h5><ul class="recipe-scaled" data-scaled-recipe="${recipe.id}">${items.map(i => ingredientLine(i, esc)).join('')}</ul></div></div></article>`;
  }).join('');
  return roleSection({
    title: 'Recettes',
    subtitle: 'Quantités par personne ; indique le nombre de participants pour obtenir les quantités à prévoir.',
    actions: '<button class="button secondary small" id="download-recipes-json-template">Modèle JSON</button><button class="button secondary small" id="import-recipes-json">Importer JSON</button><input id="recipes-json-file" type="file" accept=".json,application/json" multiple hidden><button class="button small" id="add-recipe">+ Ajouter une recette</button>',
    body: `${summaryPills([[recipes.length, recipes.length === 1 ? 'recette' : 'recettes']])}<label class="recipe-filter">Catégorie<select class="field" id="recipe-category-filter"><option value="all">Toutes</option>${RECIPE_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></label><div class="recipe-grid">${cards || '<p class="empty">Aucune recette enregistrée.</p>'}</div><p class="setup">Importe toutes_les_recettes.json ou plusieurs fichiers par catégorie. « dejeuner » est automatiquement classé dans « diner » ; les recettes sans ingrédients quantifiés sont aussi conservées.</p><div id="recipe-import-notice" class="notice" aria-live="polite"></div>`
  });
}
