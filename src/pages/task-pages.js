import { taskSectionTabs } from '../components/task-section-tabs.js';
import { offsetLabel } from '../lib/task-event.js';
import { TASK_EVENT_OFFSETS } from '../config/staff.config.js';
import { esc } from '../lib/escape-html.js';

// Filtres d'état : [valeur, libellé]. Le nombre affiché vient des tâches réelles.
export const TASK_FILTERS = [['active', 'À traiter'], ['todo', 'À faire'], ['doing', 'En cours'], ['done', 'Terminées'], ['all', 'Toutes']];
export const matchesFilter = (task, filter) => filter === 'all' || (filter === 'active' ? task.status !== 'done' : task.status === filter);

export function todoPage({ members, taskRows }) {
  return `${taskSectionTabs('TODO')}<section class="card"><div class="list-head"><div><h2>TODO du staff</h2><p class="subheading" style="margin-top:5px">Une tâche, une équipe et/ou plusieurs personnes, un état partagé.</p></div><button class="button" id="add-task">+ Nouvelle tâche</button></div><div class="filters"><div class="filter-chips" role="group" aria-label="Filtrer par état">${TASK_FILTERS.map(([value, label], i) => `<button type="button" data-task-filter="${value}" aria-pressed="${i === 0}">${label} <span></span></button>`).join('')}</div><select id="person-filter" aria-label="Filtrer par personne"><option value="all">Toute l’équipe</option>${members.map(m => `<option>${esc(m.name)}</option>`).join('')}</select></div><div id="task-list">${taskRows}</div></section>`;
}

export function recurrencesPage({ templates, season, esc }) {
  return `${taskSectionTabs('Récurrences')}<section class="card"><div class="list-head"><div><h2>Modèles annuels de tâches</h2><p class="subheading" style="margin-top:6px">Ces tâches suivent un rôle et se transmettent d’une saison à l’autre.</p></div><div class="page-actions"><button class="button secondary" id="generate-recurring">Générer pour ${esc(season)}</button><button class="button" id="add-template">+ Modèle annuel</button></div></div>${templates.filter(t => t.active).map(t => `<div class="task-row"><div class="row-main"><strong>${esc(t.title)}</strong><span>${esc(t.staff_roles?.name || 'Rôle')} · chaque saison${t.event_title ? ` · pour ${esc(t.event_title)}, ${esc(offsetLabel(TASK_EVENT_OFFSETS, t.event_offset_days))}` : t.schedule_hint ? ` · période conseillée : ${esc(t.schedule_hint)}` : t.due_month ? ` · date cible ${String(t.due_month).padStart(2,'0')}-${String(t.due_day || 1).padStart(2,'0')}` : ''}</span></div><span class="badge ${t.priority === 'urgent' ? 'urgent' : ''}">${t.priority === 'urgent' ? 'Urgente' : 'Récurrente'}</span></div>`).join('') || '<div class="empty">Aucun modèle annuel. Crée un modèle lié à un rôle.</div>'}</section>`;
}
