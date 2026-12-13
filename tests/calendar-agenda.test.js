import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaGroups, dayHeading, timeBlock, rangeText, kindOptions, resolveKind, NEW_KIND } from '../src/lib/calendar-agenda.js';

const ev = (id, starts_at, extra = {}) => ({ id, title: id, starts_at, ...extra });
test('groupes par jour, triés par heure, multi-jours une seule fois', () => {
  const events = [ev('b', '2026-12-12', { starts_time: '15:00' }), ev('a', '2026-12-12', { starts_time: '09:00' }), ev('camp', '2026-11-28', { ends_at: '2026-12-03' }), ev('c', '2026-12-20')];
  const groups = agendaGroups(events, '2026-12-01', '2026-12-31');
  assert.deepEqual(groups.map(g => [g.key, g.items.map(i => i.id)]), [['2026-12-01', ['camp']], ['2026-12-12', ['a', 'b']], ['2026-12-20', ['c']]]);
});
test('jour sélectionné : événements qui couvrent ce jour', () => {
  const events = [ev('camp', '2026-12-10', { ends_at: '2026-12-14' }), ev('x', '2026-12-12'), ev('y', '2026-12-13')];
  assert.deepEqual(agendaGroups(events, '2026-12-01', '2026-12-31', '2026-12-12').flatMap(g => g.items.map(i => i.id)), ['camp', 'x']);
});
test('titre de jour, bloc horaire, plage', () => {
  assert.deepEqual(dayHeading('2026-12-12', '2026-12-12'), { text: 'Samedi 12 décembre', relative: 'Aujourd’hui' });
  assert.deepEqual(timeBlock({ starts_time: '14:00:00', ends_time: '17:30:00' }), { main: '14:00', sub: '17:30' });
  assert.deepEqual(timeBlock({ all_day: true }), { main: 'Journée', sub: '' });
  assert.equal(rangeText({ starts_at: '2027-07-10', ends_at: '2027-07-20' }), '10 juil. → 20 juil.');
  assert.equal(rangeText({ starts_at: '2027-07-10' }), '');
});
test('types de réunion : config + déjà utilisés, sans doublon', () => {
  assert.deepEqual(kindOptions(['Réunion', 'Hike'], ['hike', 'Soirée jeux', null], 'Week-end'), ['Réunion', 'Hike', 'Soirée jeux', 'Week-end']);
  assert.equal(resolveKind(NEW_KIND, '  Soirée jeux  '), 'Soirée jeux');
  assert.equal(resolveKind('Hike', 'ignoré'), 'Hike');
  assert.equal(resolveKind(NEW_KIND, ''), '');
  assert.equal(resolveKind(NEW_KIND, 'x'.repeat(80)).length, 40);
});

import { buildCalendarIcs } from '../supabase/functions/_shared/calendar-ics.js';
test('le lien de l’album photo est dans la description et en URL de l’événement', () => {
  const ics = buildCalendarIcs([{ id: 'x', title: 'Hike', starts_at: '2027-03-06', photo_url: 'https://photos.example.test/a?b=1,2' }], 'Test');
  assert.match(ics, /DESCRIPTION:Album photos : https:\/\/photos\.example\.test\/a\?b=1\\,2/);
  assert.match(ics, /URL:https:\/\/photos\.example\.test\/a\?b=1\\,2/);
  assert.doesNotMatch(buildCalendarIcs([{ id: 'y', title: 'R', starts_at: '2027-03-06' }], 'T'), /Album photos|URL:/);
});
