import test from 'node:test';
import assert from 'node:assert/strict';
import { eventKey, dueFromEvent, eventForSeason, eventChoices, offsetLabel } from '../src/lib/task-event.js';
import { taskDueFields } from '../src/components/task-due.js';
import { TASK_EVENT_OFFSETS } from '../src/config/staff.config.js';

const events = [
  { id: 'a', title: 'Semaine Vélo 🚴', starts_at: '2027-02-28', ends_at: '2027-03-04' },
  { id: 'b', title: 'semaine vélo 2028', starts_at: '2028-02-27' },
  { id: 'p', title: 'Semaine vélo', starts_at: '2027-02-01', audience_ids: ['x'] },
  ...Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, title: 'Réunion', series_id: 's', starts_at: `2027-01-0${i + 1}` }))
];

test('un événement est reconnu d’une année à l’autre', () => {
  assert.equal(eventKey('Semaine Vélo 🚴'), eventKey('semaine VÉLO 2028'));
  assert.notEqual(eventKey('Hike'), eventKey('Hike d’unité'));
  assert.equal(eventForSeason(events, 'Semaine Vélo', '2026-2027').id, 'a');
  assert.equal(eventForSeason(events, 'Semaine Vélo', '2027-2028').id, 'b');
  assert.equal(eventForSeason(events, 'Semaine Vélo', '2028-2029'), null);
});

test('échéance calculée depuis l’événement', () => {
  assert.equal(dueFromEvent(events[0], 7), '2027-02-21');
  assert.equal(offsetLabel(TASK_EVENT_OFFSETS, 7), '1 semaine avant');
  assert.equal(offsetLabel(TASK_EVENT_OFFSETS, 5), '5 jours avant');
});

test('choix : pas d’événement personnel ni passé, série limitée, choix actuel gardé', () => {
  const ids = eventChoices(events, '2027-01-01').map(e => e.id);
  assert.ok(!ids.includes('p'));
  assert.equal(ids.filter(id => id.startsWith('s')).length, 4);
  assert.deepEqual(eventChoices(events, '2029-01-01', 'a').map(e => e.id), ['a']);
});

test('fiche : tâche annuelle qui attend son événement', () => {
  const html = taskDueFields({ task: { id: 't' }, template: { event_title: 'Camp <x>', event_offset_days: 14, active: true }, events, today: '2027-01-01', offsets: TASK_EVENT_OFFSETS });
  assert.match(html, /value="waiting" selected>Camp &lt;x&gt;/);
  assert.match(html, /value="14" selected/);
});
