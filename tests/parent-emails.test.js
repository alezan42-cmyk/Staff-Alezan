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
