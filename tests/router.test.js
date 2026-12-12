import test from 'node:test';
import assert from 'node:assert/strict';
import { viewToHash, hashToView } from '../src/router.js';

test('routes de la section Outils', () => {
  assert.equal(viewToHash('Outils'), '#/outils');
  assert.equal(viewToHash('tool:coureur-des-bois'), '#/outils/coureur-des-bois');
  assert.equal(hashToView('#/outils'), 'Outils');
  assert.equal(hashToView('#/outils/coureur-des-bois'), 'tool:coureur-des-bois');
});
