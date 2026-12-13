// Page « Plan de camp » (rôle Intendance) : saisie des dates, intendants, effectifs et repas par jour.
// Chaque modification est enregistrée aussitôt en base (rien à valider) ; les exports lisent l'état enregistré.
import { MEAL_SLOTS, SHOPPING_CATEGORIES, SHOPPING_FALLBACK_CATEGORY, HIKE_CATEGORIES } from '../config/staff.config.js';
import { buildCampModel, campDates, cleanRecipeTitle, autoScouts } from '../lib/camp-plan.js';
import { campPrintHtml, campLatex, printCamp, exportFileName, longDate } from '../lib/camp-export.js';
import { downloadText } from '../lib/files.js';
import { esc } from '../lib/escape-html.js';

const UNITS = [['', 'pièce(s)'], ['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['cl', 'cl'], ['l', 'l'], ['c. à café', 'c. à café'], ['c. à soupe', 'c. à soupe']];
const intOrNull = value => { const n = parseInt(value, 10); return Number.isFinite(n) && n >= 0 ? n : null; };
const intOrZero = value => intOrNull(value) ?? 0;
const shortDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

// Carte « Plans de camp » affichée en tête de la page du rôle Intendance.
export function campPlansCard(plans, suggestions = []) {
  const items = plans.map(plan => `<div class="camp-plan-row"><div><strong>${esc(plan.title)}</strong>${plan.kind === 'hike' ? ' <span class="tag">Hike</span>' : ''}<span class="subheading">${esc(shortDate(plan.start_date))} → ${esc(shortDate(plan.end_date))}${plan.season ? ` · ${esc(plan.season)}` : ''}</span></div><button class="button secondary small" data-open-camp="${esc(plan.id)}">Ouvrir</button></div>`).join('');
  const ideas = suggestions.length ? `<div class="plan-suggestions"><h4>À planifier d’après le calendrier</h4><p class="subheading">Camps, hikes et veillées à venir qui n’ont pas encore de plan.</p>${suggestions.map((item, index) => `<div class="camp-plan-row suggestion"><div><strong>${esc(item.title)}</strong> <span class="tag">${item.kind === 'hike' ? 'Hike' : 'Camp'}</span><span class="subheading">${esc(shortDate(item.start))}${item.end !== item.start ? ` → ${esc(shortDate(item.end))}` : ''}</span></div><button class="button small" data-plan-suggestion="${index}">Créer le plan</button></div>`).join('')}</div>` : '';
  return `<section class="card camp-plans"><div class="list-head"><div><h3>Plans de camp et de hike</h3><p class="subheading">Dates, intendants, repas par jour et liste d’achats, exportables en PDF ou LaTeX.</p></div><button class="button" id="add-camp-plan">+ Nouveau plan</button></div>${ideas}${items || '<p class="empty">Aucun plan de camp pour l’instant.</p>'}</section>`;
}

export function campPlanFields(defaults = {}) {
  return `<div class="wide"><label>Type de plan</label><select class="field" name="kind"><option value="camp" ${defaults.kind !== 'hike' ? 'selected' : ''}>Camp (chefs, intendants, scouts)</option><option value="hike" ${defaults.kind === 'hike' ? 'selected' : ''}>Hike (nombre de personnes fixe)</option></select></div><div class="wide"><label>Nombre de personnes (hike uniquement)</label><input class="field" type="number" min="1" name="people" placeholder="ex. 40"></div><div class="wide"><label>Nom du plan</label><input class="field" name="title" value="${esc(defaults.title || '')}" placeholder="Camp d’été" required maxlength="120"></div><div><label>Premier jour</label><input class="field" type="date" name="start_date" required value="${esc(defaults.start || '')}"></div><div><label>Dernier jour</label><input class="field" type="date" name="end_date" required value="${esc(defaults.end || '')}"></div><p class="subheading wide">Pour un camp, les chefs et les scouts présents sont calculés d’après le site ; tu règles les dates d’arrivée dans le plan. Pour un hike, tout vient de la boucherie, de la boulangerie ou de Colruyt.</p>`;
}

const slotCategory = slotId => MEAL_SLOTS.find(s => s.id === slotId)?.category;

// Une recette importée plusieurs fois (même nom, catégorie et ingrédients) n'apparaît qu'une fois dans la liste.
function uniqueRecipes(recipes, selected) {
  const seen = new Set();
  return recipes.filter(r => {
    const key = `${r.category}|${cleanRecipeTitle(r.title).toLowerCase()}|${JSON.stringify(r.ingredients_per_person || [])}`;
    if (r.id === selected) { seen.add(key); return true; }
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

function recipeOptions(allRecipes, slotId, selected) {
  const recipes = uniqueRecipes([...allRecipes].sort((a, b) => (a.id === selected ? -1 : b.id === selected ? 1 : 0)), selected).sort((a, b) => cleanRecipeTitle(a.title).localeCompare(cleanRecipeTitle(b.title), 'fr'));
  const mine = recipes.filter(r => r.category === slotCategory(slotId)), others = recipes.filter(r => r.category !== slotCategory(slotId));
  const opt = r => `<option value="${esc(r.id)}" ${r.id === selected ? 'selected' : ''}>${esc(cleanRecipeTitle(r.title))}</option>`;
  return `<option value="">— Repas libre (texte) —</option>${mine.length ? `<optgroup label="Recettes adaptées à ce repas">${mine.map(opt).join('')}</optgroup>` : ''}${others.length ? `<optgroup label="Autres recettes">${others.map(opt).join('')}</optgroup>` : ''}`;
}

function linesMarkup(lines) {
  return lines.length ? `<ul class="camp-lines">${lines.map(l => `<li>${esc(l.name)} : <strong>${esc(l.text)}</strong></li>`).join('')}</ul>` : '<p class="subheading">Aucun produit calculé (choisis une recette ou ajoute des produits).</p>';
}

export async function mountCampPlan({ root, supabase, planId, staffName, getResponsibles = () => [], getAuto = () => ({}), onBack, onDeleted }) {
  root.innerHTML = '<p class="loading">Chargement du plan…</p>';
  const [planRes, stewardRes, dayRes, mealRes, recipeRes] = await Promise.all([
    supabase.from('camp_plans').select('*').eq('id', planId).single(),
    supabase.from('camp_stewards').select('*').eq('plan_id', planId).order('name'),
    supabase.from('camp_days').select('*').eq('plan_id', planId).order('day'),
    supabase.from('camp_meals').select('*').eq('plan_id', planId).order('position'),
    supabase.from('role_recipes').select('id,title,category,ingredients_per_person').order('title')
  ]);
  const failed = [planRes, stewardRes, dayRes, mealRes, recipeRes].find(r => r.error);
  if (failed) { root.innerHTML = `<section class="card"><p class="notice">${esc(failed.error.message)}</p><p class="setup">Si la table est introuvable, applique la migration 20270104_camp_plans.sql dans Supabase.</p><button class="button secondary" data-camp-back>Retour</button></section>`; root.querySelector('[data-camp-back]').onclick = onBack; return; }

  let plan = planRes.data, stewards = stewardRes.data || [], days = dayRes.data || [], meals = mealRes.data || [];
  const recipes = recipeRes.data || [];
  let pending = 0, includePhones = true, statusText = 'Tout est enregistré.', statusError = false;
  const statusEl = () => root.querySelector('#camp-status');
  const setStatus = (text, error = false) => { statusText = text; statusError = error; const el = statusEl(); if (el) { el.textContent = text; el.classList.toggle('is-error', error); } };
  const guard = event => { if (pending > 0) { event.preventDefault(); event.returnValue = ''; } };
  if (window.__campGuard) window.removeEventListener('beforeunload', window.__campGuard);
  window.__campGuard = guard; window.addEventListener('beforeunload', guard);

  // Enregistre une écriture ; renvoie le résultat, ou null (avec message visible) en cas d'erreur.
  async function save(run) {
    pending++; setStatus('Enregistrement…');
    try {
      const result = await run();
      if (result?.error) throw new Error(result.error.message);
      pending--; if (!pending) setStatus(`Enregistré à ${new Date().toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })}.`);
      return result ?? {};
    } catch (error) {
      pending--; setStatus(`Non enregistré : ${error.message || error}`, true); return null;
    }
  }
  const touchPlan = patch => save(() => supabase.from('camp_plans').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', plan.id));

  const isHike = () => plan.kind === 'hike';
  const cats = () => (isHike() ? HIKE_CATEGORIES : SHOPPING_CATEGORIES);
  const model = () => buildCampModel({ plan, stewards, auto: getAuto(plan.season), responsibles: getResponsibles(plan.season), days, meals, recipes, slots: MEAL_SLOTS, categories: cats(), fallback: SHOPPING_FALLBACK_CATEGORY });

  // Prépare un plat vide par repas « par défaut » (voir MEAL_SLOTS) pour chaque jour qui n'en a pas.
  async function ensureDefaultMeals() {
    const rows = [];
    for (const day of days) for (const slot of MEAL_SLOTS.filter(s => s.default)) {
      if (!meals.some(m => m.day === day.day && m.slot === slot.id)) rows.push({ plan_id: plan.id, day: day.day, slot: slot.id, position: 0, extra_items: [] });
    }
    if (!rows.length) return;
    const res = await save(() => supabase.from('camp_meals').insert(rows).select());
    if (res) meals = [...meals, ...res.data];
  }

  async function syncDays() {
    const dates = campDates(plan.start_date, plan.end_date);
    const missing = dates.filter(d => !days.some(x => x.day === d));
    if (missing.length) {
      const res = await save(() => supabase.from('camp_days').insert(missing.map(day => ({ plan_id: plan.id, day }))).select());
      if (res) days = [...days, ...res.data].sort((a, b) => a.day.localeCompare(b.day));
    }
    await ensureDefaultMeals();
  }

  function mealMarkup(meal, slot, m) {
    const dayModel = m.days.find(d => d.date === meal.day);
    const removable = !MEAL_SLOTS.find(s => s.id === slot.id)?.default || meals.filter(x => x.day === meal.day && x.slot === slot.id).length > 1;
    const mm = dayModel?.slots.find(s => s.slot.id === slot.id)?.meals.find(x => x.id === meal.id);
    const extras = (meal.extra_items || []).map((item, index) => `<div class="camp-extra" data-extra-index="${index}"><input class="field" data-extra-field="name" value="${esc(item.name || '')}" placeholder="Produit (ex. fruits)" aria-label="Produit"><input class="field" type="number" min="0" step="any" data-extra-field="quantity" value="${esc(item.quantity ?? '')}" placeholder="Quantité" aria-label="Quantité"><select data-extra-field="unit" aria-label="Unité">${UNITS.map(([v, l]) => `<option value="${esc(v)}" ${(item.unit || '') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><label class="camp-check"><input type="checkbox" data-extra-field="per_person" ${item.per_person ? 'checked' : ''}> par personne</label><button class="button secondary small" type="button" data-del-extra aria-label="Retirer ce produit">✕</button></div>`).join('');
    return `<div class="camp-meal" data-meal="${esc(meal.id)}"><div class="camp-meal-head"><select class="field" data-meal-field="recipe_id" aria-label="Recette">${recipeOptions(recipes, slot.id, meal.recipe_id)}</select><input class="field" data-meal-field="label" value="${esc(meal.label || '')}" placeholder="Nom du repas (ex. pique-nique)" aria-label="Nom du repas" ${meal.recipe_id ? 'hidden' : ''}><input class="field camp-people" type="number" min="0" data-meal-field="people" value="${esc(meal.people ?? '')}" placeholder="${dayModel?.headcount.total ?? ''}" aria-label="Nombre de personnes (vide = toute la journée)" title="Nombre de personnes (vide = effectif du jour)">${removable ? '<button class="button secondary small" type="button" data-del-meal aria-label="Supprimer ce plat">Supprimer</button>' : ''}</div><input class="field" data-meal-field="notes" value="${esc(meal.notes || '')}" placeholder="Note (ex. 3 végé, les intendants cuisinent)" aria-label="Note"><details class="camp-extras"><summary>Produits en plus (pain, fruits, sauces…)</summary>${extras}<button class="button secondary small" type="button" data-add-extra>+ Ajouter un produit</button></details><div data-meal-lines="${esc(meal.id)}">${linesMarkup(mm?.lines || [])}</div></div>`;
  }

  function dayMarkup(day, m) {
    const row = days.find(d => d.day === day.date) || { day: day.date };
    const slots = MEAL_SLOTS.map(slot => {
      const list = meals.filter(x => x.day === day.date && x.slot === slot.id).sort((a, b) => (a.position || 0) - (b.position || 0));
      return `<details class="camp-slot" data-slot="${esc(slot.id)}" ${list.length ? 'open' : ''}><summary><h4>${esc(slot.label)}</h4><span class="camp-slot-count">${list.length > 1 ? `${list.length} plats` : ''}</span></summary>${list.map(meal => mealMarkup(meal, slot, m)).join('')}<button class="button secondary small" type="button" data-add-meal="${esc(slot.id)}">+ Ajouter un plat</button></details>`;
    }).join('');
    const num = (field, label, placeholder) => `<label>${label}<input class="field" type="number" min="0" data-day-field="${field}" value="${esc(row[field] ?? '')}" placeholder="${esc(placeholder)}"></label>`;
    return `<details class="camp-day card" data-day-card="${esc(day.date)}"><summary><strong>${esc(longDate(day.date))}</strong><span class="camp-day-count" data-day-count="${esc(day.date)}">${esc(countText(day.headcount))}</span></summary><div class="camp-day-grid"><label class="wide">Thème du jour<input class="field" data-day-field="label" value="${esc(row.label || '')}" placeholder="ex. construction, hike, jour des parents" maxlength="80"></label>${isHike() ? num('vegetarians', 'Dont végé', '0') : `${num('chefs', 'Chefs', String(getAuto(plan.season).chefs ?? 0))}<label>Intendants (calculés)<input class="field" data-day-stewards="${esc(day.date)}" value="${esc(day.headcount.stewards)}" readonly tabindex="-1" title="Calculé d’après les dates de présence des intendants"></label>${num('scouts', 'Scouts', String(autoScouts(plan, day.date, getAuto(plan.season))))}${num('others', 'Autres', '0')}${num('vegetarians', 'Dont végé', '0')}`}<label class="wide">Note du jour<input class="field" data-day-field="notes" value="${esc(row.notes || '')}" placeholder="ex. pas de dîner (journée des parents)"></label></div>${slots}</details>`;
  }

  const countText = h => h.hike ? `${h.total} personnes` : `${h.chefs} chefs + ${h.stewards} intendants + ${h.scouts} scouts${h.others ? ` + ${h.others} autres` : ''} = ${h.total}`;

  function stewardRows() {
    return stewards.map(s => `<div class="camp-steward" data-steward="${esc(s.id)}"><input class="field" data-steward-field="name" value="${esc(s.name)}" aria-label="Nom" maxlength="120"><input class="field" type="tel" data-steward-field="phone" value="${esc(s.phone || '')}" placeholder="Téléphone (facultatif)" aria-label="Téléphone (facultatif)" maxlength="30"><label>Du<input class="field" type="date" data-steward-field="present_from" value="${esc(s.present_from || '')}" min="${esc(plan.start_date)}" max="${esc(plan.end_date)}"></label><label>Au<input class="field" type="date" data-steward-field="present_to" value="${esc(s.present_to || '')}" min="${esc(plan.start_date)}" max="${esc(plan.end_date)}"></label><button class="button secondary small" type="button" data-del-steward aria-label="Retirer cet intendant">Retirer</button></div>`).join('') || '<p class="subheading">Aucun intendant saisi : les effectifs d’intendants resteront à 0 sauf si tu les indiques jour par jour.</p>';
  }

  let totalFilter = 'all';
  // Par catégorie, jour par jour (la liste à remettre au fournisseur), puis total de la catégorie.
  function totalMarkup(m) {
    const groups = m.byCategory.filter(g => totalFilter === 'all' || g.category.id === totalFilter);
    if (!groups.length) return '<p class="subheading">Rien à acheter pour l’instant.</p>';
    return `<div class="camp-summary">${groups.map(g => `<div class="camp-cat"><h4>${esc(g.category.label)}</h4>${g.supplier && (g.supplier.name || g.supplier.contact) ? `<p class="subheading">${esc([g.supplier.name, g.supplier.contact && `contact : ${g.supplier.contact}`].filter(Boolean).join(' · '))}</p>` : ''}${g.days.map(d => `<div class="camp-cat-day"><strong>${esc(longDate(d.date))}</strong><ul class="camp-lines">${d.items.map(i => `<li>${esc(i.name)} : <strong>${esc(i.text)}</strong></li>`).join('')}</ul></div>`).join('')}<div class="camp-cat-total"><strong>Total ${esc(g.category.label.split(' (')[0].toLowerCase())}</strong><ul class="camp-lines">${g.total.map(i => `<li><span>${esc(i.name)} : <strong>${esc(i.text)}</strong></span><select class="camp-aisle" data-aisle-for="${esc(i.key)}" aria-label="Catégorie de ${esc(i.name)}">${cats().map(c => `<option value="${esc(c.id)}" ${c.id === g.category.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></li>`).join('')}</ul></div></div>`).join('')}</div>`;
  }

  function paint() {
    const m = model(), auto = getAuto(plan.season);
    root.innerHTML = `<div class="camp-page">
<section class="card camp-head"><div class="list-head"><div><button class="button secondary small" data-camp-back>← Retour à l’intendance</button></div><span id="camp-status" class="camp-status ${statusError ? 'is-error' : ''}" role="status" aria-live="polite">${esc(statusText)}</span></div>
<div class="form-grid"><label class="wide">Nom du plan<input class="field" data-plan-field="title" value="${esc(plan.title)}" maxlength="120"></label><label>Premier jour<input class="field" type="date" data-plan-field="start_date" value="${esc(plan.start_date)}"></label><label>Dernier jour<input class="field" type="date" data-plan-field="end_date" value="${esc(plan.end_date)}"></label>${isHike() ? `<label>Nombre de personnes<input class="field" type="number" min="0" data-plan-field="people" value="${esc(plan.people ?? '')}"></label>` : `<label>Les 4e arrivent le (${auto.fourth} scouts)<input class="field" type="date" data-plan-field="fourth_from" value="${esc(plan.fourth_from || '')}" min="${esc(plan.start_date)}" max="${esc(plan.end_date)}"></label><label>Tout le monde arrive le (${auto.all} scouts)<input class="field" type="date" data-plan-field="all_from" value="${esc(plan.all_from || '')}" min="${esc(plan.start_date)}" max="${esc(plan.end_date)}"></label><p class="subheading wide">Avant la 1re date : chefs et intendants seulement. Entre les deux : les 4e. Ensuite : tous les scouts. Chefs de la saison : ${auto.chefs}. Tu peux toujours corriger un jour précis.</p>`}<label class="wide">Notes générales<textarea class="field" rows="2" data-plan-field="notes">${esc(plan.notes || '')}</textarea></label></div>
<div class="camp-export"><button class="button" data-export-pdf>Exporter en PDF</button><button class="button secondary" data-export-tex>Exporter en LaTeX</button><label class="camp-check"><input type="checkbox" data-include-phones ${includePhones ? 'checked' : ''}> Inclure les téléphones (responsables et intendants)</label><button class="button secondary small camp-delete" data-delete-plan>Supprimer ce plan</button></div>
<p class="setup">Chaque modification est enregistrée automatiquement. « Exporter en PDF » ouvre l’impression : choisis « Enregistrer au format PDF ». Quantités arrondies vers le haut.</p></section>
${isHike() ? '' : `<section class="card"><h3>Intendants</h3><p class="subheading">Les dates de présence servent à compter les intendants jour par jour. Le téléphone est facultatif et supprimé avec le plan.</p><div id="camp-stewards">${stewardRows()}</div><div class="camp-steward-add"><input class="field" id="camp-new-steward" placeholder="Nom de l’intendant" maxlength="120" aria-label="Nom du nouvel intendant"><button class="button" type="button" data-add-steward>+ Ajouter</button></div></section>`}
<section class="card"><h3>Fournisseurs</h3><p class="subheading">Un fournisseur par catégorie d’achat, repris sur la page de garde et dans la liste de chaque catégorie.</p><div class="camp-suppliers">${cats().map(c => { const sup = plan.suppliers?.[c.id] || {}; return `<div class="camp-supplier" data-supplier-cat="${esc(c.id)}"><strong>${esc(c.label)}</strong><input class="field" data-supplier-field="name" value="${esc(sup.name || '')}" placeholder="Fournisseur (ex. Boucherie Depret)" aria-label="Fournisseur : ${esc(c.label)}" maxlength="120"><input class="field" data-supplier-field="contact" value="${esc(sup.contact || '')}" placeholder="Contact (téléphone, adresse…)" aria-label="Contact : ${esc(c.label)}" maxlength="200"></div>`; }).join('')}</div></section>
${m.days.map(day => dayMarkup(day, m)).join('')}
<section class="card" id="camp-total-card"><h3>À acheter par catégorie, jour par jour</h3><p class="subheading">Filtre une catégorie pour la remettre au fournisseur. Un produit mal rangé ? Change sa catégorie dans le total : le plan s’en souvient.</p><label class="camp-filter">Catégorie<select class="field" data-total-filter><option value="all">Toutes</option>${cats().map(c => `<option value="${esc(c.id)}" ${c.id === totalFilter ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label><div id="camp-total">${totalMarkup(m)}</div></section></div>`;
  }

  // Met à jour les chiffres sans reconstruire les champs en cours de saisie.
  function refresh() {
    const m = model();
    for (const day of m.days) {
      const st = root.querySelector(`[data-day-stewards="${CSS.escape(day.date)}"]`); if (st) st.value = day.headcount.stewards;
      const count = root.querySelector(`[data-day-count="${CSS.escape(day.date)}"]`); if (count) count.textContent = countText(day.headcount);
      const auto = getAuto(plan.season);
      if (!isHike()) {
      const chefsInput = root.querySelector(`[data-day-card="${CSS.escape(day.date)}"] [data-day-field="chefs"]`); if (chefsInput) chefsInput.placeholder = String(auto.chefs ?? 0);
      const scoutsInput = root.querySelector(`[data-day-card="${CSS.escape(day.date)}"] [data-day-field="scouts"]`); if (scoutsInput) scoutsInput.placeholder = String(autoScouts(plan, day.date, auto));
      }
      for (const { meals: list } of day.slots) for (const meal of list) { const box = root.querySelector(`[data-meal-lines="${CSS.escape(meal.id)}"]`); if (box) box.innerHTML = linesMarkup(meal.lines); }
      root.querySelectorAll(`[data-day-card="${CSS.escape(day.date)}"] .camp-people`).forEach(input => { input.placeholder = String(day.headcount.total); });
    }
    root.querySelector('#camp-total').innerHTML = totalMarkup(m);
  }

  const dayOf = el => el.closest('[data-day-card]')?.dataset.dayCard;
  const mealOf = el => meals.find(x => x.id === el.closest('[data-meal]')?.dataset.meal);

  async function changePlanField(field, input) {
    if (field === 'title') { const title = input.value.trim(); if (!title) { input.value = plan.title; return; } plan.title = title; await touchPlan({ title }); return; }
    if (field === 'notes') { plan.notes = input.value.trim() || null; await touchPlan({ notes: plan.notes }); return; }
    if (field === 'people') { plan.people = intOrZero(input.value); await touchPlan({ people: plan.people }); refresh(); return; }
    if (field === 'fourth_from' || field === 'all_from') { plan[field] = input.value || null; await touchPlan({ [field]: plan[field] }); refresh(); return; }
    // Changement de dates : on ajoute les jours manquants et, après confirmation, on retire ceux qui sortent de la période.
    const next = { start_date: plan.start_date, end_date: plan.end_date, [field]: input.value };
    if (!next.start_date || !next.end_date || next.end_date < next.start_date) { setStatus('La date de fin doit suivre la date de début.', true); input.value = plan[field]; return; }
    let dates; try { dates = campDates(next.start_date, next.end_date); } catch (error) { setStatus(error.message, true); input.value = plan[field]; return; }
    const outside = days.filter(d => !dates.includes(d.day));
    const lost = meals.filter(x => outside.some(d => d.day === x.day)).length;
    if (outside.length && !confirm(`Retirer ${outside.length} jour(s) du plan${lost ? ` et ${lost} repas déjà saisis` : ''} ?`)) { input.value = plan[field]; return; }
    if (outside.length) {
      const res = await save(() => supabase.from('camp_days').delete().eq('plan_id', plan.id).in('day', outside.map(d => d.day)));
      if (!res) { input.value = plan[field]; return; }
      days = days.filter(d => dates.includes(d.day)); meals = meals.filter(x => dates.includes(x.day));
    }
    if (!(await touchPlan({ [field]: input.value }))) { input.value = plan[field]; return; }
    plan[field] = input.value;
    await syncDays();
    paint();
  }

  root.onchange = async event => {
    const el = event.target;
    if (el.matches('[data-plan-field]')) return changePlanField(el.dataset.planField, el);
    if (el.matches('[data-include-phones]')) { includePhones = el.checked; return; }
    if (el.matches('[data-supplier-field]')) {
      const cat = el.closest('[data-supplier-cat]').dataset.supplierCat, entry = { ...(plan.suppliers?.[cat] || {}), [el.dataset.supplierField]: el.value.trim() };
      const suppliers = { ...(plan.suppliers || {}), [cat]: entry }; if (!entry.name && !entry.contact) delete suppliers[cat];
      plan.suppliers = suppliers; await touchPlan({ suppliers }); refresh(); return;
    }
    if (el.matches('[data-total-filter]')) { totalFilter = el.value; refresh(); return; }
    if (el.matches('[data-day-field]')) {
      const date = dayOf(el), field = el.dataset.dayField, row = days.find(d => d.day === date); if (!row) return;
      const value = ['label', 'notes'].includes(field) ? (el.value.trim() || null) : ['chefs', 'scouts', 'stewards_override'].includes(field) ? intOrNull(el.value) : intOrZero(el.value);
      row[field] = value; await save(() => supabase.from('camp_days').update({ [field]: value }).eq('plan_id', plan.id).eq('day', date)); refresh(); return;
    }
    if (el.matches('[data-meal-field]')) {
      const meal = mealOf(el); if (!meal) return; const field = el.dataset.mealField;
      const value = field === 'people' ? intOrNull(el.value) : field === 'recipe_id' ? (el.value || null) : (el.value.trim() || null);
      meal[field] = value; const patch = { [field]: value, updated_at: new Date().toISOString() };
      if (field === 'recipe_id') { const labelInput = el.closest('[data-meal]').querySelector('[data-meal-field="label"]'); labelInput.hidden = Boolean(value); if (value) { meal.label = null; patch.label = null; labelInput.value = ''; } }
      await save(() => supabase.from('camp_meals').update(patch).eq('id', meal.id)); refresh(); return;
    }
    if (el.matches('[data-extra-field]')) {
      const meal = mealOf(el), index = Number(el.closest('[data-extra-index]').dataset.extraIndex); if (!meal) return;
      const field = el.dataset.extraField, items = (meal.extra_items || []).map(i => ({ ...i }));
      items[index][field] = field === 'per_person' ? el.checked : field === 'quantity' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim();
      meal.extra_items = items; await save(() => supabase.from('camp_meals').update({ extra_items: items, updated_at: new Date().toISOString() }).eq('id', meal.id)); refresh(); return;
    }
    if (el.matches('[data-steward-field]')) {
      const steward = stewards.find(s => s.id === el.closest('[data-steward]').dataset.steward), field = el.dataset.stewardField; if (!steward) return;
      let value = el.value.trim() || null;
      if (field === 'name' && !value) { el.value = steward.name; return; }
      const next = { ...steward, [field]: value };
      if (next.present_from && next.present_to && next.present_to < next.present_from) { setStatus('La date de fin de présence doit suivre la date de début.', true); el.value = steward[field] || ''; return; }
      steward[field] = value; await save(() => supabase.from('camp_stewards').update({ [field]: value }).eq('id', steward.id)); refresh(); return;
    }
    if (el.matches('[data-aisle-for]')) {
      const overrides = { ...(plan.aisle_overrides || {}), [el.dataset.aisleFor]: el.value }; plan.aisle_overrides = overrides;
      await touchPlan({ aisle_overrides: overrides }); refresh(); return;
    }
  };

  root.onclick = async event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.matches('[data-camp-back]')) return onBack();
    if (button.matches('[data-export-pdf]')) { printCamp(campPrintHtml(model(), { includePhones, staffName, categories: cats() })); return; }
    if (button.matches('[data-export-tex]')) { downloadText(campLatex(model(), { includePhones, staffName, categories: cats() }), exportFileName(model(), 'tex'), 'application/x-tex'); return; }
    if (button.matches('[data-delete-plan]')) {
      if (!confirm(`Supprimer définitivement « ${plan.title} » (intendants, jours et repas compris) ?`)) return;
      const res = await save(() => supabase.from('camp_plans').delete().eq('id', plan.id)); if (res) { window.removeEventListener('beforeunload', guard); onDeleted(); } return;
    }
    if (button.matches('[data-add-steward]')) {
      const input = root.querySelector('#camp-new-steward'), name = input.value.trim(); if (!name) { input.focus(); return; }
      const res = await save(() => supabase.from('camp_stewards').insert({ plan_id: plan.id, name }).select().single());
      if (res) { stewards = [...stewards, res.data].sort((a, b) => a.name.localeCompare(b.name, 'fr')); root.querySelector('#camp-stewards').innerHTML = stewardRows(); input.value = ''; refresh(); } return;
    }
    if (button.matches('[data-del-steward]')) {
      const steward = stewards.find(s => s.id === button.closest('[data-steward]').dataset.steward); if (!steward || !confirm(`Retirer ${steward.name} ?`)) return;
      const res = await save(() => supabase.from('camp_stewards').delete().eq('id', steward.id));
      if (res) { stewards = stewards.filter(s => s.id !== steward.id); root.querySelector('#camp-stewards').innerHTML = stewardRows(); refresh(); } return;
    }
    if (button.matches('[data-add-meal]')) {
      const date = dayOf(button), slot = button.dataset.addMeal, position = meals.filter(x => x.day === date && x.slot === slot).length;
      const res = await save(() => supabase.from('camp_meals').insert({ plan_id: plan.id, day: date, slot, position, extra_items: [] }).select().single());
      if (res) { meals = [...meals, res.data]; paintDay(date); } return;
    }
    if (button.matches('[data-del-meal]')) {
      const meal = mealOf(button); if (!meal) return;
      const res = await save(() => supabase.from('camp_meals').delete().eq('id', meal.id)); if (res) { meals = meals.filter(x => x.id !== meal.id); paintDay(meal.day); } return;
    }
    if (button.matches('[data-add-extra]')) {
      const meal = mealOf(button); if (!meal) return; const items = [...(meal.extra_items || []), { name: '', quantity: '', unit: '', per_person: true }];
      meal.extra_items = items; await save(() => supabase.from('camp_meals').update({ extra_items: items }).eq('id', meal.id)); paintDay(meal.day, meal.id); return;
    }
    if (button.matches('[data-del-extra]')) {
      const meal = mealOf(button), index = Number(button.closest('[data-extra-index]').dataset.extraIndex); if (!meal) return;
      const items = (meal.extra_items || []).filter((_, i) => i !== index); meal.extra_items = items;
      await save(() => supabase.from('camp_meals').update({ extra_items: items }).eq('id', meal.id)); paintDay(meal.day, meal.id); return;
    }
  };

  // Redessine une seule journée (ajout/suppression d'un repas ou d'un produit), en gardant ses blocs ouverts.
  function paintDay(date, openMealId) {
    const m = model(), card = root.querySelector(`[data-day-card="${CSS.escape(date)}"]`), day = m.days.find(d => d.date === date); if (!card || !day) return;
    const tmp = document.createElement('div'); tmp.innerHTML = dayMarkup(day, m); const next = tmp.firstElementChild;
    if (openMealId) next.querySelector(`[data-meal="${CSS.escape(openMealId)}"] .camp-extras`)?.setAttribute('open', '');
    next.open = card.open; card.replaceWith(next); refresh();
  }

  await syncDays();
  paint();
}
