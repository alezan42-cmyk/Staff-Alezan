import test from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/lib/escape-html.js';
import { slugify } from '../src/lib/slug.js';
import { parseCsv } from '../src/lib/csv.js';
import { buildWebDeveloperSql } from '../src/lib/web-developer-sql.js';
import { viewToHash, hashToView } from '../src/router.js';

test('esc neutralise le HTML (XSS)', () => {
  assert.equal(esc('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.equal(esc(null), '');
});

test('slugify produit un identifiant stable', () => {
  assert.equal(slugify('Pharmacie - infirmerie'), 'pharmacie-infirmerie');
  assert.equal(slugify('Présence'), 'presence');
  assert.equal(slugify("Centrale - Matos"), 'centrale-matos');
});

test('parseCsv gère les guillemets et le séparateur point-virgule', () => {
  const rows = parseCsv('Nom;Patrouille\n"Dupont; Jean";Lynx\n');
  assert.equal(rows.length, 1);
  assert.ok(Object.values(rows[0]).includes('Dupont; Jean'));
});

test("le SQL Web developer échappe les apostrophes", () => {
  assert.match(buildWebDeveloperSql("o'neil@x.be"), /o''neil@x\.be/);
});

test('routeur : aller-retour vue <-> URL', () => {
  const roles = [{ id: 'r1', slug: 'intendance' }];
  assert.equal(viewToHash('role:r1', roles), '#/roles/intendance');
  assert.equal(hashToView('#/roles/intendance', roles), 'role:r1');
  assert.equal(hashToView('#/vie-privee'), 'Vie privée');
  assert.equal(hashToView('#/roles/inconnu', roles), 'Accueil');
  assert.equal(hashToView('#access_token=a&type=recovery'), null);
});
