import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeTheme, contrast, isHex } from '../src/lib/theme.js';

test('thème valide accepté et normalisé', () => {
  assert.deepEqual(sanitizeTheme({ primary: '#173F82', accent: '#F28C28' }), { primary: '#173f82', accent: '#f28c28' });
  assert.deepEqual(sanitizeTheme('{"primary":"#173d35","accent":"#d8e86c"}'), { primary: '#173d35', accent: '#d8e86c' });
});
test('thème invalide refusé', () => {
  assert.equal(sanitizeTheme(null), null);
  assert.equal(sanitizeTheme('pas du json'), null);
  assert.equal(sanitizeTheme({ primary: 'blue', accent: '#f28c28' }), null);
  assert.equal(sanitizeTheme({ primary: '#173f82', accent: 'url(x)' }), null);
});
test('couleur principale trop claire refusée (texte blanc illisible)', () => {
  assert.equal(sanitizeTheme({ primary: '#ffee88', accent: '#f28c28' }), null);
  assert.ok(contrast('#173f82', '#ffffff') > 4.5);
  assert.equal(isHex('#12345'), false);
});
