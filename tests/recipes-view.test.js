import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleQuantity, ingredientLine, matchesRecipe, groupRecipes } from '../src/lib/recipes-view.js';

test('quantités sans erreur d’arrondi', () => {
  assert.equal(scaleQuantity(56.25, 3), 168.75);
  assert.equal(scaleQuantity(0.025, 30), 0.75);
  assert.equal(scaleQuantity(0.1, 3), 0.3);
  assert.equal(scaleQuantity(2, 0), 2);
  assert.equal(ingredientLine({ quantity: 175, unit: 'g', name: 'yaourt nature' }, 2), '350 g yaourt nature');
  assert.equal(ingredientLine({ quantity: 2, unit: '', name: 'fruit' }, 1), '2 fruit');
});
test('recherche sans accents sur titre, description et ingrédients', () => {
  const r = { title: 'Pêches au thon et riz', category: 'diner', description: '', ingredients_per_person: [{ name: 'Riz basmati' }] };
  assert.ok(matchesRecipe(r, 'peche thon', 'all'));
  assert.ok(matchesRecipe(r, 'basmati', 'diner'));
  assert.ok(!matchesRecipe(r, 'riz', 'souper'));
  assert.ok(!matchesRecipe(r, 'poulet', 'all'));
});
test('groupes par catégorie dans l’ordre, triés par titre', () => {
  const g = groupRecipes([{ title: 'b', category: 'souper' }, { title: 'a', category: 'souper' }, { title: 'c', category: 'diner' }, { title: 'z', category: 'autre' }], ['petit dej', 'diner', 'souper']);
  assert.deepEqual(g.map(x => [x.category, x.items.map(i => i.title)]), [['diner', ['c']], ['souper', ['a', 'b']], ['autre', ['z']]]);
});
