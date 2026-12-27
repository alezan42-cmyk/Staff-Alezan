import { EVENT_PRESETS, SCOUT_EVENT_KINDS } from '../config/staff.config.js';
import { kindOptions, NEW_KIND } from '../lib/calendar-agenda.js';

const REPEAT_OPTIONS = [['', 'Jamais'], ['7', 'Chaque semaine'], ['14', 'Toutes les 2 semaines']];

// Champs du formulaire d'événement (création ou modification).
export function eventFormFields({ event, memberNames, audienceMembers = [], todayISO, esc, usedKinds = [] }) {
  const val = key => esc(event?.[key] ?? '');
  const startDate = event?.starts_at || todayISO();
  const endDate = event?.ends_at || startDate;
  const allDay = Boolean(event?.all_day);
  const chosen = new Set(event?.responsible_names || []);
  const names = [...new Set([...memberNames, ...chosen])];
  const first = EVENT_PRESETS.find(p => !p.allDay);
  const audience = new Set(event?.audience_ids || []);
  const personal = audience.size > 0;
  const startTime = allDay ? '' : String(event?.starts_time || first?.start || '').slice(0, 5);
  const endTime = allDay ? '' : String(event?.ends_time || first?.end || '').slice(0, 5);
  return `
<div class="wide form-group"><input class="group-input is-title" id="event-title" name="title" value="${val('title')}" required autocomplete="off" placeholder="Titre" aria-label="Titre"><input class="group-input" id="event-location" name="location" value="${val('location')}" placeholder="Lieu ou lien de visioconférence" aria-label="Lieu"></div>
<div class="wide form-group"><div class="chip-group preset-row" role="group" aria-label="Horaires habituels">${EVENT_PRESETS.map(p => `<button type="button" class="preset-chip" data-preset="${esc(p.id)}" aria-pressed="false">${esc(p.label)}${p.allDay ? '' : ` <small>${esc(p.start)}–${esc(p.end)}</small>`}</button>`).join('')}</div>
<label class="group-row" for="event-all-day"><span>Toute la journée</span><input type="checkbox" role="switch" class="switch" name="all_day" id="event-all-day" ${allDay ? 'checked' : ''}></label>
<div class="group-row"><span>Début</span><span class="date-pills"><input id="event-start-date" name="starts_at" type="date" required value="${esc(startDate)}" aria-label="Date de début"><input id="event-start-time" name="starts_time" type="time" value="${esc(startTime)}" aria-label="Heure de début" ${allDay ? 'disabled' : ''}></span></div>
<div class="group-row"><span>Fin</span><span class="date-pills"><input id="event-end-date" name="ends_at" type="date" required value="${esc(endDate)}" aria-label="Date de fin"><input id="event-end-time" name="ends_time" type="time" value="${esc(endTime)}" aria-label="Heure de fin" ${allDay ? 'disabled' : ''}></span></div>
${event ? '' : `<label class="group-row" for="event-repeat"><span>Répéter</span><select id="event-repeat" name="repeat_step">${REPEAT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
<div class="group-row" id="event-repeat-until-wrap" hidden><span>Jusqu’au <small id="event-repeat-count" aria-live="polite"></small></span><span class="date-pills"><input id="event-repeat-until" name="repeat_until" type="date" aria-label="Répéter jusqu’au (inclus)"></span></div>`}</div>
<fieldset class="wide form-group chip-fieldset event-audience"><legend>Pour qui ?</legend><div class="chip-group"><label class="chip-choice"><input type="radio" name="audience_mode" value="all" ${personal ? '' : 'checked'}><span>Tout le staff</span></label><label class="chip-choice"><input type="radio" name="audience_mode" value="some" ${personal ? 'checked' : ''}><span>Une ou plusieurs personnes</span></label></div>
<div class="chip-group" id="event-audience-people" ${personal ? '' : 'hidden'}>${audienceMembers.length ? audienceMembers.map(m => `<label class="chip-choice"><input type="checkbox" name="audience_ids" value="${esc(m.id)}" ${audience.has(m.id) ? 'checked' : ''}><span>${esc(m.label)}</span></label>`).join('') : '<span class="muted">Aucun chef inscrit.</span>'}</div><small class="muted">Un événement personnel n’apparaît que dans l’agenda des personnes choisies (et de son créateur).</small></fieldset>
<details class="wide form-group scout-share-fields" ${event?.scout_visible ? 'open' : ''}><summary>Pour les scouts <span class="muted">${event?.scout_visible ? 'dans l’agenda des scouts' : 'non visible'}</span></summary>
  <div class="scout-share-body"><label class="chip-choice"><input type="checkbox" name="scout_visible" id="event-scout-visible" ${event?.scout_visible ? 'checked' : ''}><span>Partager dans l’agenda des scouts</span></label>
  <p class="muted"><small>Les scouts reçoivent uniquement : le type, la date, l’heure, le lieu et la note ci-dessous. Ni le nom de l’événement, ni les notes, responsables ou documents du staff. Indisponible pour un événement réservé à certaines personnes.</small></p>
  <div class="kind-field"><label for="event-scout-kind">Type</label><select class="field" id="event-scout-kind" name="scout_kind">${kindOptions(SCOUT_EVENT_KINDS.map(([value]) => value), usedKinds, event?.scout_kind).map(kind => `<option value="${esc(kind)}" ${(event?.scout_kind || SCOUT_EVENT_KINDS[0][0]) === kind ? 'selected' : ''}>${esc(kind)}</option>`).join('')}<option value="${NEW_KIND}">＋ Autre type…</option></select>
  <input class="field kind-new" id="event-scout-kind-new" name="scout_kind_new" maxlength="40" placeholder="Nom du nouveau type (ex. Soirée jeux)" aria-label="Nom du nouveau type"></div>
  <div><label for="event-scout-note">Note pour les scouts</label><textarea class="field" id="event-scout-note" name="scout_note" rows="3" maxlength="1500" placeholder="Ex. : apporter une gourde et un pique-nique">${val('scout_note')}</textarea></div></div></details>
<fieldset class="wide form-group chip-fieldset"><legend>Chefs responsables</legend><div class="chip-group">${names.length ? names.map(n => `<label class="chip-choice"><input type="checkbox" name="responsible_names" value="${esc(n)}" ${chosen.has(n) ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('') : '<span class="muted">Aucun chef actif cette saison.</span>'}</div></fieldset>
<div class="wide form-group is-padded"><label for="event-file-url">Document de réunion (lien Drive)</label><input class="field" id="event-file-url" name="file_url" value="${val('file_url')}" type="url" placeholder="https://drive.google.com/…"><label for="event-file-name">Nom du document</label><input class="field" id="event-file-name" name="file_name" value="${val('file_name')}" placeholder="Ordre du jour, compte rendu…"></div>
<div class="wide form-group is-padded"><label for="event-notes">Notes</label><textarea class="field" id="event-notes" name="notes" rows="2">${val('notes')}</textarea></div>`;
}

// Comportement dynamique du formulaire (modèles d'horaire, dates liées, répétition).
export function bindEventForm(root, { countOccurrences }) {
  const $ = id => root.querySelector(id);
  const startDate = $('#event-start-date'), endDate = $('#event-end-date'), startTime = $('#event-start-time'), endTime = $('#event-end-time');
  const allDay = $('#event-all-day'), repeat = $('#event-repeat'), until = $('#event-repeat-until');
  const presets = [...root.querySelectorAll('[data-preset]')].map(button => ({ button, ...EVENT_PRESETS.find(item => item.id === button.dataset.preset) }));
  // L'horaire habituel qui correspond aux champs est mis en évidence.
  const sync = () => {
    startTime.disabled = endTime.disabled = allDay.checked;
    presets.forEach(p => p.button.setAttribute('aria-pressed', String(p.allDay ? allDay.checked : !allDay.checked && p.start === startTime.value && p.end === endTime.value)));
  };
  presets.forEach(p => { p.button.onclick = () => { allDay.checked = Boolean(p.allDay); if (!p.allDay) { startTime.value = p.start; endTime.value = p.end; } sync(); }; });
  // Décocher « Toute la journée » propose le premier horaire habituel plutôt que des champs vides.
  allDay.onchange = () => { const usual = EVENT_PRESETS.find(p => !p.allDay); if (!allDay.checked && !startTime.value && usual) { startTime.value = usual.start; endTime.value = usual.end; } sync(); };
  const updateCount = () => {
    if (!repeat) return;
    const wrap = $('#event-repeat-until-wrap'), label = $('#event-repeat-count');
    wrap.hidden = !repeat.value;
    until.required = Boolean(repeat.value);
    if (!repeat.value) return;
    until.min = startDate.value;
    try { label.textContent = until.value ? `· ${countOccurrences(startDate.value, until.value, Number(repeat.value))} événements.` : ''; }
    catch (error) { label.textContent = error.message; }
  };
  const syncAudience = () => { const people = $('#event-audience-people'); if (people) people.hidden = root.querySelector('input[name="audience_mode"]:checked')?.value !== 'some'; };
  root.querySelectorAll('input[name="audience_mode"]').forEach(r => { r.onchange = syncAudience; });
  startTime.oninput = endTime.oninput = sync;
  startDate.onchange = () => { endDate.min = startDate.value; if (endDate.value < startDate.value) endDate.value = startDate.value; updateCount(); };
  endDate.min = startDate.value;
  if (repeat) { repeat.onchange = updateCount; until.onchange = updateCount; }
  sync();
  $('#event-title').focus();
}
