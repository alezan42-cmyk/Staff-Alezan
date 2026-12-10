import test from 'node:test';
import assert from 'node:assert/strict';
import { isResponsible, nextMeeting, cleanGames, parseGames, responsibleKey } from '../src/lib/meeting-program.js';
import { programBlock, programFields } from '../src/pages/program-page.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('le responsable est reconnu par totem, sinon par nom affiché', () => {
  const event = { responsible_names: ['Aquila', 'Marie Dupont'] };
  assert.equal(responsibleKey({ totem: 'Aquila', name: 'Gauthier' }), 'Aquila');
  assert.ok(isResponsible(event, { totem: 'Aquila', name: 'Gauthier' }));
  assert.ok(isResponsible(event, { totem: '', name: 'Marie Dupont' }));
  assert.ok(!isResponsible(event, { totem: 'Douc', name: 'Bastien' }));
  assert.ok(!isResponsible(event, null));
  assert.ok(!isResponsible({ responsible_names: [''] }, { totem: '', name: '' }));
});

test('la prochaine réunion est la première à venir, aujourd’hui compris', () => {
  const events = [{ id: 'a', starts_at: '2026-12-01' }, { id: 'c', starts_at: '2026-12-20', starts_time: '14:00' }, { id: 'b', starts_at: '2026-12-10', starts_time: '18:00' }, { id: 'b0', starts_at: '2026-12-10', starts_time: '09:00' }];
  assert.equal(nextMeeting(events, '2026-12-10').id, 'b0');
  assert.equal(nextMeeting(events, '2026-12-11').id, 'c');
  assert.equal(nextMeeting(events, '2027-01-01'), null);
  assert.equal(nextMeeting([{ id: 'x', starts_at: '2026-12-01', ends_at: '2026-12-12' }], '2026-12-10').id, 'x');
});

test('les jeux sont nettoyés : nom obligatoire, liens http(s) seulement, sans doublon', () => {
  const games = cleanGames([
    { name: '  Béret ', url: 'https://drive.google.com/a' },
    { name: 'Béret', url: 'https://drive.google.com/a' },
    { name: 'Piège', url: 'javascript:alert(1)' },
    { name: '', url: 'https://x.test' },
    'n’importe quoi',
  ]);
  assert.deepEqual(games, [{ name: 'Béret', url: 'https://drive.google.com/a' }, { name: 'Piège', url: '' }]);
  assert.deepEqual(parseGames('pas du json'), []);
  assert.equal(cleanGames(Array.from({ length: 50 }, (_, i) => ({ name: `Jeu ${i}` }))).length, 30);
});

test('le bloc programme : bouton + pour les responsables, rien pour les autres, contenu échappé', () => {
  const event = { id: 'e1' };
  const dateTime = () => '10 déc.';
  assert.ok(programBlock({ event, program: null, canEdit: true, esc, dateTime }).includes('data-program-event="e1"'));
  assert.equal(programBlock({ event, program: null, canEdit: false, esc, dateTime }), '');
  const program = { body: '<script>x</script>', games: [{ name: 'Jeu <b>', url: 'javascript:alert(1)' }, { name: 'Lien', url: 'https://ok.test' }], updated_at: '2026-12-10T10:00:00Z' };
  const html = programBlock({ event, program, canEdit: false, esc, dateTime });
  assert.ok(!html.includes('<script>') && !html.includes('<b>') && !html.includes('javascript:'));
  assert.ok(html.includes('href="https://ok.test"'));
  assert.ok(!html.includes('data-program-event'));
});

test('le formulaire de programme garde les jeux existants et propose la notification', () => {
  const html = programFields({ program: { body: 'Texte', games: [{ name: 'Béret', url: '' }] }, esc, driveReady: true });
  assert.ok(html.includes('name="notify" checked'));
  assert.ok(html.includes('data-games-drive'));
  assert.ok(html.includes('Béret'));
  assert.ok(!programFields({ program: null, esc, driveReady: false }).includes('data-games-drive'));
});
