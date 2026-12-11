import test from 'node:test';
import assert from 'node:assert/strict';
import { autoScouts, cleanRecipeTitle, isEmptyMeal, buildCampModel, formatAmount, toBase, aisleFor, normalizeName, stewardsOnDay, dayHeadcount, campDates } from '../src/lib/camp-plan.js';
import { campLatex, latexEscape, campPrintHtml } from '../src/lib/camp-export.js';
import { MEAL_SLOTS, SHOPPING_CATEGORIES, SHOPPING_FALLBACK_CATEGORY, HIKE_CATEGORIES } from '../src/config/staff.config.js';

const cats = SHOPPING_CATEGORIES, fb = SHOPPING_FALLBACK_CATEGORY;

test('unités : conversions et affichage arrondi vers le haut', () => {
  assert.deepEqual(toBase(2, 'kg'), { family: 'mass', amount: 2000 });
  assert.deepEqual(toBase(5, 'cl'), { family: 'volume', amount: 50 });
  assert.equal(toBase(1, 'à adapter').family, 'adapt');
  assert.equal(formatAmount('mass', 8005), '8,1 kg');
  assert.equal(formatAmount('mass', 951), '960 g');
  assert.equal(formatAmount('volume', 1000), '1 l');
  assert.equal(formatAmount('count', 80.2), '81');
  assert.equal(formatAmount('c. à soupe', 2), '2 c. à soupe');
});

test('noms : accents, pluriels et œ regroupés', () => {
  assert.equal(normalizeName('Œufs'), normalizeName('oeuf'));
  assert.equal(normalizeName('Pâtes'), normalizeName('pate'));
});

test('catégories d’achat : expression, mot de gauche à droite, repli et reclassement', () => {
  assert.equal(aisleFor('lait de coco', cats, fb), 'epicerie');
  assert.equal(aisleFor('lait', cats, fb), 'laitier');
  assert.equal(aisleFor('sauce tomate', cats, fb), 'epicerie');
  assert.equal(aisleFor('Saucisses de campagne', cats, fb), 'viande');
  assert.equal(aisleFor('baguettes', cats, fb), 'pain');
  assert.equal(aisleFor('pommes de terre', cats, fb), 'feculents');
  assert.equal(aisleFor('truc inconnu', cats, fb), fb);
  assert.equal(aisleFor('truc inconnu', cats, fb, { [normalizeName('truc inconnu')]: 'pain' }), 'pain');
});

test('effectifs : intendants selon leur présence, chefs par défaut', () => {
  const stewards = [{ present_from: null, present_to: null }, { present_from: '2027-07-05', present_to: '2027-07-10' }];
  assert.equal(stewardsOnDay(stewards, '2027-07-04'), 1);
  assert.equal(stewardsOnDay(stewards, '2027-07-06'), 2);
  const h = dayHeadcount({ default_chefs: 8 }, { day: '2027-07-06', scouts: 66 }, stewards);
  assert.deepEqual([h.chefs, h.stewards, h.scouts, h.total], [8, 2, 66, 76]);
  assert.equal(dayHeadcount({ default_chefs: 8 }, { day: '2027-07-06', scouts: 66, stewards_override: 6, chefs: 7 }, stewards).total, 79);
  assert.equal(campDates('2027-07-01', '2027-07-03').length, 3);
});

const plan = { title: 'Camp & Co', start_date: '2027-07-05', end_date: '2027-07-06', default_chefs: 8, aisle_overrides: {} };
const recipes = [
  { id: 'r1', title: 'Pâtes bolo', ingredients_per_person: [{ quantity: 100, unit: 'g', name: 'pâtes' }, { quantity: 120, unit: 'g', name: 'haché' }, { quantity: 1, unit: '', name: 'tomate' }] },
  { id: 'r2', title: 'Riz', ingredients_per_person: [{ quantity: 80, unit: 'g', name: 'riz' }, { quantity: 1, unit: 'à adapter', name: 'sel' }] }
];
const days = [{ day: '2027-07-05', scouts: 10 }, { day: '2027-07-06', scouts: 20, stewards_override: 2 }];
const meals = [
  { id: 'm1', day: '2027-07-05', slot: 'soir', recipe_id: 'r1', extra_items: [{ name: 'fruits', quantity: 1, unit: '', per_person: true }] },
  { id: 'm2', day: '2027-07-06', slot: 'soir', recipe_id: 'r1', people: 10, extra_items: [] },
  { id: 'm3', day: '2027-07-06', slot: 'midi', recipe_id: 'r2', extra_items: [{ name: 'pâtes', quantity: 1, unit: 'kg', per_person: false }] }
];
const model = buildCampModel({ plan, stewards: [{ name: 'A', phone: '0000' }], days, meals, recipes, slots: MEAL_SLOTS, categories: cats, fallback: fb });

test('modèle : quantités par repas, par jour et total', () => {
  assert.equal(model.days.length, 2);
  const d1 = model.days[0];
  assert.equal(d1.headcount.total, 8 + 1 + 10);
  const bolo = d1.slots.find(s => s.slot.id === 'soir').meals[0];
  assert.equal(bolo.people, 19);
  assert.equal(bolo.lines.find(l => l.name === 'pâtes').text, '1,9 kg');
  const total = model.totals.flatMap(g => g.items);
  assert.equal(total.find(i => i.name === 'pâtes' && i.family === 'mass').text, '3,9 kg'); // 1,9 + 1 + 1 kg
  assert.equal(model.days[1].slots.find(s => s.slot.id === 'soir').meals[0].people, 10);
  assert.ok(model.totals.some(g => g.category.id === 'epicerie' && g.items.some(i => i.name === 'sel' && i.text === 'à adapter')));
  assert.equal(model.days[0].summary.flatMap(g => g.items).find(i => i.name === 'fruits').text, '19');
});

test('exports : LaTeX échappé, téléphones seulement sur demande', () => {
  assert.equal(latexEscape('50% & #1_a'), '50\\% \\& \\#1\\_a');
  const tex = campLatex(model, { staffName: 'Staff' });
  assert.match(tex, /\\begin\{document\}/);
  assert.match(tex, /Camp \\& Co/);
  assert.doesNotMatch(tex, /0000/);
  assert.match(campLatex(model, { includePhones: true }), /0000/);
  assert.doesNotMatch(campPrintHtml(model), /0000/);
  assert.match(campPrintHtml(model, { includePhones: true }), /0000/);
});

test('titres : date finale retirée, reste intact', () => {
  assert.equal(cleanRecipeTitle('Pain au chocolat (04/07)'), 'Pain au chocolat');
  assert.equal(cleanRecipeTitle('Fruits (05/07/2026) '), 'Fruits');
  assert.equal(cleanRecipeTitle('Pâtes (sauce) maison'), 'Pâtes (sauce) maison');
});

test('repas vides ignorés ; récap par catégorie puis par jour', () => {
  assert.ok(isEmptyMeal({ extra_items: [] }));
  assert.ok(!isEmptyMeal({ label: 'Pique-nique' }));
  const withEmpty = buildCampModel({ plan, stewards: [], days, meals: [...meals, { id: 'm9', day: '2027-07-05', slot: 'matin', extra_items: [] }], recipes, slots: MEAL_SLOTS, categories: cats, fallback: fb });
  assert.equal(withEmpty.days[0].slots.find(s => s.slot.id === 'matin').meals.length, 0);
  const feculents = model.byCategory.find(g => g.category.id === 'feculents');
  assert.deepEqual(feculents.days.map(d => d.date), ['2027-07-05', '2027-07-06']);
  assert.equal(feculents.total.find(i => i.name === 'pâtes').text, '3,9 kg');
  assert.match(campLatex(model), /Par catégorie, jour par jour/);
});

test('page de garde : responsables, fournisseurs et contacts (selon l’option)', () => {
  const m = buildCampModel({ plan: { ...plan, suppliers: { viande: { name: 'Boucherie X', contact: '060 00' } } }, stewards: [], responsibles: [{ name: 'Resp Un', totem: 'Aigle', contact: '0471' }], days, meals, recipes, slots: MEAL_SLOTS, categories: cats, fallback: fb });
  const html = campPrintHtml(m, { includePhones: true, categories: cats });
  assert.match(html, /Resp Un/); assert.match(html, /0471/); assert.match(html, /Boucherie X/); assert.match(html, /060 00/);
  assert.doesNotMatch(campPrintHtml(m, { includePhones: false, categories: cats }), /0471/);
  const tex = campLatex(m, { includePhones: true, categories: cats });
  assert.match(tex, /Fournisseurs/); assert.match(tex, /Boucherie X/);
  assert.equal(m.byCategory.find(g => g.category.id === 'viande')?.supplier?.name, 'Boucherie X');
});

test('effectifs calculés : chefs du site, 4e puis tout le monde', () => {
  const p = { start_date: '2027-07-01', end_date: '2027-07-06', fourth_from: '2027-07-03', all_from: '2027-07-05' };
  const auto = { chefs: 9, fourth: 15, all: 66 };
  assert.equal(autoScouts(p, '2027-07-02', auto), 0);
  assert.equal(autoScouts(p, '2027-07-04', auto), 15);
  assert.equal(autoScouts(p, '2027-07-05', auto), 66);
  const m = buildCampModel({ plan: p, auto, stewards: [], days: [{ day: '2027-07-04' }, { day: '2027-07-06', scouts: 60 }], meals: [], recipes: [], slots: MEAL_SLOTS, categories: cats, fallback: fb });
  assert.deepEqual(m.days.map(d => [d.headcount.chefs, d.headcount.scouts]), [[9, 0], [9, 0], [9, 15], [9, 15], [9, 66], [9, 60]]);
});

test('hike : nombre de personnes fixe, seulement boucherie, boulangerie et Colruyt', () => {
  const hike = { title: 'Hike', kind: 'hike', people: 40, start_date: '2027-07-13', end_date: '2027-07-14', aisle_overrides: {} };
  const r = [{ id: 'h1', title: 'Pâtes', ingredients_per_person: [{ quantity: 100, unit: 'g', name: 'pâtes' }, { quantity: 1, unit: '', name: 'saucisse' }, { quantity: 1, unit: '', name: 'baguette' }, { quantity: 1, unit: '', name: 'pomme' }] }];
  const m = buildCampModel({ plan: hike, auto: { chefs: 9, all: 66 }, stewards: [], days: [], meals: [{ id: 'x', day: '2027-07-13', slot: 'soir', recipe_id: 'h1', extra_items: [] }], recipes: r, slots: MEAL_SLOTS, categories: HIKE_CATEGORIES, fallback: fb });
  assert.equal(m.days[0].headcount.total, 40);
  assert.deepEqual(m.totals.map(g => g.category.label), ['Boucherie', 'Boulangerie', 'Colruyt']);
  assert.equal(m.totals.find(g => g.category.label === 'Colruyt').items.find(i => i.name === 'pâtes').text, '4 kg');
  assert.match(campPrintHtml(m, { categories: HIKE_CATEGORIES }), /40 personnes/);
});
