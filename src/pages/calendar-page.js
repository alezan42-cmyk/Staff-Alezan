import { feedCardMarkup } from './calendar-feed.js';
import { scoutShareMarkup } from './scout-share.js';
import { agendaGroups, dayHeading, timeBlock, rangeText } from '../lib/calendar-agenda.js';

const pad = value => String(value).padStart(2, '0');
const keyOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const eventsOn = (events, key) => events.filter(event => event.starts_at <= key && (event.ends_at || event.starts_at) >= key);

const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

function agendaCard(event, { esc, todayKey, audienceText }) {
  const time = timeBlock(event), range = rangeText(event);
  const meta = [event.location, event.responsible_names?.length ? `Responsables : ${event.responsible_names.join(', ')}` : '', event.audience_ids?.length ? `Pour : ${audienceText(event)}` : ''].filter(Boolean);
  const past = (event.ends_at || event.starts_at) < todayKey;
  return `<article class="agenda-event ${past ? 'is-past' : ''}" data-edit-event="${event.id}" tabindex="0" role="button" aria-label="Modifier ${esc(event.title)}">
<div class="agenda-time"><strong>${esc(time.main)}</strong>${time.sub ? `<span>${esc(time.sub)}</span>` : ''}</div>
<div class="agenda-body"><h3>${esc(event.title)}</h3>
${range || event.scout_visible || event.audience_ids?.length ? `<div class="agenda-tags">${range ? `<span class="tag">${esc(range)}</span>` : ''}${event.scout_visible ? `<span class="tag scout-tag" title="Dans l’agenda des scouts">Scouts · ${esc(event.scout_kind || '')}</span>` : ''}${event.audience_ids?.length ? '<span class="tag">Personnel</span>' : ''}</div>` : ''}
${meta.length ? `<p class="agenda-meta">${meta.map(esc).join(' · ')}</p>` : ''}${event.notes ? `<p class="agenda-note">${esc(event.notes)}</p>` : ''}</div>
<div class="agenda-actions">${event.photo_url ? `<a class="button secondary small" href="${esc(event.photo_url)}" target="_blank" rel="noopener noreferrer">Photos</a>` : ''}${event.file_url ? `<a class="button secondary small" href="${esc(event.file_url)}" target="_blank" rel="noopener">${esc(event.file_name || 'Fichier')}</a>` : ''}<button type="button" class="icon-button" data-edit-event="${event.id}" title="Modifier" aria-label="Modifier ${esc(event.title)}">${ICON_EDIT}</button><button type="button" class="icon-button danger" data-delete-event="${event.id}" title="Supprimer" aria-label="Supprimer ${esc(event.title)}">${ICON_TRASH}</button></div>
</article>`;
}

export function calendarPage({ monthName, days, monthIndex, year, events, esc, todayISO, selectedDay = null, audienceLabel, canShareScouts = false }) {
  const todayKey = todayISO();
  const dayCells = days.map(day => {
    const key = keyOf(day), dayEvents = eventsOn(events, key), outside = day.getMonth() !== monthIndex;
    const count = dayEvents.length;
    return `<div class="day ${outside ? 'outside' : ''} ${key === todayKey ? 'today' : ''} ${key === selectedDay ? 'selected' : ''} ${count ? 'has-events' : ''}" data-day="${key}">
<button type="button" class="day-number" data-day="${key}" aria-label="${day.getDate()} ${esc(new Intl.DateTimeFormat('fr-BE', { month: 'long' }).format(day))}${count ? `, ${count} événement${count > 1 ? 's' : ''}` : ''}" aria-pressed="${key === selectedDay}">${day.getDate()}</button>${dayEvents.map((event, index) => `<button type="button" class="event-chip ${index % 2 ? 'blue' : ''} ${event.all_day ? 'all-day' : ''} ${event.starts_at !== key ? 'event-continuation' : ''}" data-edit-event="${event.id}" aria-label="Modifier ${esc(event.title)}" title="${esc(event.title)}">${event.all_day ? 'Toute la journée · ' : event.starts_at !== key ? 'Suite · ' : ''}${esc(event.title)}</button>`).join('')}</div>`;
  }).join('');

  const monthStart = `${year}-${pad(monthIndex + 1)}-01`;
  const monthEnd = `${year}-${pad(monthIndex + 1)}-${pad(new Date(year, monthIndex + 1, 0).getDate())}`;
  const groups = agendaGroups(events, monthStart, monthEnd, selectedDay);
  const heading = selectedDay ? dayHeading(selectedDay, todayKey) : null;
  const ctx = { esc, todayKey, audienceText: event => audienceLabel(event) };
  const agenda = groups.map(group => {
    const h = dayHeading(group.key, todayKey);
    return `<section class="agenda-day"><h3 class="agenda-day-title"><span>${esc(h.text)}</span>${h.relative ? `<span class="tag today-tag">${h.relative}</span>` : ''}</h3>${group.items.map(event => agendaCard(event, ctx)).join('')}</section>`;
  }).join('') || `<div class="empty">${selectedDay ? 'Rien de prévu ce jour-là.' : 'Aucun rendez-vous ce mois-ci.'}</div>`;

  return `<section class="card cal-card">
<div class="cal-toolbar"><div class="month-head"><button type="button" class="icon-button" id="prev" aria-label="Mois précédent">‹</button><strong>${esc(monthName)}</strong><button type="button" class="icon-button" id="next" aria-label="Mois suivant">›</button><button type="button" class="button secondary small" id="today" aria-label="Aujourd’hui"><span class="long-label">Aujourd’hui</span><span class="short-label">Auj.</span></button></div><button type="button" class="button" id="add-event" aria-label="Ajouter un événement">+<span class="add-label"> Événement</span></button></div>
<div class="calendar-scroll"><div class="calendar">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => `<div class="weekday">${day}</div>`).join('')}${dayCells}</div></div>
<div class="agenda-head"><h2>${heading ? esc(heading.text) : 'Ce mois-ci'}</h2>${selectedDay ? '<button type="button" class="button secondary small" id="clear-day">Voir tout le mois</button>' : '<span class="muted">Touche un jour pour le détailler</span>'}</div>
<div class="agenda ${selectedDay ? 'single-day' : ''}">${agenda}</div>
<section class="cal-sync"><h2>Synchroniser et partager</h2><div class="page-actions"><button type="button" class="button secondary" id="download-ics">Télécharger le calendrier (.ics)</button></div>${feedCardMarkup()}${canShareScouts ? scoutShareMarkup() : ''}</section>
</section>`;
}
