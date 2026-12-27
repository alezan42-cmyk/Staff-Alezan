import { esc } from '../lib/escape-html.js';
import { goalSentence } from '../lib/team-goal.js';

// Dernière hauteur affichée de chaque feu : la flamme grandit depuis là quand une tâche vient d'être cochée.
const lastScale = new Map();
const scaleOf = percent => percent ? Number((0.35 + 0.65 * percent / 100).toFixed(2)) : 0;
const FLAME = 'M80 128c-26 0-40-16-40-37 0-20 13-30 19-45 2 8 5 12 9 14 0-18 6-32 18-44 1 17 8 25 17 36 3-4 4-8 4-13 9 14 14 30 14 47 0 26-15 42-41 42Z';

// Feu de camp : la flamme remplit le feu visé (en pointillés) en proportion des tâches terminées.
function campfire({ id, percent }) {
  const scale = scaleOf(percent), from = lastScale.get(id) ?? 0;
  lastScale.set(id, scale);
  return `<svg class="campfire" viewBox="0 0 160 160" aria-hidden="true"><ellipse cx="80" cy="139" rx="60" ry="9" class="fire-ground"/><path class="fire-ghost" d="${FLAME}"/>
<g class="fire-flames" style="--flame:${scale};--flame-from:${from}"><path class="fire-outer" d="${FLAME}"/><path class="fire-inner" d="M80 128c-14 0-22-9-22-21 0-13 10-19 15-32 11 9 9 16 13 20 3-2 4-5 4-9 8 9 12 15 12 23 0 11-8 19-22 19Z"/></g>
<path class="fire-log" d="m38 124 84 16M122 124l-84 16"/><path class="fire-log is-front" d="M52 139h56"/></svg>`;
}
const smallFire = percent => `<svg class="fire-mini" viewBox="36 12 90 120" width="24" height="32" aria-hidden="true"><path class="fire-ghost" d="${FLAME}"/><path class="fire-outer" transform="translate(80 130) scale(${scaleOf(percent)}) translate(-80 -130)" d="${FLAME}"/></svg>`;

// `fires` : tous les feux ; `fire` : celui qui est ouvert ; `rows` : ses tâches prêtes à afficher.
export function teamFiresMarkup({ fires, fire, rows, dateText, week, visible = 6 }) {
  // Une seule tâche en trop : on la montre plutôt qu'un bouton.
  const shown = rows.length === visible + 1 ? rows.length : visible;
  const row = task => `<li class="${task.done ? 'is-done' : ''}">${task.canEdit ? `<input type="checkbox" class="path-check" data-done="${esc(task.id)}" ${task.done ? 'checked' : ''} aria-label="${task.done ? 'Rouvrir' : 'Terminer'} ${esc(task.title)}">` : `<span class="path-dot${task.done ? ' is-done' : ''}" role="img" aria-label="${task.done ? 'Terminée' : 'À faire'}"></span>`}<button type="button" data-task-card="${esc(task.id)}"><strong>${esc(task.title)}</strong><small>${esc(task.meta)}</small></button></li>`;
  const head = `<div class="section-head"><h2 id="fires-title">Nos échéances</h2>${fires.some(item => item.kind === 'custom') ? '' : '<button type="button" class="button secondary small" id="edit-goal">+ Objectif du staff</button>'}</div>`;
  if (!fire) return `<section class="fires" aria-labelledby="fires-title">${head}<div class="calm">Chaque échéance a son feu. Il s’allume avec la première tâche qui a une date ou un événement.</div></section>`;
  return `<section class="fires" aria-labelledby="fires-title">${head}
${fires.length > 1 ? `<div class="fire-tabs" role="group" aria-label="Choisir une échéance">${fires.map(item => `<button type="button" data-fire="${esc(item.id)}" aria-pressed="${item.id === fire.id}">${smallFire(item.percent)}<span><strong>${esc(item.title)}</strong><small>${item.done} sur ${item.total}</small></span></button>`).join('')}</div>` : ''}
<div class="goal-card${fire.total && !fire.left ? ' is-done' : ''}"><div class="goal-main">${campfire(fire)}<div class="goal-text">${dateText ? `<p class="goal-kicker">${esc(dateText)}</p>` : ''}<h3>${esc(fire.title)}</h3><p>${esc(goalSentence(fire))}</p>
${fire.reward ? `<p class="goal-reward">${fire.total && !fire.left ? 'C’est gagné' : 'Et ensuite'} : <strong>${esc(fire.reward)}</strong></p>` : ''}${week ? `<p class="goal-week">${week > 1 ? `${week} tâches terminées` : 'Une tâche terminée'} par le staff ces 7 derniers jours.</p>` : ''}${fire.kind === 'custom' ? '<button type="button" class="button secondary small" id="edit-goal">Modifier l’objectif</button>' : ''}</div></div>
${rows.length ? `<div class="goal-list"><ul>${rows.slice(0, shown).map(row).join('')}</ul>${rows.length > shown ? `<details><summary>Voir les ${rows.length - shown} autres</summary><ul>${rows.slice(shown).map(row).join('')}</ul></details>` : ''}</div>` : ''}</div></section>`;
}

export const goalFields = ({ goal, minDate }) => `<div class="wide"><label for="goal-name">Que voulez-vous réussir ensemble ?</label><input class="field" id="goal-name" name="title" maxlength="80" required value="${esc(goal?.title || '')}" placeholder="Être prêts pour le camp"></div>
<div><label for="goal-date">Pour quand ?</label><input class="field" id="goal-date" name="date" type="date" required min="${esc(minDate)}" value="${esc(goal?.date || '')}"></div>
<div><label for="goal-reward">Ce que vous ferez pour fêter ça (facultatif)</label><input class="field" id="goal-reward" name="reward" maxlength="120" value="${esc(goal?.reward || '')}" placeholder="Un souper de staff"></div>
<p class="wide muted">Toutes les tâches à rendre avant cette date comptent, peu importe qui les fait.</p>`;
