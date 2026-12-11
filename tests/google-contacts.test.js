import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGoogleContacts, contactRelationship, contactDisplayName, matchScouts, buildContactPreview, toParentContactRows } from '../src/lib/google-contacts.js';

// Données entièrement fictives.
const csv = [
  'First Name,Middle Name,Last Name,Labels,E-mail 1 - Label,E-mail 1 - Value,E-mail 2 - Value',
  'DUPONT (maman),,,parents 2026-2027 ::: * myContacts,* ,Maman@Exemple.be﻿,',
  'DUPONT (papa),,,parents 2026-2027 ::: * myContacts,* ,papa@exemple.be,',
  'MARTIN Léa (maman),,,parents 2026-2027,* ,martin@exemple.be,autre@exemple.be',
  'Totémix,,,parents 2026-2027,* ,tot@exemple.be,',
  'VIEUX (papa),,,parents 2023-2024,* ,vieux@exemple.be,',
  'SANSMAIL (papa),,,parents 2026-2027,,,',
  'Inconnu,,,parents 2026-2027,* ,inconnu@exemple.be,',
  'DUPONT (maman),,,parents 2026-2027,* ,maman@exemple.be,'
].join('\n');
const scouts = [
  { id: 's1', first_name: 'Anna', last_name: 'Dupont', totem: null },
  { id: 's2', first_name: 'Paul', last_name: 'Dupont', totem: 'Loutre' },
  { id: 's3', first_name: 'Léa', last_name: 'Durand', totem: 'Totémix' },
  { id: 's4', first_name: 'Martin', last_name: 'Léa', totem: null },
  { id: 's5', first_name: 'Jo', last_name: 'Martin', totem: null }
];

test('type de parent depuis le nom du contact', () => {
  assert.equal(contactRelationship('BAUMER (maman)'), 'maman');
  assert.equal(contactRelationship('CHARLES (papa 2)'), 'papa');
  assert.equal(contactRelationship('MARTIN (enfant)'), 'np');
  assert.equal(contactRelationship('FIFIS Ruben'), 'np');
  assert.equal(contactDisplayName('DAHIN (maman)'), 'DAHIN');
});

test('aperçu : saison, adresses invalides, doublons, frères et sœurs', () => {
  const contacts = parseGoogleContacts(csv);
  const { items, skipped } = buildContactPreview(contacts, scouts, { label: 'parents 2026-2027' });
  assert.deepEqual(skipped, { otherSeason: 1, noEmail: 1, duplicate: 1, staff: 0 });
  const byEmail = Object.fromEntries(items.map(i => [i.email, i]));
  assert.equal(byEmail['maman@exemple.be'].relationship, 'maman');
  assert.deepEqual(byEmail['maman@exemple.be'].scoutIds, ['s1', 's2']);
  assert.deepEqual(byEmail['papa@exemple.be'].scoutIds, ['s1', 's2']);
  assert.deepEqual(byEmail['tot@exemple.be'].scoutIds, ['s3']);
  assert.equal(byEmail['tot@exemple.be'].reason, 'totem');
  // « MARTIN Léa » : le nom de famille est en majuscules, « Léa » est un prénom et ne doit pas rattacher le scout nommé Léa.
  assert.deepEqual(byEmail['martin@exemple.be'].scoutIds, ['s5']);
  assert.ok(byEmail['autre@exemple.be']);
  assert.deepEqual(byEmail['inconnu@exemple.be'].scoutIds, []);
});

test('lignes à écrire : un contact × chaque scout', () => {
  const { items } = buildContactPreview(parseGoogleContacts(csv), scouts, { label: 'parents 2026-2027' });
  const rows = toParentContactRows(items.filter(i => i.email === 'papa@exemple.be'), '2026-2027', 'u1');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { scout_id: 's1', season: '2026-2027', parent_name: 'DUPONT', email: 'papa@exemple.be', relationship: 'papa', created_by: 'u1' });
});

test('fichier qui n’est pas un export Google', () => {
  assert.throws(() => parseGoogleContacts('Nom,Totem\nA,B'), /Google Contacts/);
});
