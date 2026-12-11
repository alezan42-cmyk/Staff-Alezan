import test from 'node:test';
import assert from 'node:assert/strict';
import { collectParentEmails, parentsForScout, diffParentEmails, parseEmailList } from '../src/lib/parent-emails.js';

const S = '2026-2027';

test('liste d’adresses saisie à la main', () => {
  assert.deepEqual(parseEmailList('A@x.be; b@x.be,  A@x.be pas-un-mail'), ['a@x.be', 'b@x.be']);
  assert.deepEqual(parseEmailList(null), []);
});

test('adresses d’un scout classées, plusieurs par parent, sans doublon', () => {
  const contacts = [
    { scout_id: 's1', season: S, email: 'm1@x.be', relationship: 'maman' },
    { scout_id: 's1', season: S, email: 'm2@x.be', relationship: 'maman' },
    { scout_id: 's1', season: S, email: 'p@x.be', relationship: 'papa' },
    { scout_id: 's1', season: S, email: 'P@x.be', relationship: 'np' },
    { scout_id: 's1', season: S, email: 'z@x.be', relationship: null },
    { scout_id: 's2', season: S, email: 'autre@x.be', relationship: 'papa' },
    { scout_id: 's1', season: '2025-2026', email: 'vieux@x.be', relationship: 'papa' }
  ];
  assert.deepEqual(parentsForScout({ id: 's1', season: S }, contacts), { maman: ['m1@x.be', 'm2@x.be'], papa: ['p@x.be'], np: ['z@x.be'] });
});

test('anciennes colonnes : repli « np » seulement pour les archives, doublon avec un contact classé supprimé', () => {
  const contacts = [{ scout_id: 's1', season: S, email: 'a@x.be', relationship: 'maman' }];
  const live = { id: 's1', season: S, parent_email_1: 'a@x.be', parent_email_2: 'b@x.be' };
  assert.deepEqual(parentsForScout(live, contacts), { maman: ['a@x.be'], papa: [], np: [] });
  assert.deepEqual(parentsForScout({ ...live, snapshot: true }, contacts), { maman: ['a@x.be'], papa: [], np: ['b@x.be'] });
  assert.deepEqual(parentsForScout({ ...live, season: '2024-2025' }, contacts, { loadedSeasons: [S] }), { maman: [], papa: [], np: ['a@x.be', 'b@x.be'] });
});

test('différences à écrire après modification du tableau', () => {
  const existing = [{ id: 1, email: 'm@x.be', relationship: 'maman' }, { id: 2, email: 'old@x.be', relationship: 'np' }, { id: 3, email: 'p@x.be', relationship: 'np' }];
  const { inserts, updates, deletes } = diffParentEmails(existing, { maman: ['M@x.be', 'm2@x.be'], papa: ['p@x.be'], np: ['nouveau@x.be', 'm2@x.be'] });
  assert.deepEqual(deletes, [2]);
  assert.deepEqual(updates, [{ id: 3, relationship: 'papa' }]);
  assert.deepEqual(inserts, [{ email: 'm2@x.be', relationship: 'maman' }, { email: 'nouveau@x.be', relationship: 'np' }]);
});

test('adresses à copier, filtrées par type', () => {
  const scouts = [{ id: 's1', season: S }, { id: 's2', season: S }];
  const contacts = [
    { scout_id: 's1', season: S, email: 'm@x.be', relationship: 'maman' },
    { scout_id: 's2', season: S, email: 'm@x.be', relationship: 'maman' },
    { scout_id: 's2', season: S, email: 'p@x.be', relationship: 'papa' },
    { scout_id: 's2', season: S, email: 'z@x.be', relationship: 'np' }
  ];
  assert.deepEqual(collectParentEmails(scouts, contacts), ['m@x.be', 'p@x.be', 'z@x.be']);
  assert.deepEqual(collectParentEmails(scouts, contacts, { kind: 'papa' }), ['p@x.be']);
  assert.deepEqual(collectParentEmails(scouts, contacts, { kind: 'np' }), ['z@x.be']);
});
