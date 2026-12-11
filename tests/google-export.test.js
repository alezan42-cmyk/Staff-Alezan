import test from 'node:test';
import assert from 'node:assert/strict';
import { childrenLabel, buildParentExport, serializeGoogleContacts } from '../src/lib/google-export.js';
import { parseGoogleContacts, buildContactPreview } from '../src/lib/google-contacts.js';

// Données entièrement fictives.
const S = '2026-2027';
const persons = [
  { id: 's1', season: S, first_name: 'Anna', last_name: 'Dupont', totem: 'Loutre' },
  { id: 's2', season: S, first_name: 'Paul', last_name: 'Dupont', totem: null },
  { id: 's3', season: S, first_name: 'Léa', last_name: 'Martin', totem: 'Hibou' },
  { id: 'c1', season: S, first_name: 'Bob', last_name: 'Chef', totem: 'Douc', email: 'Bob@Exemple.be', isStaff: true }
];
const contacts = [
  { scout_id: 's1', season: S, email: 'm@x.be', relationship: 'maman' },
  { scout_id: 's2', season: S, email: 'm@x.be', relationship: 'maman' },
  { scout_id: 's1', season: S, email: 'm2@x.be', relationship: 'maman' },
  { scout_id: 's2', season: S, email: 'm2@x.be', relationship: 'maman' },
  { scout_id: 's1', season: S, email: 'p@x.be', relationship: 'papa' },
  { scout_id: 's3', season: S, email: 'np@x.be', relationship: 'np' },
  { staff_contact_id: 'c1', season: S, email: 'mamanbob@x.be', relationship: 'maman' }
];

test('nom des enfants', () => {
  assert.equal(childrenLabel([persons[1], persons[0]]), 'DUPONT Anna (Loutre) et Paul');
  assert.equal(childrenLabel([persons[2]]), 'MARTIN Léa (Hibou)');
  assert.equal(childrenLabel([persons[2], persons[0]]), 'DUPONT Anna (Loutre) et MARTIN Léa (Hibou)');
});

test('contacts exportés : fratrie, plusieurs adresses, chefs', () => {
  const rows = buildParentExport(persons, contacts, { includeOwnEmails: true });
  assert.deepEqual(rows, [
    { name: 'CHEF Bob (Douc) - Chef', emails: ['bob@exemple.be'] },
    { name: 'CHEF Bob (Douc) - Maman', emails: ['mamanbob@x.be'] },
    { name: 'DUPONT Anna (Loutre) - Papa', emails: ['p@x.be'] },
    { name: 'DUPONT Anna (Loutre) et Paul - Maman', emails: ['m2@x.be', 'm@x.be'] },
    { name: 'MARTIN Léa (Hibou) - NP', emails: ['np@x.be'] }
  ]);
  assert.equal(buildParentExport(persons, contacts).some(row => row.name.endsWith('- Chef')), false);
});

test('CSV au format Google Contacts, relu par l’import', () => {
  const rows = buildParentExport(persons, contacts, { includeOwnEmails: true });
  const csv = serializeGoogleContacts(rows, 'Parents 2027-2028');
  const lines = csv.trim().split('\r\n');
  assert.ok(lines[0].startsWith('First Name,Middle Name,Last Name,'));
  assert.ok(lines[0].endsWith('Labels,E-mail 1 - Label,E-mail 1 - Value,E-mail 2 - Label,E-mail 2 - Value'));
  assert.ok(lines.some(line => line.startsWith('DUPONT Anna (Loutre) et Paul - Maman,') && line.includes('Parents 2027-2028 ::: * myContacts,* ,m2@x.be,* ,m@x.be')));
  const preview = buildContactPreview(parseGoogleContacts(csv), persons.slice(0, 3), { label: 'Parents 2027-2028' });
  assert.equal(preview.skipped.staff, 1); // l'adresse du chef n'est pas réimportée comme parent
  const maman = preview.items.find(item => item.email === 'm@x.be');
  assert.equal(maman.relationship, 'maman');
  assert.deepEqual(maman.scoutIds, ['s1', 's2']);
});
