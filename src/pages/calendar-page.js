import { feedCardMarkup } from './calendar-feed.js';
import { scoutShareMarkup } from './scout-share.js';
import { icon } from '../components/icons.js';
import { agendaGroups, dayHeading, timeBlock, rangeText } from '../lib/calendar-agenda.js';

const pad = value => String(value).padStart(2, '0');
const keyOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const eventsOn = (events, key) => events.filter(event => event.starts_at <= key && (event.ends_at || event.starts_at) >= key);

// Couleur d'un événement : partagé avec les scouts, réservé à quelques personnes, ou pour tout le staff.
export const eventKind = event => event.audience_ids?.length ? 'is-perso' : event.scout_visible ? 'is-scouts' : 'is-staff';
const KIND_LEGEND = [['is-staff', 'Staff'], ['is-scouts', 'Avec les scouts'], ['is-perso', 'Personnel']];
const MAX_CHIPS = 3;
const monthLabel = (year, index) => { const text = new Intl.DateTimeFormat('fr-BE', { month: 'long' }).format(new Date(year, index, 1)); return text.charAt(0).toUpperCase() + text.slice(1); };

// Vue de l'année : douze petits mois, un point sous les jours occupés.
export function calendarYear({ year, events, todayKey, esc }) {
  const months = Array.from({ length: 12 }, (_, m) => {
    const offset = (new Date(year, m, 1).getDay() + 6) % 7, length = new Date(year, m + 1, 0).getDate(), days = [];
    let busy = 0;
    for (let d = 1; d <= length; d++) { const key = `${year}-${pad(m + 1)}-${pad(d)}`, has = eventsOn(events, key).length > 0; if (has) busy++; days.push(`<i class="${has ? 'has-event' : ''}${key === todayKey ? ' is-today' : ''}"${d === 1 ? ` style="grid-column:${offset + 1}"` : ''}>${d}</i>`); }
    return `<button type="button" class="mini-month${todayKey.startsWith(`${year}-${pad(m + 1)}`) ? ' is-current' : ''}" data-month="${m}" aria-label="${esc(monthLabel(year, m))} ${year}, ${busy ? `${busy} jour${busy > 1 ? 's' : ''} avec un événement` : 'aucun événement'}"><strong>${esc(monthLabel(year, m))}</strong><span aria-hidden="true">${days.join('')}</span></button>`;
  });
  return `<section class="cal cal-year"><div class="cal-toolbar"><h2 class="cal-title">${year}</h2><div class="cal-actions"><button type="button" class="cal-pill" id="today">Aujourd’hui</button><span class="cal-arrows"><button type="button" id="prev" aria-label="Année précédente">${icon('back', 20)}</button><button type="button" id="next" aria-label="Année suivante">${icon('chevron', 20)}</button></span></div></div><div class="mini-months">${months.join('')}</div></section>`;
}

const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

function agendaCard(event, { esc, todayKey, audienceText, taskCount }) {
  const time = timeBlock(event), range = rangeText(event);
  const meta = [event.location, event.responsible_names?.length ? `Responsables : ${event.responsible_names.join(', ')}` : '', event.audience_ids?.length ? `Pour : ${audienceText(event)}` : ''].filter(Boolean);
  const linked = taskCount(event);
  const past = (event.ends_at || event.starts_at) < todayKey;
  return `<article class="agenda-event ${eventKind(event)} ${past ? 'is-past' : ''}" data-edit-event="${event.id}" tabindex="0" role="button" aria-label="Modifier ${esc(event.title)}">
<div class="agenda-time"><strong>${esc(time.main)}</strong>${time.sub ? `<span>${esc(time.sub)}</span>` : ''}</div>
<div class="agenda-body"><h3>${esc(event.title)}</h3>
${range || event.scout_visible || event.audience_ids?.length ? `<div class="agenda-tags">${range ? `<span class="tag">${esc(range)}</span>` : ''}${event.scout_visible ? `<span class="tag scout-tag" title="Dans l’agenda des scouts">Scouts · ${esc(event.scout_kind || '')}</span>` : ''}${event.audience_ids?.length ? '<span class="tag">Personnel</span>' : ''}</div>` : ''}
${meta.length ? `<p class="agenda-meta">${meta.map(esc).join(' · ')}</p>` : ''}${event.notes ? `<p class="agenda-note">${esc(event.notes)}</p>` : ''}</div>
${linked.total ? `<p class="agenda-tasks">${linked.done} tâche${linked.done > 1 ? 's' : ''} sur ${linked.total} terminée${linked.done > 1 ? 's' : ''}</p>` : ''}
<div class="agenda-actions">${event.audience_ids?.length || past ? '' : `<button type="button" class="button secondary small" data-event-task="${event.id}">+ Tâche</button>`}${event.photo_url ? `<a class="button secondary small" href="${esc(event.photo_url)}" target="_blank" rel="noopener noreferrer">Photos</a>` : ''}${event.file_url ? `<a class="button secondary small" href="${esc(event.file_url)}" target="_blank" rel="noopener">${esc(event.file_name || 'Fichier')}</a>` : ''}<button type="button" class="icon-button" data-edit-event="${event.id}" title="Modifier" aria-label="Modifier ${esc(event.title)}">${ICON_EDIT}</button><button type="button" class="icon-button danger" data-delete-event="${event.id}" title="Supprimer" aria-label="Supprimer ${esc(event.title)}">${ICON_TRASH}</button></div>
</article>`;
}

export function calendarPage({ monthName, days, monthIndex, year, events, esc, todayISO, selectedDay = null, audienceLabel, canShareScouts = false, taskCount = () => ({ total: 0, done: 0 }) }) {
  const todayKey = todayISO();
  const dayCells = days.map(day => {
    const key = keyOf(day), dayEvents = eventsOn(events, key), outside = day.getMonth() !== monthIndex;
    const count = dayEvents.length;
    return `<div class="day ${outside ? 'outside' : ''} ${key === todayKey ? 'today' : ''} ${key === selectedDay ? 'selected' : ''} ${count ? 'has-events' : ''} ${[0, 6].includes(day.getDay()) ? 'is-weekend' : ''}" data-day="${key}">
<button type="button" class="day-number" data-day="${key}" aria-label="${day.getDate()} ${esc(new Intl.DateTimeFormat('fr-BE', { month: 'long' }).format(day))}${count ? `, ${count} événement${count > 1 ? 's' : ''}` : ''}" aria-pressed="${key === selectedDay}">${day.getDate()}</button>${dayEvents.slice(0, dayEvents.length > MAX_CHIPS ? MAX_CHIPS - 1 : MAX_CHIPS).map(event => `<button type="button" class="event-chip ${eventKind(event)} ${event.starts_at !== key ? 'from-before' : ''} ${(event.ends_at || event.starts_at) > key ? 'goes-on' : ''}" data-edit-event="${event.id}" aria-label="Modifier ${esc(event.title)}" title="${esc(event.title)}">${event.starts_at === key || day.getDay() === 1 ? esc(event.title) : '&nbsp;'}</button>`).join('')}${count > MAX_CHIPS ? `<span class="more-events">+${count - MAX_CHIPS + 1}</span>` : ''}</div>`;
  }).join('');

  const monthStart = `${year}-${pad(monthIndex + 1)}-01`;
  const monthEnd = `${year}-${pad(monthIndex + 1)}-${pad(new Date(year, monthIndex + 1, 0).getDate())}`;
  const groups = agendaGroups(events, monthStart, monthEnd, selectedDay);
  const heading = selectedDay ? dayHeading(selectedDay, todayKey) : null;
  const ctx = { esc, todayKey, taskCount, audienceText: event => audienceLabel(event) };
  const agenda = groups.map(group => {
    const h = dayHeading(group.key, todayKey);
    return `<section class="agenda-day"><h3 class="agenda-day-title"><span>${esc(h.text)}</span>${h.relative ? `<span class="tag today-tag">${h.relative}</span>` : ''}</h3>${group.items.map(event => agendaCard(event, ctx)).join('')}</section>`;
  }).join('') || `<div class="empty">${selectedDay ? 'Rien de prévu ce jour-là.' : 'Aucun rendez-vous ce mois-ci.'}</div>`;

  return `<section class="cal">
<div class="cal-toolbar"><button type="button" class="cal-pill" id="cal-year" aria-label="Voir l’année ${year}">${icon('back', 18)}${year}</button><div class="cal-actions"><button type="button" class="cal-pill" id="today">Aujourd’hui</button><span class="cal-arrows"><button type="button" id="prev" aria-label="Mois précédent">${icon('back', 20)}</button><button type="button" id="next" aria-label="Mois suivant">${icon('chevron', 20)}</button></span><button type="button" class="button cal-add" id="add-event" aria-label="Ajouter un événement"><span aria-hidden="true">+</span><span class="add-label">Événement</span></button></div></div>
<div class="cal-columns"><div class="cal-month"><h2 class="cal-title">${esc(monthName)}</h2>
<div class="calendar">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => `<div class="weekday">${day}</div>`).join('')}${dayCells}</div>
<p class="cal-legend">${KIND_LEGEND.map(([kind, label]) => `<span class="${kind}">${label}</span>`).join('')}</p></div>
<div class="cal-agenda"><div class="agenda-head"><h2>${heading ? esc(heading.text) : 'Ce mois-ci'}</h2>${selectedDay ? '<button type="button" class="button secondary small" id="clear-day">Tout le mois</button>' : ''}</div>
<div class="agenda ${selectedDay ? 'single-day' : ''}">${agenda}</div></div></div>
<section class="cal-sync card"><h2>Synchroniser et partager</h2><div class="page-actions"><button type="button" class="button secondary" id="download-ics">Télécharger le calendrier (.ics)</button></div>${feedCardMarkup()}${canShareScouts ? scoutShareMarkup() : ''}</section>
</section>`;
}
