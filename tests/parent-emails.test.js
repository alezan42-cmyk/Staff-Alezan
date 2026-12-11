import test from 'node:test';
import assert from 'node:assert/strict';
import { collectParentEmails } from '../src/lib/parent-emails.js';

test('adresses des parents dédupliquées et validées', () => {
  const list = collectParentEmails([
    { parent_email_1: 'a@x.be', parent_email_2: 'B@x.be' },
    { parent_email_1: 'A@x.be', parent_email_2: 'c@x.be; d@x.be' },
    { parent_email_1: 'pas un mail', parent_email_2: null },
    {}
  ]);
  assert.deepEqual(list, ['a@x.be', 'B@x.be', 'c@x.be', 'd@x.be']);
  assert.deepEqual(collectParentEmails(null), []);
});

test('adresses classées : contacts + fiches, filtre par type', () => {
  const scouts = [{ parent_email_1: 'a@x.be' }, { parent_email_1: 'm@x.be', parent_email_2: 'z@x.be' }];
  const contacts = [{ email: 'm@x.be', relationship: 'maman' }, { email: 'p@x.be', relationship: 'papa' }, { email: 'A@x.be', relationship: 'papa' }];
  assert.deepEqual(collectParentEmails(scouts, contacts).sort(), ['A@x.be', 'm@x.be', 'p@x.be', 'z@x.be']);
  assert.deepEqual(collectParentEmails(scouts, contacts, { kind: 'maman' }), ['m@x.be']);
  assert.deepEqual(collectParentEmails(scouts, contacts, { kind: 'papa' }).sort(), ['A@x.be', 'p@x.be']);
  assert.deepEqual(collectParentEmails(scouts, contacts, { kind: 'np' }), ['z@x.be']);
});
