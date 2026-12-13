import test from 'node:test';
import assert from 'node:assert/strict';
import { dateText, timeText, groupByMonth, shareUrl } from '../src/lib/scout-schedule.js';

test('dates en français, jour unique et plage', () => {
  assert.equal(dateText('2027-01-16', '2027-01-16'), 'samedi 16 janvier');
  assert.equal(dateText('2027-07-10', '2027-07-20'), 'du samedi 10 au mardi 20 juillet');
  assert.equal(dateText('2027-02-27', '2027-03-02'), 'du samedi 27 février au mardi 2 mars');
});
test('heures', () => {
  assert.equal(timeText({ all_day: true }), 'Toute la journée');
  assert.equal(timeText({ starts_time: '14:00:00', ends_time: '17:30:00' }), '14:00 – 17:30');
  assert.equal(timeText({ starts_time: '14:00:00' }), 'à partir de 14:00');
  assert.equal(timeText({}), '');
});
test('regroupement par mois', () => {
  const g = groupByMonth([{ starts_at: '2027-01-16' }, { starts_at: '2027-01-30' }, { starts_at: '2027-02-06' }]);
  assert.deepEqual(g.map(x => [x.label, x.items.length]), [['Janvier 2027', 2], ['Février 2027', 1]]);
});
test('le lien met le jeton dans le fragment', () => {
  assert.equal(shareUrl('https://staff-alezan.pages.dev/?x=1#/accueil', 'abc'), 'https://staff-alezan.pages.dev/horaires.html#abc');
});

import { scoutFeedUrl, toWebcal } from '../src/lib/scout-schedule.js';
import { buildCalendarIcs } from '../supabase/functions/_shared/calendar-ics.js';
test('lien d’abonnement agenda des scouts', () => {
  const url = scoutFeedUrl('https://x.supabase.co', 'tok');
  assert.equal(url, 'https://x.supabase.co/functions/v1/calendar-feed?token=tok&audience=scouts');
  assert.equal(toWebcal(url).slice(0, 25), 'webcal://x.supabase.co/fu');
});
test('ICS scouts : seulement type, lieu, note ; uid stable et opaque', () => {
  const ics = buildCalendarIcs([{ id: 'abc123', title: 'Réunion', starts_at: '2027-01-16', ends_at: '2027-01-16', starts_time: '14:00:00', ends_time: '17:00:00', location: 'Local', notes: 'Apporter une gourde' }], 'Horaires scouts');
  assert.match(ics, /UID:abc123@staff-portal/);
  assert.match(ics, /SUMMARY:Réunion/);
  assert.match(ics, /DESCRIPTION:Apporter une gourde/);
  assert.doesNotMatch(ics, /Responsables|URL:/);
});
