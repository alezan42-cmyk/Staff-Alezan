import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonRange, albumFreshness, daysBetween, isHttpsUrl, albumPlan } from '../src/lib/photo-albums.js';
import { PHOTO_PERMANENT_ALBUMS, PHOTO_EVENT_ALBUMS, PHOTO_REMINDER_DAYS, SEASON_FIRST_MONTH } from '../src/config/staff.config.js';

const base = { permanent: PHOTO_PERMANENT_ALBUMS, eventKinds: PHOTO_EVENT_ALBUMS, reminderDays: PHOTO_REMINDER_DAYS, firstMonth: SEASON_FIRST_MONTH };
const ev = (title, starts_at, extra = {}) => ({ id: `e-${title}`, title, starts_at, audience_ids: [], ...extra });

test('plage d’une saison (août → juillet)', () => {
  assert.deepEqual(seasonRange('2026-2027', 8), { start: '2026-08-01', end: '2027-07-31' });
  assert.deepEqual(seasonRange('2026-2027', 9), { start: '2026-09-01', end: '2027-08-31' });
  assert.deepEqual(seasonRange('2026-2027', 1), { start: '2026-01-01', end: '2026-12-31' });
});
test('fraîcheur d’un album permanent', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-13'), 12);
  assert.deepEqual(albumFreshness(null, '2026-12-13', 30), { state: 'missing', days: null });
  assert.deepEqual(albumFreshness({ url: 'https://x' }, '2026-12-13', 30), { state: 'never', days: null });
  assert.deepEqual(albumFreshness({ url: 'https://x', last_added_on: '2026-12-13' }, '2026-12-13', 30), { state: 'fresh', days: 0 });
  assert.equal(albumFreshness({ url: 'https://x', last_added_on: '2026-11-13' }, '2026-12-13', 30).state, 'fresh');
  assert.equal(albumFreshness({ url: 'https://x', last_added_on: '2026-11-12' }, '2026-12-13', 30).state, 'stale');
});
test('liens https uniquement', () => {
  assert.ok(isHttpsUrl('https://photos.app.goo.gl/abc'));
  assert.ok(!isHttpsUrl('http://x.be'));
  assert.ok(!isHttpsUrl('javascript:alert(1)'));
  assert.ok(!isHttpsUrl('pas un lien'));
});
test('plan : événements de la saison, albums rapprochés par type et dates', () => {
  const events = [
    ev('Camp d’été', '2027-07-10', { ends_at: '2027-07-20', scout_kind: 'Camp' }),
    ev('Hike d’automne', '2026-10-17', { scout_kind: 'Hike' }),
    ev('Hike de printemps', '2027-03-06', { scout_kind: 'Hike' }),
    ev('Camp de la saison passée', '2026-07-01', { ends_at: '2026-07-10', scout_kind: 'Camp' }),
    ev('Réunion', '2026-11-01', { scout_kind: 'Réunion' }),
    ev('Hike perso', '2026-11-08', { scout_kind: 'Hike', audience_ids: ['x'] })
  ];
  const albums = [
    { id: 'a1', season: '2026-2027', kind: 'hike', title: 'Hike d’automne', url: 'https://a', event_id: 'e-Hike d’automne', event_start: '2026-10-17', event_end: '2026-10-17' },
    { id: 'a2', season: '2026-2027', kind: 'year', title: 'Année', url: 'https://b', last_added_on: '2026-12-10' },
    { id: 'a3', season: '2026-2027', kind: 'hike', title: 'Hike sans événement', url: 'https://c', event_start: '2026-09-01', event_end: '2026-09-01' },
    { id: 'a4', season: '2025-2026', kind: 'chef', title: 'Ancien', url: 'https://d' }
  ];
  const plan = albumPlan({ ...base, season: '2026-2027', albums, events, todayISO: '2026-12-13' });
  assert.deepEqual(plan.groups.map(g => [g.plural, g.items.map(i => [i.event.title, i.state, i.album?.id || null])]), [
    ['Camps', [['Camp d’été', 'upcoming', null]]],
    ['Hikes', [['Hike d’automne', 'past', 'a1'], ['Hike de printemps', 'upcoming', null]]]
  ]);
  assert.deepEqual(plan.others.map(a => a.id), ['a3']);
  assert.deepEqual(plan.permanent.map(s => [s.def.kind, s.freshness.state]), [['year', 'fresh'], ['chef', 'missing']]);
  assert.deepEqual(plan.toFill.map(s => s.def.kind), ['chef']);
  assert.equal(plan.toCreate.length, 0);
});
test('un événement passé sans album est à créer', () => {
  const plan = albumPlan({ ...base, season: '2026-2027', albums: [], events: [ev('Hike', '2026-10-17', { scout_kind: 'Hike' })], todayISO: '2026-12-13' });
  assert.equal(plan.toCreate.length, 1);
});
