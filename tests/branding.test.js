import test from 'node:test';
import assert from 'node:assert/strict';
import { fitSize, parseBranding } from '../src/lib/branding.js';

test('fitSize réduit sans agrandir et garde les proportions', () => {
  assert.deepEqual(fitSize(4000, 2000, 1920), { width: 1920, height: 960 });
  assert.deepEqual(fitSize(100, 50, 256), { width: 100, height: 50 });
});
test('parseBranding accepte uniquement des noms de fichier simples', () => {
  assert.deepEqual(parseBranding('{"logo":"logo-1.png","hero":"hero-2.jpg"}'), { logo: 'logo-1.png', hero: 'hero-2.jpg' });
  assert.deepEqual(parseBranding('{"logo":"../etc/passwd","hero":"a/b.jpg"}'), { logo: null, hero: null });
  assert.deepEqual(parseBranding('nope'), { logo: null, hero: null });
});
