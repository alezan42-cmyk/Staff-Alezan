import { taskSectionTabs } from '../components/task-section-tabs.js';
import { esc } from '../lib/escape-html.js';

export function todoPage({ members, taskRows }) {
  return `${taskSectionTabs('TODO')}<section class="card"><div class="list-head"><div><h2>TODO du staff</h2><p class="subheading" style="margin-top:5px">Tâches et suivi de la saison.</p></div><button class="button" id="add-task">+ Nouvelle tâche</button></div><div class="filters"><select id="task-filter"><option value="all">Tous les statuts</option><option value="todo">À faire</option><option value="doing">En cours</option><option value="done">Terminées</option></select><select id="person-filter"><option value="all">Toute l’équipe</option>${members.map(m => `<option>${esc(m.name)}</option>`).join('')}</select></div><div id="task-list">${taskRows}</div></section>`;
}

export function recurrencesPage({ templates, season, esc }) {
  return `${taskSectionTabs('Récurrences')}<section class="card"><div class="list-head"><div><h2>Modèles annuels de tâches</h2><p class="subheading" style="margin-top:6px">Ces tâches suivent un rôle et se transmettent d’une saison à l’autre.</p></div><div class="page-actions"><button class="button secondary" id="generate-recurring">Générer pour ${esc(season)}</button><button class="button" id="add-template">+ Modèle annuel</button></div></div>${templates.filter(t => t.active).map(t => `<div class="task-row"><div class="row-main"><strong>${esc(t.title)}</strong><span>${esc(t.staff_roles?.name || 'Rôle')} · chaque saison${t.schedule_hint ? ` · période conseillée : ${esc(t.schedule_hint)}` : t.due_month ? ` · date cible ${String(t.due_month).padStart(2,'0')}-${String(t.due_day || 1).padStart(2,'0')}` : ''}</span></div><span class="badge ${t.priority === 'urgent' ? 'urgent' : ''}">${t.priority === 'urgent' ? 'Urgente' : 'Récurrente'}</span></div>`).join('') || '<div class="empty">Aucun modèle annuel. Crée un modèle lié à un rôle.</div>'}</section>`;
}
