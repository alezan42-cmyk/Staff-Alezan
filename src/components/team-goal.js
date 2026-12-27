import { esc } from '../lib/escape-html.js';
import { icon } from './icons.js';
import { goalSentence } from '../lib/team-goal.js';

// Feu de camp du staff : les flammes grandissent avec l'avancement commun (hauteur en proportion), à l'intérieur du feu visé.
function campfire(percent) {
  const scale = percent ? (0.35 + 0.65 * percent / 100).toFixed(2) : 0;
  return `<svg class="campfire" viewBox="0 0 160 160" aria-hidden="true"><ellipse cx="80" cy="139" rx="60" ry="9" class="fire-ground"/>
<path class="fire-ghost" d="M80 128c-26 0-40-16-40-37 0-20 13-30 19-45 2 8 5 12 9 14 0-18 6-32 18-44 1 17 8 25 17 36 3-4 4-8 4-13 9 14 14 30 14 47 0 26-15 42-41 42Z"/>
<g class="fire-flames" style="--flame:${scale}"><path class="fire-outer" d="M80 128c-26 0-40-16-40-37 0-20 13-30 19-45 2 8 5 12 9 14 0-18 6-32 18-44 1 17 8 25 17 36 3-4 4-8 4-13 9 14 14 30 14 47 0 26-15 42-41 42Z"/><path class="fire-inner" d="M80 128c-14 0-22-9-22-21 0-13 10-19 15-32 11 9 9 16 13 20 3-2 4-5 4-9 8 9 12 15 12 23 0 11-8 19-22 19Z"/></g>
<path class="fire-log" d="m38 124 84 16M122 124l-84 16"/><path class="fire-log is-front" d="M52 139h56"/></svg>`;
}

export function teamGoalMarkup({ goal, dateText, help, week }) {
  return `<section class="goal-card${goal.total && !goal.left ? ' is-done' : ''}" aria-labelledby="goal-title">
<div class="goal-main">${campfire(goal.percent)}<div class="goal-text"><p class="goal-kicker">Notre objectif commun${dateText ? ` · ${esc(dateText)}` : ''}</p><h2 id="goal-title">${esc(goal.title)}</h2><p>${esc(goalSentence(goal))}</p>
${goal.total ? `<div class="goal-track" role="progressbar" aria-label="Avancement du staff" aria-valuemin="0" aria-valuemax="${goal.total}" aria-valuenow="${goal.done}" aria-valuetext="${goal.done} sur ${goal.total}">${goal.total <= 24 ? goal.tasks.map((_, i) => `<span class="${i < goal.done ? 'is-lit' : ''}"></span>`).join('') : `<i style="width:${goal.percent}%"></i>`}</div>` : ''}
${goal.reward ? `<p class="goal-reward">${goal.total && !goal.left ? 'C’est gagné' : 'Et ensuite'} : <strong>${esc(goal.reward)}</strong></p>` : ''}${week ? `<p class="goal-week">${week > 1 ? `${week} tâches terminées` : 'Une tâche terminée'} par le staff ces 7 derniers jours.</p>` : ''}</div>
<button type="button" class="button secondary small" id="edit-goal">${goal.custom ? 'Modifier' : 'Choisir l’objectif'}</button></div>
${help.length ? `<div class="goal-help"><h3>Un coup de main ?</h3><ul>${help.map(task => `<li><button type="button" data-task-card="${esc(task.id)}"><span><strong>${esc(task.title)}</strong><small>${esc(task.meta)}</small></span>${icon('chevron', 18)}</button></li>`).join('')}</ul></div>` : ''}</section>`;
}

export const goalFields = ({ goal, minDate }) => `<div class="wide"><label for="goal-name">Que voulez-vous réussir ensemble ?</label><input class="field" id="goal-name" name="title" maxlength="80" required value="${goal?.custom ? esc(goal.title) : ''}" placeholder="Être prêts pour le camp"></div>
<div><label for="goal-date">Pour quand ?</label><input class="field" id="goal-date" name="date" type="date" required min="${esc(minDate)}" value="${esc(goal?.date || '')}"></div>
<div><label for="goal-reward">Ce que vous ferez pour fêter ça (facultatif)</label><input class="field" id="goal-reward" name="reward" maxlength="120" value="${esc(goal?.reward || '')}" placeholder="Un souper de staff"></div>
<p class="wide muted">Toutes les tâches à rendre avant cette date comptent, peu importe qui les fait.</p>`;
