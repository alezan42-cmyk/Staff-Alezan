import { EVENT_PRESETS, SCOUT_EVENT_KINDS } from '../config/staff.config.js';
import { kindOptions, NEW_KIND } from '../lib/calendar-agenda.js';

const REPEAT_OPTIONS = [['', 'Ne pas répéter'], ['7', 'Chaque semaine'], ['14', 'Toutes les 2 semaines']];

function initialPreset(event) {
  if (!event) return EVENT_PRESETS[0]?.id || 'custom';
  if (event.all_day) return EVENT_PRESETS.find(p => p.allDay)?.id || 'custom';
  const start = String(event.starts_time || '').slice(0, 5), end = String(event.ends_time || '').slice(0, 5);
  return EVENT_PRESETS.find(p => !p.allDay && p.start === start && p.end === end)?.id || 'custom';
}

// Champs du formulaire d'événement (création ou modification).
export function eventFormFields({ event, memberNames, audienceMembers = [], todayISO, esc, usedKinds = [] }) {
  const val = key => esc(event?.[key] ?? '');
  const startDate = event?.starts_at || todayISO();
  const endDate = event?.ends_at || startDate;
  const allDay = Boolean(event?.all_day);
  const preset = initialPreset(event);
  const chosen = new Set(event?.responsible_names || []);
  const names = [...new Set([...memberNames, ...chosen])];
  const first = EVENT_PRESETS.find(p => !p.allDay);
  const audience = new Set(event?.audience_ids || []);
  const personal = audience.size > 0;
  const startTime = allDay ? '' : String(event?.starts_time || first?.start || '').slice(0, 5);
  const endTime = allDay ? '' : String(event?.ends_time || first?.end || '').slice(0, 5);
  return `
<div class="wide"><label for="event-title">Nom</label><input class="field" id="event-title" name="title" value="${val('title')}" required autocomplete="off"></div>
<div><label for="event-start-date">Du</label><input class="field" id="event-start-date" name="starts_at" type="date" required value="${esc(startDate)}"></div>
<div><label for="event-end-date">Au</label><input class="field" id="event-end-date" name="ends_at" type="date" required value="${esc(endDate)}"></div>
<div class="wide"><label for="event-preset">Horaire</label><select class="field" id="event-preset">
  ${EVENT_PRESETS.map(p => `<option value="${esc(p.id)}" ${preset === p.id ? 'selected' : ''}>${esc(p.label)} · ${p.allDay ? 'toute la journée' : `${esc(p.start)}–${esc(p.end)}`}</option>`).join('')}
  <option value="custom" ${preset === 'custom' ? 'selected' : ''}>Personnalisé</option></select></div>
<div><label for="event-start-time">Début</label><input class="field" id="event-start-time" name="starts_time" type="time" value="${esc(startTime)}" ${allDay ? 'disabled' : ''}></div>
<div><label for="event-end-time">Fin</label><input class="field" id="event-end-time" name="ends_time" type="time" value="${esc(endTime)}" ${allDay ? 'disabled' : ''}></div>
<input type="checkbox" name="all_day" id="event-all-day" hidden ${allDay ? 'checked' : ''}>
${event ? '' : `<div class="wide event-repeat"><label for="event-repeat">Répétition</label><select class="field" id="event-repeat" name="repeat_step">${REPEAT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
  <div id="event-repeat-until-wrap" hidden><label for="event-repeat-until">Jusqu’au (inclus)</label><input class="field" id="event-repeat-until" name="repeat_until" type="date"><small id="event-repeat-count" aria-live="polite"></small></div></div>`}
<div class="wide"><label for="event-location">Lieu</label><input class="field" id="event-location" name="location" value="${val('location')}" placeholder="Adresse ou lien de visioconférence"></div>
<fieldset class="wide chip-fieldset event-audience"><legend>Pour qui ?</legend><div class="chip-group"><label class="chip-choice"><input type="radio" name="audience_mode" value="all" ${personal ? '' : 'checked'}><span>Tout le staff</span></label><label class="chip-choice"><input type="radio" name="audience_mode" value="some" ${personal ? 'checked' : ''}><span>Une ou plusieurs personnes</span></label></div>
<div class="chip-group" id="event-audience-people" ${personal ? '' : 'hidden'}>${audienceMembers.length ? audienceMembers.map(m => `<label class="chip-choice"><input type="checkbox" name="audience_ids" value="${esc(m.id)}" ${audience.has(m.id) ? 'checked' : ''}><span>${esc(m.label)}</span></label>`).join('') : '<span class="muted">Aucun chef inscrit.</span>'}</div><small class="muted">Un événement personnel n’apparaît que dans l’agenda des personnes choisies (et de son créateur).</small></fieldset>
<details class="wide scout-share-fields" ${event?.scout_visible ? 'open' : ''}><summary>Pour les scouts <span class="muted">${event?.scout_visible ? 'dans l’agenda des scouts' : 'non visible'}</span></summary>
  <div class="scout-share-body"><label class="chip-choice"><input type="checkbox" name="scout_visible" id="event-scout-visible" ${event?.scout_visible ? 'checked' : ''}><span>Partager dans l’agenda des scouts</span></label>
  <p class="muted"><small>Les scouts reçoivent uniquement : le type, la date, l’heure, le lieu et la note ci-dessous. Ni le nom de l’événement, ni les notes, responsables ou documents du staff. Indisponible pour un événement réservé à certaines personnes.</small></p>
  <div class="kind-field"><label for="event-scout-kind">Type</label><select class="field" id="event-scout-kind" name="scout_kind">${kindOptions(SCOUT_EVENT_KINDS.map(([value]) => value), usedKinds, event?.scout_kind).map(kind => `<option value="${esc(kind)}" ${(event?.scout_kind || SCOUT_EVENT_KINDS[0][0]) === kind ? 'selected' : ''}>${esc(kind)}</option>`).join('')}<option value="${NEW_KIND}">＋ Autre type…</option></select>
  <input class="field kind-new" id="event-scout-kind-new" name="scout_kind_new" maxlength="40" placeholder="Nom du nouveau type (ex. Soirée jeux)" aria-label="Nom du nouveau type"></div>
  <div><label for="event-scout-note">Note pour les scouts</label><textarea class="field" id="event-scout-note" name="scout_note" rows="3" maxlength="1500" placeholder="Ex. : apporter une gourde et un pique-nique">${val('scout_note')}</textarea></div></div></details>
<fieldset class="wide chip-fieldset"><legend>Chefs responsables</legend><div class="chip-group">${names.length ? names.map(n => `<label class="chip-choice"><input type="checkbox" name="responsible_names" value="${esc(n)}" ${chosen.has(n) ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('') : '<span class="muted">Aucun chef actif cette saison.</span>'}</div></fieldset>
<div class="wide"><label for="event-file-url">Document de réunion (lien Drive)</label><input class="field" id="event-file-url" name="file_url" value="${val('file_url')}" type="url" placeholder="https://drive.google.com/…"></div>
<div class="wide"><label for="event-file-name">Nom du document</label><input class="field" id="event-file-name" name="file_name" value="${val('file_name')}" placeholder="Ordre du jour, compte rendu…"></div>
<div class="wide"><label for="event-notes">Notes</label><textarea class="field" id="event-notes" name="notes" rows="2">${val('notes')}</textarea></div>`;
}

// Comportement dynamique du formulaire (modèles d'horaire, dates liées, répétition).
export function bindEventForm(root, { countOccurrences }) {
  const $ = id => root.querySelector(id);
  const startDate = $('#event-start-date'), endDate = $('#event-end-date'), startTime = $('#event-start-time'), endTime = $('#event-end-time');
  const allDay = $('#event-all-day'), preset = $('#event-preset'), repeat = $('#event-repeat'), until = $('#event-repeat-until');
  const sync = () => { startTime.disabled = endTime.disabled = allDay.checked; };
  const applyPreset = () => {
    const p = EVENT_PRESETS.find(item => item.id === preset.value);
    if (!p) { allDay.checked = false; return sync(); }
    allDay.checked = Boolean(p.allDay);
    startTime.value = p.allDay ? '' : p.start;
    endTime.value = p.allDay ? '' : p.end;
    sync();
  };
  const markCustom = () => { if (!allDay.checked) preset.value = 'custom'; };
  const updateCount = () => {
    if (!repeat) return;
    const wrap = $('#event-repeat-until-wrap'), label = $('#event-repeat-count');
    wrap.hidden = !repeat.value;
    until.required = Boolean(repeat.value);
    if (!repeat.value) return;
    until.min = startDate.value;
    try { label.textContent = until.value ? `${countOccurrences(startDate.value, until.value, Number(repeat.value))} événement(s) seront créés.` : ''; }
    catch (error) { label.textContent = error.message; }
  };
  const syncAudience = () => { const people = $('#event-audience-people'); if (people) people.hidden = root.querySelector('input[name="audience_mode"]:checked')?.value !== 'some'; };
  root.querySelectorAll('input[name="audience_mode"]').forEach(r => { r.onchange = syncAudience; });
  preset.onchange = applyPreset;
  startTime.oninput = endTime.oninput = markCustom;
  startDate.onchange = () => { endDate.min = startDate.value; if (endDate.value < startDate.value) endDate.value = startDate.value; updateCount(); };
  endDate.min = startDate.value;
  if (repeat) { repeat.onchange = updateCount; until.onchange = updateCount; }
  sync();
  $('#event-title').focus();
}
