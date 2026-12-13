import test from 'node:test';
import assert from 'node:assert/strict';
import { BADGES, BADGE_REGIONS } from '../src/config/badges.catalog.js';
import { badgeIdFromText, answerBadges, badgeProgress, scoutStatus, patrolVotes, parseResponses, matchResponses, buildFormScript } from '../src/lib/badges.js';

test('catalogue : 15 badges, 5 contrées, 2 actions obligatoires de 45°, ids uniques', () => {
  assert.equal(Object.keys(BADGES).length, 15);
  assert.equal(BADGE_REGIONS.length, 5);
  const ids = new Set();
  for (const badge of Object.values(BADGES)) {
    assert.equal(badge.actions.filter(a => a.required).length, 2, badge.id);
    assert.deepEqual(badge.actions.filter(a => a.required).map(a => a.degrees), [45, 45]);
    assert.equal(badge.actions.filter(a => a.degrees != null).reduce((n, a) => n + a.degrees, 0) >= 360, true, badge.id);
    for (const a of badge.actions) { assert.ok(!ids.has(a.id), a.id); ids.add(a.id); }
  }
  assert.equal(BADGE_REGIONS.flatMap(r => r.badges).length, 15);
});
test('noms de badges tolérants', () => {
  assert.equal(badgeIdFromText('Secourisme'), 'secourisme');
  assert.equal(badgeIdFromText('Art (Wuta)'), 'art');
  assert.equal(badgeIdFromText(' bien-être '), 'bienetre');
  assert.equal(badgeIdFromText('Solidarité'), 'solidarite');
  assert.equal(badgeIdFromText('Sécurité (Fajro)'), 'securite');
  assert.equal(badgeIdFromText('Danse'), null);
  assert.deepEqual(answerBadges('Brico, Woodcraft, Survie'), { ids: ['brico', 'woodcraft', 'survie'], multiple: true, unknown: [] });
});
test('avancée : 90° d’office + actions cochées, personnalisées comprises', () => {
  const empty = badgeProgress('art', []);
  assert.equal(empty.degrees, 90); assert.equal(empty.percent, 25); assert.equal(empty.complete, false);
  const rows = [{ action_key: 'art-04', degrees: 270 }];
  const done = badgeProgress('art', rows);
  assert.equal(done.degrees, 360); assert.ok(done.complete); assert.equal(done.remaining, 0);
  const custom = badgeProgress('art', [{ action_key: 'art-04', degrees: 200 }, { action_key: 'custom:x', degrees: 100 }]);
  assert.equal(custom.degrees, 390); assert.equal(custom.percent, 100);
});
test('objectif : un badge personnel et celui de la patrouille, deux badges différents', () => {
  const full = k => [{ action_key: `${k}-04`, degrees: 270 }];
  assert.ok(scoutStatus({ personal: 'art', patrolBadge: 'survie', actionsByBadge: { art: [{ action_key: 'art-04', degrees: 270 }], survie: [{ action_key: 'survie-06', degrees: 250 }, { action_key: 'survie-07', degrees: 20 }] } }).goalReached);
  assert.equal(scoutStatus({ personal: 'art', patrolBadge: 'art', actionsByBadge: { art: full('art') } }).goalReached, false);
  assert.deepEqual(scoutStatus({ personal: null, patrolBadge: null, actionsByBadge: {} }).missing, ['badge personnel', 'badge de patrouille']);
});
test('votes de patrouille : majorité et égalité', () => {
  const patrols = [{ id: 'p1', name: 'Faucons' }, { id: 'p2', name: 'Lynx' }];
  const scouts = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, patrol_id: i < 3 ? 'p1' : 'p2' }));
  const choices = new Map([['a', { patrol_vote: 'survie' }], ['b', { patrol_vote: 'survie' }], ['c', { patrol_vote: 'sport' }], ['d', { patrol_vote: 'sport' }]]);
  const [f, l] = patrolVotes(scouts, choices, patrols);
  assert.deepEqual(f.top, ['survie']); assert.equal(f.voters, 3);
  assert.deepEqual(l.top, ['sport']);
  const tie = patrolVotes(scouts.slice(0, 2), new Map([['a', { patrol_vote: 'survie' }], ['b', { patrol_vote: 'sport' }]]), [patrols[0]])[0];
  assert.deepEqual(tie.top.sort(), ['sport', 'survie']);
});
const matrix = [
  ['Horodateur', 'Nom/Totem', 'Patrouille', 'Badge Personnel (Tu le fais donc seul)', 'Badge de Patrouille (Vous le faites en patrouille, votez…)', null, null, 'Patrouille', 'Badge'],
  ['2026-11-01 09:00:00', 'Alpha ', 'Faucons', 'Woodcraft', 'Survie', null, null, null, null],
  ['2026-11-02 09:00:00', 'alpha', 'Faucons', 'Sport', 'Survie', null, null, null, null],
  ['2026-11-01 10:00:00', 'Beta', 'Lynx', 'Cuisine', 'Brico, Survie', null, null, null, null],
  [null, null, 'Cougars', null, null, null, null, 'Faucons', '=FORMULE()'],
  ['2026-11-03 10:00:00', 'Gamma Dupont', 'Lynx', 'Danse', 'Sport', null, null, null, null]
];
test('import : colonnes repérées par titre, doublons (dernier gagne), réponses multiples et lignes d’aide ignorées', () => {
  const out = parseResponses(matrix);
  assert.equal(out.ignored, 1); assert.equal(out.duplicates, 1);
  const byName = Object.fromEntries(out.responses.map(r => [r.name.trim().toLowerCase(), r]));
  assert.equal(byName.alpha.personal, 'sport'); assert.equal(byName.alpha.vote, 'survie');
  assert.equal(byName.beta.personal, 'cuisine'); assert.equal(byName.beta.vote, null); assert.match(byName.beta.issues[0], /plusieurs badges de patrouille/);
  assert.equal(byName['gamma dupont'].personal, null); assert.match(byName['gamma dupont'].issues[0], /inconnu/);
  assert.throws(() => parseResponses([['a', 'b']]), /Colonnes introuvables/);
});
test('rapprochement des noms avec le roster', () => {
  const scouts = [
    { id: '1', first_name: 'Alice', last_name: 'Durand', name: 'Alice Durand', totem: 'Alpha', patrol_id: 'p1' },
    { id: '2', first_name: 'Bob', last_name: 'Martin', name: 'Bob Martin', totem: null, patrol_id: 'p2' },
    { id: '3', first_name: 'Bob', last_name: 'Leroy', name: 'Bob Leroy', totem: null, patrol_id: 'p1' },
    { id: '4', first_name: 'Gamma', last_name: 'Dupont', name: 'Gamma Dupont', totem: 'Gamma', patrol_id: 'p2' }
  ];
  const patrolName = s => ({ p1: 'Les Faucons', p2: 'Lynx' }[s.patrol_id]);
  const r = (name, patrol) => ({ name, patrol });
  const out = matchResponses([r('alpha', 'Faucons'), r('Bob', 'Lynx'), r('Bob', 'Cougars'), r('Dupont Gamma', 'Lynx'), r('Zorro', 'Lynx'), r('martin', 'Lynx')], scouts, patrolName);
  assert.deepEqual(out.map(o => [o.status, o.scoutId]), [['ok', '1'], ['ok', '2'], ['ambiguous', null], ['ok', '4'], ['unmatched', null], ['probable', '2']]);
});
test('script du formulaire : patrouilles et 15 badges, chaînes échappées', () => {
  const script = buildFormScript({ title: 'Badges "Test" 2026-2027', patrols: ['Faucons', "L'Aigle"] });
  assert.ok(script.includes('"Faucons","L\'Aigle"') && script.includes('Art (Wuta)') && script.includes('Woodcraft (Tân)'));
  assert.equal((script.match(/\(Wuta\)|\(Kalayo\)|\(Fajro\)|\(Yangin\)|\(Tân\)/g) || []).length, 15);
  new Function(script); // syntaxe valide
});
import { cleanupDue, buildArchiveCsv } from '../src/lib/badges.js';
test('rappel de nettoyage : à partir de juin de l’année de fin de saison', () => {
  assert.equal(cleanupDue('2026-2027', '2026-12-13'), false);
  assert.equal(cleanupDue('2026-2027', '2027-05-31'), false);
  assert.equal(cleanupDue('2026-2027', '2027-06-01'), true);
  assert.equal(cleanupDue('n/a', '2030-01-01'), false);
});
test('archive CSV : une ligne par scout et badge, guillemets échappés', () => {
  const csv = buildArchiveCsv({ scouts: [{ id: 's', totem: 'Al"pha', patrol_id: 'p' }], choices: new Map([['s', { personal_badge: 'art' }]]), patrolChoices: new Map([['p', 'survie']]), actions: [{ scout_id: 's', badge: 'art', action_key: 'art-04', degrees: 270 }], patrolName: () => 'Faucons' });
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /"Al""pha";"Faucons";"Personnel";"Art";"360";"360";"oui"/);
  assert.match(lines[2], /"Patrouille";"Survie";"90"/);
});
