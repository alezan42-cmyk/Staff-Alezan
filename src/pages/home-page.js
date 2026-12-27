import { esc } from '../lib/escape-html.js';
import { icon } from '../components/icons.js';
import { avatarMarkup } from '../components/avatar.js';

const ring = percent => { const length = 2 * Math.PI * 26; return `<svg class="ring" viewBox="0 0 64 64" width="76" height="76" aria-hidden="true"><circle cx="32" cy="32" r="26" class="ring-track"/><circle cx="32" cy="32" r="26" class="ring-fill" stroke-dasharray="${(length * percent / 100).toFixed(1)} ${length.toFixed(1)}"/></svg>`; };

export function homeHero({ name, season, staffName, sentence, progress }) {
  return `<header class="home-hero"><div><p class="home-kicker">${esc(staffName)} · Saison ${esc(season)}</p><h1>Bonjour ${esc(name)}</h1><p>${esc(sentence)}</p></div>${progress.total ? `<a class="home-ring" href="#/mes-taches" data-view="Mes tâches" aria-label="Mes tâches : ${progress.done} terminée${progress.done > 1 ? 's' : ''} sur ${progress.total}">${ring(progress.percent)}<span aria-hidden="true"><strong>${progress.done}/${progress.total}</strong></span></a>` : ''}</header>`;
}

const sectionHead = (id, title, view, label) => `<div class="section-head"><h2 id="${id}">${title}</h2>${view ? `<button type="button" class="round-button" data-view="${esc(view)}" aria-label="${esc(label)}" title="${esc(label)}">${icon('chevron', 20)}</button>` : ''}</div>`;

// Une tâche = un rond à cocher sur la ligne du temps et une carte à ouvrir. La première est mise en avant.
function taskItem(task, first) {
  return `<li class="path-item${first && !task.done ? ' is-next' : ''}${task.done ? ' is-done' : ''}">${task.canEdit ? `<input type="checkbox" class="path-check" data-done="${esc(task.id)}" ${task.done ? 'checked' : ''} aria-label="${task.done ? 'Rouvrir' : 'Terminer'} ${esc(task.title)}">` : '<span class="path-dot" aria-hidden="true"></span>'}<button type="button" class="path-card" data-task-card="${esc(task.id)}">${task.flag ? `<span class="path-flag${task.late ? ' is-late' : ''}">${esc(task.flag)}</span>` : ''}<strong>${esc(task.title)}</strong><span>${esc(task.meta)}</span></button></li>`;
}

const eventCard = event => `<button type="button" class="event-card" data-event-day="${esc(event.day)}"><span class="date-tile"><strong>${esc(event.dayNumber)}</strong><span>${esc(event.month)}</span></span><span class="event-card-text"><strong>${esc(event.title)}</strong><span>${esc(event.when)}</span>${event.place ? `<span>${icon('pin', 14)}${esc(event.place)}</span>` : ''}</span></button>`;

export function homePage({ hero, notices = '', announcements = '', firstSteps = '', goal = '', shortcuts, tasks, moreTasks, events, members, memberCount }) {
  return `${hero}
${shortcuts.length ? `<nav class="shortcuts" aria-label="Mes rôles">${shortcuts.map(item => `<a class="shortcut" href="${esc(item.href)}" data-view="${esc(item.view)}">${icon(item.icon, 20)}<span>${esc(item.label)}</span></a>`).join('')}</nav>` : ''}
${notices}${firstSteps}${goal}
<div class="home-columns"><section aria-labelledby="home-tasks">${sectionHead('home-tasks', 'À faire', 'Mes tâches', 'Toutes mes tâches')}${tasks.length ? `<ol class="path">${tasks.map((task, i) => taskItem(task, i === 0)).join('')}</ol>${moreTasks ? `<button type="button" class="text-button" data-view="Mes tâches">Voir ${moreTasks} autre${moreTasks > 1 ? 's' : ''} tâche${moreTasks > 1 ? 's' : ''}</button>` : ''}` : '<div class="calm">Rien à faire pour l’instant. Les tâches de tes rôles arriveront ici.</div>'}</section>
<div class="home-side"><section aria-labelledby="home-events">${sectionHead('home-events', 'À venir', 'Calendrier', 'Ouvrir le calendrier')}${events.length ? `<div class="rail">${events.map(eventCard).join('')}</div>` : '<div class="calm">Aucun rendez-vous à venir. Ajoute le prochain dans le calendrier.</div>'}</section>${announcements}</div></div>
<section aria-labelledby="home-team">${sectionHead('home-team', `L’équipe <small>${memberCount}</small>`, 'Équipe', 'Voir toute l’équipe')}<ul class="rail people">${members.map(member => `<li>${avatarMarkup(member)}<strong>${esc(member.name)}</strong><span>${esc(member.roles)}</span></li>`).join('')}</ul></section>`;
}
