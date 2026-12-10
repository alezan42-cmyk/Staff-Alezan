import test from 'node:test';
import assert from 'node:assert/strict';
import { isResponsible, programCandidates, responsibleKey, isHttpUrl } from '../src/lib/meeting-program.js';
import { programTodoCard, programFields } from '../src/pages/program-page.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const me = { totem: 'Aquila', name: 'Gauthier' };

test('le responsable est reconnu par totem, sinon par nom affiché', () => {
  const event = { responsible_names: ['Aquila', 'Marie Dupont'] };
  assert.equal(responsibleKey(me), 'Aquila');
  assert.ok(isResponsible(event, me));
  assert.ok(isResponsible(event, { totem: '', name: 'Marie Dupont' }));
  assert.ok(!isResponsible(event, { totem: 'Douc', name: 'Bastien' }));
  assert.ok(!isResponsible(event, null));
  assert.ok(!isResponsible({ responsible_names: [''] }, { totem: '', name: '' }));
});

test('le + ne concerne que mes réunions des 7 prochains jours sans fichier', () => {
  const events = [
    { id: 'a', starts_at: '2026-12-12', responsible_names: ['Aquila'] },
    { id: 'today', starts_at: '2026-12-10', starts_time: '09:00', responsible_names: ['Aquila'] },
    { id: 'edge', starts_at: '2026-12-17', responsible_names: ['Aquila'] },
    { id: 'far', starts_at: '2026-12-18', responsible_names: ['Aquila'] },
    { id: 'file', starts_at: '2026-12-13', responsible_names: ['Aquila'], file_url: 'https://drive.google.com/x' },
    { id: 'named', starts_at: '2026-12-13', responsible_names: ['Aquila'], file_name: 'Programme' },
    { id: 'other', starts_at: '2026-12-13', responsible_names: ['Douc'] },
    { id: 'past', starts_at: '2026-12-01', responsible_names: ['Aquila'] },
    { id: 'running', starts_at: '2026-12-08', ends_at: '2026-12-11', responsible_names: ['Aquila'] },
  ];
  assert.deepEqual(programCandidates(events, me, '2026-12-10').map(e => e.id), ['running', 'today', 'a', 'edge']);
  assert.deepEqual(programCandidates(events, null, '2026-12-10'), []);
});

test('la carte d’accueil n’existe que s’il y a une réunion à lier', () => {
  assert.equal(programTodoCard({ events: [], esc }), '');
  const html = programTodoCard({ events: [{ id: 'a' }, { id: 'b' }], esc });
  assert.ok(html.includes('id="program-add"') && html.includes('2 réunions'));
});

test('le formulaire reprend la base des réunions : réunion, nom, lien, note', () => {
  const html = programFields({ events: [{ id: 'e1', title: '<i>Réu</i>', starts_at: '2026-12-12', starts_time: '14:00:00' }], esc, dateLabel: x => x, driveReady: true });
  for (const name of ['event_id', 'file_name', 'file_url', 'notes', 'notify']) assert.ok(html.includes(`name="${name}"`), name);
  assert.ok(html.includes('&lt;i&gt;Réu&lt;/i&gt;') && !html.includes('<i>'));
  assert.ok(html.includes('data-program-drive'));
  assert.ok(!programFields({ events: [], esc, dateLabel: x => x, driveReady: false }).includes('data-program-drive'));
});

test('seuls les liens http(s) sont acceptés', () => {
  assert.ok(isHttpUrl('https://drive.google.com/file/d/1'));
  assert.ok(!isHttpUrl('javascript:alert(1)'));
  assert.ok(!isHttpUrl(''));
});
