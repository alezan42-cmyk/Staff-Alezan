import test from 'node:test';
import assert from 'node:assert/strict';
import { repeatDates, addDays, daysBetween } from '../src/lib/recurrence.js';
import { buildCalendarIcs } from '../supabase/functions/_shared/calendar-ics.js';

test('repeatDates : chaque semaine, bornes incluses', () => {
  assert.deepEqual(repeatDates('2026-12-12', '2027-01-02', 7), ['2026-12-12', '2026-12-19', '2026-12-26', '2027-01-02']);
});
test('repeatDates : sûr au changement d’heure', () => {
  const dates = repeatDates('2027-03-20', '2027-04-03', 7);
  assert.deepEqual(dates, ['2027-03-20', '2027-03-27', '2027-04-03']);
});
test('repeatDates : refuse trop d’occurrences et dates inversées', () => {
  assert.throws(() => repeatDates('2026-01-01', '2030-01-01', 7, 60), /Trop d/);
  assert.throws(() => repeatDates('2026-12-12', '2026-12-01', 7), /postérieure/);
});
test('addDays / daysBetween', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-12', '2026-12-14'), 2);
});
test('ICS : événement horaire, journée entière et échappement', () => {
  const ics = buildCalendarIcs([
    { id: 'a', title: 'Réu; staff, 1', starts_at: '2026-12-12', ends_at: '2026-12-12', starts_time: '14:00:00', ends_time: '17:30:00', location: 'Local' },
    { id: 'b', title: 'Camp', starts_at: '2027-07-10', ends_at: '2027-07-12', all_day: true }
  ], 'Test');
  assert.match(ics, /DTSTART:20261212T140000/);
  assert.match(ics, /DTEND:20261212T173000/);
  assert.ok(ics.includes('SUMMARY:Réu' + String.fromCharCode(92) + '; staff' + String.fromCharCode(92) + ', 1'));
  assert.match(ics, /DTSTART;VALUE=DATE:20270710/);
  assert.match(ics, /DTEND;VALUE=DATE:20270713/);
  assert.match(ics, /\r\nEND:VCALENDAR\r\n$/);
});

import { eventVisibleTo, audienceFromForm, audienceLabel } from '../src/lib/event-audience.js';

test('audience : tout le staff par défaut, sinon personnes ciblées et créateur', () => {
  assert.ok(eventVisibleTo({ audience_ids: [] }, 'u1'));
  assert.ok(eventVisibleTo({}, 'u1'));
  assert.ok(eventVisibleTo({ audience_ids: ['u1', 'u2'] }, 'u2'));
  assert.ok(eventVisibleTo({ audience_ids: ['u2'], created_by: 'u1' }, 'u1'));
  assert.ok(!eventVisibleTo({ audience_ids: ['u2'], created_by: 'u3' }, 'u1'));
});

test('audience : validation du formulaire et libellé', () => {
  assert.deepEqual(audienceFromForm('all', ['u1']), []);
  assert.deepEqual(audienceFromForm('some', 'u1'), ['u1']);
  assert.deepEqual(audienceFromForm('some', ['u1', 'u1', 'u2']), ['u1', 'u2']);
  assert.throws(() => audienceFromForm('some', []), /au moins une personne/);
  const people = [{ id: 'u1', totem: 'Aquila' }, { id: 'u2', name: 'Bastien' }];
  assert.equal(audienceLabel({ audience_ids: ['u1', 'u2'] }, people), 'Aquila, Bastien');
  assert.equal(audienceLabel({ audience_ids: [] }, people), '');
  assert.equal(audienceLabel({ audience_ids: ['x'] }, people), 'Personnel');
});
