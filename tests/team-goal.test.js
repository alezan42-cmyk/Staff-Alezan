import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGoal, teamGoal, goalSentence, helpWanted, doneThisWeek } from '../src/lib/team-goal.js';
import { teamGoalMarkup } from '../src/components/team-goal.js';
import { centerSquare, initialsOf } from '../src/lib/avatars.js';
import { eventKind, calendarYear } from '../src/pages/calendar-page.js';
import { esc } from '../src/lib/escape-html.js';

const today = '2026-12-27';
const task = (id, due_date, status = 'todo', completed_at = null) => ({ id, title: id, due_date, status, completed_at });
const events = [{ title: 'Privé', starts_at: '2026-12-28', audience_ids: ['x'] }, { title: 'Réunion', starts_at: '2026-12-29' }, { title: 'Week-end', starts_at: '2027-01-09' }];

test('objectif automatique : prochain rendez-vous du staff avec assez de tâches, jamais un événement personnel', () => {
  const tasks = [task('a', '2026-12-28'), task('b', '2027-01-05'), task('c', '2027-01-08', 'done', '2026-12-20T10:00:00Z'), task('d', '2027-03-01'), task('vieux', '2026-09-01', 'done', '2026-09-01T10:00:00Z')];
  const goal = teamGoal({ custom: null, tasks, events, today });
  assert.equal(goal.date, '2027-01-09');
  assert.deepEqual([goal.done, goal.total, goal.left], [1, 3, 2]);
  assert.deepEqual(helpWanted(goal, new Set(['a'])).map(t => t.id), ['b']);
  assert.equal(doneThisWeek(tasks, today), 0);
  assert.equal(teamGoal({ custom: null, tasks, events: [], today }).total, 5);
});

test('objectif choisi : prioritaire jusqu’à sa date, puis retour à l’automatique', () => {
  const custom = parseGoal('{"title":" Camp prêt ","date":"2027-01-01","reward":"Souper"}');
  assert.equal(teamGoal({ custom, tasks: [], events, today }).title, 'Camp prêt');
  assert.equal(teamGoal({ custom, tasks: [], events, today: '2027-01-02' }).custom, false);
  for (const bad of [null, '{', '{"title":"","date":"2027-01-01"}', '{"title":"x","date":"demain"}']) assert.equal(parseGoal(bad), null);
});

test('objectif commun : phrases, texte échappé, aucun classement', () => {
  assert.match(goalSentence({ done: 0, total: 0, left: 0 }), /Aucune tâche/);
  assert.match(goalSentence({ done: 3, total: 4, left: 1 }), /plus de la moitié/);
  assert.match(goalSentence({ done: 4, total: 4, left: 0 }), /Bravo à tout le staff/);
  const goal = teamGoal({ custom: { title: '<b>x', date: '2027-01-09', reward: '' }, tasks: [task('a', '2027-01-01')], events, today });
  assert.doesNotMatch(teamGoalMarkup({ goal, dateText: '', help: [], week: 0 }), /<b>x|undefined/);
});

test('photo de profil : carré centré et initiales de secours', () => {
  assert.deepEqual(centerSquare(400, 300), { x: 50, y: 0, side: 300 });
  assert.equal(initialsOf('Écureuil Malin'), 'ÉM');
  assert.equal(initialsOf(''), '?');
});

test('calendrier : couleur selon le public, vue de l’année complète', () => {
  assert.deepEqual([{ audience_ids: ['a'], scout_visible: true }, { scout_visible: true }, {}].map(eventKind), ['is-perso', 'is-scouts', 'is-staff']);
  const html = calendarYear({ year: 2027, events, todayKey: today, esc });
  assert.equal(html.match(/data-month=/g).length, 12);
  assert.match(html, /Janvier 2027, 1 jour avec un événement/);
});
