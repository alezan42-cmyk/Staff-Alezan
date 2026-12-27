import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGoal, teamFires, pickFire, goalSentence, doneThisWeek } from '../src/lib/team-goal.js';
import { teamFiresMarkup } from '../src/components/team-goal.js';
import { centerSquare, initialsOf } from '../src/lib/avatars.js';
import { eventKind, calendarYear } from '../src/pages/calendar-page.js';
import { esc } from '../src/lib/escape-html.js';

const today = '2026-12-27';
const task = (id, due_date, status = 'todo', completed_at = null, event_id = null) => ({ id, title: id, due_date, status, completed_at, event_id });
const events = [{ id: 'velo', title: 'Semaine Vélo', starts_at: '2027-02-28', ends_at: '2027-03-04' }, { id: 'noel', title: 'Veillée', starts_at: '2026-12-19' }];

test('un feu par échéance : événement lié, sinon mois de la date ; la tâche faite y reste', () => {
  const tasks = [task('a', '2027-02-21', 'done', '2026-12-26T10:00:00Z', 'velo'), task('b', '2027-02-14', 'todo', null, 'velo'), task('c', '2027-02-10'), task('d', null)];
  const fires = teamFires({ custom: null, tasks, events, today });
  assert.deepEqual(fires.map(f => f.id), ['2027-02', 'velo', 'none']);
  const velo = fires.find(f => f.id === 'velo');
  assert.deepEqual([velo.done, velo.total, velo.percent], [1, 2, 50]);
  assert.deepEqual(velo.tasks.map(t => t.id), ['b', 'a']);
  assert.equal(fires[0].title, 'Fin février');
  assert.equal(fires[0].date, '2027-02-28');
});

test('un feu complet reste allumé jusqu’à son échéance, puis disparaît ; un retard reste visible', () => {
  const full = [task('a', '2026-12-06', 'done', '2026-12-05T10:00:00Z'), task('v', '2026-12-18', 'done', '2026-12-18T10:00:00Z', 'noel')];
  assert.deepEqual(teamFires({ custom: null, tasks: full, events, today }).map(f => [f.id, f.percent]), [['2026-12', 100]]);
  assert.equal(teamFires({ custom: null, tasks: full, events, today: '2027-01-01' }).length, 0);
  assert.equal(teamFires({ custom: null, tasks: [task('x', '2026-10-01')], events, today }).length, 1);
});

test('objectif du staff : en premier jusqu’à sa date ; feu ouvert par défaut', () => {
  const custom = parseGoal('{"title":" Camp prêt ","date":"2027-03-01","reward":"Souper"}'), tasks = [task('a', '2027-02-21', 'todo', null, 'velo')];
  const fires = teamFires({ custom, tasks, events, today });
  assert.deepEqual([fires[0].title, fires[0].total, fires.length], ['Camp prêt', 1, 2]);
  assert.equal(pickFire(fires, null).id, 'custom');
  assert.equal(pickFire(fires, 'velo').id, 'velo');
  assert.equal(teamFires({ custom, tasks, events, today: '2027-03-02' })[0].id, 'velo');
  assert.equal(pickFire([], null), null);
  for (const bad of [null, '{', '{"title":"","date":"2027-01-01"}', '{"title":"x","date":"demain"}']) assert.equal(parseGoal(bad), null);
});

test('feux : phrases, texte échappé, tâche faite cochée', () => {
  assert.match(goalSentence({ done: 0, total: 3, left: 3 }), /allume le feu/);
  assert.match(goalSentence({ done: 2, total: 4, left: 2 }), /la moitié est faite/);
  assert.match(goalSentence({ done: 4, total: 4, left: 0 }), /Bravo à tout le staff/);
  const fires = teamFires({ custom: null, tasks: [task('<b>x', '2027-01-09', 'done', '2026-12-26T10:00:00Z')], events, today });
  const html = teamFiresMarkup({ fires, fire: fires[0], rows: [{ id: '1', title: '<b>x', done: true, canEdit: true, meta: '' }], dateText: '', week: 0 });
  assert.doesNotMatch(html, /<b>x|undefined|NaN/);
  assert.match(html, /data-done="1" checked/);
  assert.equal(doneThisWeek([task('a', null, 'done', '2026-12-26T10:00:00Z'), task('b', null, 'done', '2026-12-01T10:00:00Z')], today), 1);
});

test('photo de profil : carré centré et initiales de secours', () => {
  assert.deepEqual(centerSquare(400, 300), { x: 50, y: 0, side: 300 });
  assert.equal(initialsOf('Écureuil Malin'), 'ÉM');
  assert.equal(initialsOf(''), '?');
});

test('calendrier : couleur selon le public, vue de l’année complète', () => {
  assert.deepEqual([{ audience_ids: ['a'], scout_visible: true }, { scout_visible: true }, {}].map(eventKind), ['is-perso', 'is-scouts', 'is-staff']);
  const html = calendarYear({ year: 2027, events: [{ title: 'Week-end', starts_at: '2027-01-09' }], todayKey: today, esc });
  assert.equal(html.match(/data-month=/g).length, 12);
  assert.match(html, /Janvier 2027, 1 jour avec un événement/);
});
