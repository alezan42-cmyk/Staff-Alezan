import { feedCardMarkup } from './calendar-feed.js';
import { scoutShareMarkup } from './scout-share.js';

export function calendarPage({ monthName, days, monthIndex, year, events, esc, todayISO, eventRow }) {
  const dayCells = days.map(day => {
    const key = `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
    return `<div class="day ${day.getMonth()!==monthIndex?'outside':''} ${key===todayISO()?'today':''}"><span class="day-number">${day.getDate()}</span>${events.filter(event=>event.starts_at<=key&&(event.ends_at||event.starts_at)>=key).map((event,index)=>`<button type="button" class="event-chip ${index%2?'blue':''} ${event.all_day?'all-day':''} ${event.starts_at!==key?'event-continuation':''}" data-edit-event="${event.id}" aria-label="Modifier ${esc(event.title)}" title="Modifier l’événement">${event.all_day?'Toute la journée · ':event.starts_at!==key?'Suite · ':''}${esc(event.title)}</button>`).join('')}</div>`;
  }).join('');
  const monthStart=`${year}-${String(monthIndex+1).padStart(2,'0')}-01`;
  const monthEnd=`${year}-${String(monthIndex+1).padStart(2,'0')}-${String(new Date(year,monthIndex+1,0).getDate()).padStart(2,'0')}`;
  const monthEvents=events.filter(event=>event.starts_at<=monthEnd&&(event.ends_at||event.starts_at)>=monthStart).sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
  return `<section class="card"><div class="list-head"><div class="month-head"><button class="button secondary small" id="prev">←</button><strong>${esc(monthName)}</strong><button class="button secondary small" id="next">→</button></div><div class="page-actions"><button class="button secondary" id="download-ics">Télécharger le calendrier (.ics)</button><button class="button" id="add-event">+ Réunion / événement</button></div></div><div class="calendar-scroll"><div class="calendar">${['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(day=>`<div class="weekday">${day}</div>`).join('')}${dayCells}</div></div>${feedCardMarkup()}${scoutShareMarkup()}<h2 style="margin:20px 0 8px">Détails des rendez-vous</h2>${monthEvents.map(event=>eventRow(event)).join('')||'<div class="empty">Aucun rendez-vous ce mois-ci.</div>'}</section>`;
}
