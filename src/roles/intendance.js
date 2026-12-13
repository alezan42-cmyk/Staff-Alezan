import { campPlansCard } from '../pages/camp-plan-page.js';
import { groupRecipes, ingredientLine } from '../lib/recipes-view.js';

const CATEGORIES = ['petit dej', 'diner', 'souper', 'gouter', '5e bouffe'];
const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

function recipeItem(recipe, esc) {
  const items = recipe.ingredients_per_person || [];
  return `<details class="recipe-item" data-recipe-item data-recipe-id="${esc(recipe.id)}"><summary><span class="recipe-name">${esc(recipe.title)}</span><span class="recipe-count">${items.length ? `${items.length} ingrédient${items.length > 1 ? 's' : ''}` : 'sans quantités'}</span><button type="button" class="icon-button" data-edit-recipe="${recipe.id}" title="Modifier" aria-label="Modifier ${esc(recipe.title)}">${ICON_EDIT}</button></summary>
<div class="recipe-body">${recipe.description ? `<p class="subheading">${esc(recipe.description)}</p>` : ''}${items.length ? `<label class="recipe-servings-label">Pour <input class="field recipe-servings" type="number" min="1" value="1" data-servings="${recipe.id}" aria-label="Nombre de personnes"> personne(s)</label><ul class="recipe-scaled" data-scaled-recipe="${recipe.id}">${items.map(item => `<li>${esc(ingredientLine(item, 1))}</li>`).join('')}</ul>` : '<p class="muted">Aucune quantité par personne enregistrée.</p>'}</div></details>`;
}

export function intendanceRolePage({ role, season, recipes, plans = [], suggestions = [], esc }) {
  const groups = groupRecipes(recipes, CATEGORIES);
  const chips = [['all', `Toutes (${recipes.length})`], ...groups.map(group => [group.category, `${group.category} (${group.items.length})`])];
  const list = groups.map(group => `<details class="recipe-group" data-recipe-group="${esc(group.category)}"><summary><strong>${esc(group.category)}</strong><span class="recipe-count">${group.items.length}</span></summary>${group.items.map(recipe => `<div data-recipe-category="${esc(recipe.category || 'souper')}" data-recipe-text="${esc([recipe.title, recipe.description, ...(recipe.ingredients_per_person || []).map(i => i.name)].join(' '))}">${recipeItem(recipe, esc)}</div>`).join('')}</details>`).join('');
  return `${campPlansCard(plans, suggestions)}<section class="card"><div class="role-page-heading"><div><span class="eyebrow">Espace de rôle · ${esc(season)}</span><h2>${esc(role.name)}</h2><p class="role-description">Recettes et quantités par personne. Ouvre une recette et indique le nombre de participants pour obtenir les quantités à prévoir.</p></div><div class="page-actions"><button class="button" id="add-recipe">+ Ajouter une recette</button></div></div>
<div class="recipe-toolbar"><input class="field" type="search" id="recipe-search" placeholder="Rechercher une recette ou un ingrédient…" aria-label="Rechercher une recette" autocomplete="off"><div class="segmented recipe-filters" role="tablist" aria-label="Catégorie">${chips.map(([value, label], index) => `<button type="button" role="tab" data-recipe-filter="${esc(value)}" aria-selected="${index === 0}">${esc(label)}</button>`).join('')}</div></div>
<div class="recipe-list" id="recipe-list">${list || '<p class="empty">Aucune recette enregistrée.</p>'}<p class="empty" id="recipe-none" hidden>Aucune recette ne correspond.</p></div>
<details class="recipe-tools"><summary>Importer / exporter des recettes</summary><div class="page-actions"><button class="button secondary" id="download-recipes-json-template">Modèle JSON</button><button class="button secondary" id="import-recipes-json">Importer JSON</button><input id="recipes-json-file" type="file" accept=".json,application/json" multiple hidden></div><p class="setup">Importe toutes_les_recettes.json ou plusieurs fichiers par catégorie. « dejeuner » est automatiquement classé dans « diner » ; les recettes sans ingrédients quantifiés sont aussi conservées.</p></details><div id="recipe-import-notice" class="notice" aria-live="polite"></div></section>`;
}
