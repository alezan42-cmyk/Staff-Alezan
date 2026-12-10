import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonPage } from '../src/pages/season-page.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const base = { current: '2026-2027', previous: '2025-2026', next: '2027-2028', members: [{ id: 'a', totem: '<b>Aquila</b>' }, { id: 'b', name: 'Lynx' }], nextMemberIds: [], nextAssignmentCount: 0, scoutsToPromote: 12, scoutsInNext: 0, esc };

test('la page de saison expose les actions et échappe les noms', () => {
  const html = seasonPage(base);
  for (const id of ['season-team-form', 'season-switch', 'season-apply', 'season-go-patrols', 'season-go-privacy']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes('&lt;b&gt;Aquila&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Aquila</b>'));
  assert.ok(html.includes('Passer à 2027-2028'));
});

test('sans équipe préparée tout le monde est coché, sinon seulement ceux déjà prévus', () => {
  assert.equal((seasonPage(base).match(/checked/g) || []).length, 3); // 2 membres + « reprendre les rôles »
  const html = seasonPage({ ...base, nextMemberIds: ['b'] });
  assert.equal((html.match(/name="carry" value="b" checked/g) || []).length, 1);
  assert.ok(!html.includes('value="a" checked'));
});
