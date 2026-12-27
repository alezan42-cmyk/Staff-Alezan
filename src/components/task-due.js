import { esc } from '../lib/escape-html.js';
import { dueFromEvent, eventChoices } from '../lib/task-event.js';

const dayText = iso => new Intl.DateTimeFormat('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00:00`));

// Échéance : une date, ou un événement du calendrier (avec un délai avant celui-ci).
export function taskDueFields({ task, template, events, today, offsets, preset = null }) {
  const waiting = Boolean(template?.event_title && !task?.event_id && !task?.due_date), eventId = task?.event_id || preset;
  const byEvent = Boolean(eventId || waiting), offset = Number(eventId ? task?.event_offset_days : template?.event_offset_days) || 0;
  const choices = eventChoices(events, today, eventId), days = offsets.some(([value]) => value === offset) ? offsets : [...offsets, [offset, `${offset} jours avant`]];
  return `<fieldset class="wide form-group task-due"><legend>Échéance</legend>
<div class="segmented"><label><input type="radio" name="due_mode" value="date" ${byEvent ? '' : 'checked'}><span>Une date</span></label><label><input type="radio" name="due_mode" value="event" ${byEvent ? 'checked' : ''}><span>Un événement</span></label></div>
<div data-due="date" ${byEvent ? 'hidden' : ''}><label class="group-row" for="task-due-date"><span>Pour le</span><span class="date-pills"><input id="task-due-date" type="date" name="due_date" value="${esc(task?.due_date || '')}"></span></label></div>
<div data-due="event" ${byEvent ? '' : 'hidden'}><label class="group-row" for="task-event"><span>Pour</span><select id="task-event" name="event_id">${waiting ? `<option value="waiting" selected>${esc(template.event_title)} (pas encore au calendrier)</option>` : '<option value="">Choisir un événement</option>'}${choices.map(event => `<option value="${esc(event.id)}" data-start="${esc(event.starts_at)}" ${event.id === eventId ? 'selected' : ''}>${esc(event.title)} · ${esc(dayText(event.starts_at))}</option>`).join('')}</select></label>
<label class="group-row" for="task-offset"><span>À finir</span><select id="task-offset" name="event_offset_days">${days.map(([value, label]) => `<option value="${value}" ${value === offset ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
<label class="group-row" for="task-yearly"><span>Refaire chaque année<small>La tâche revient avec cet événement à la saison suivante.</small></span><input type="checkbox" role="switch" class="switch" id="task-yearly" name="every_year" ${template?.event_title && template.active ? 'checked' : ''}></label>
<p class="task-due-date" aria-live="polite"></p></div></fieldset>`;
}

export function bindTaskDue(root) {
  const $ = selector => root.querySelector(selector), event = $('#task-event'), offset = $('#task-offset'), text = $('.task-due-date');
  const sync = () => {
    const mode = $('input[name="due_mode"]:checked').value, start = event.selectedOptions[0]?.dataset.start;
    root.querySelectorAll('[data-due]').forEach(part => { part.hidden = part.dataset.due !== mode; });
    event.required = mode === 'event';
    text.textContent = start ? `Échéance : ${dayText(dueFromEvent({ starts_at: start }, offset.value))}. Elle suit l’événement s’il est déplacé.` : event.value === 'waiting' ? 'La date se remplira quand l’événement sera ajouté au calendrier.' : '';
  };
  root.querySelectorAll('input[name="due_mode"]').forEach(radio => { radio.onchange = sync; });
  event.onchange = offset.onchange = sync;
  sync();
}
