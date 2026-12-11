import test from 'node:test';
import assert from 'node:assert/strict';
import { createVaultKey, unlockVault, encryptJson, decryptJson, generatePassword, passphraseProblem } from '../src/lib/vault.js';

test('chiffrement aller-retour et mauvaise phrase refusée', async () => {
  const { key, meta } = await createVaultKey('une phrase secrète solide', 100000);
  const payload = await encryptJson(key, { login: 'a@b.be', password: 'x"y' });
  assert.ok(!payload.includes('a@b.be'));
  assert.deepEqual(await decryptJson(key, payload), { login: 'a@b.be', password: 'x"y' });
  assert.ok(await unlockVault('une phrase secrète solide', meta));
  assert.equal(await unlockVault('une autre phrase secrète', meta), null);
  const again = await createVaultKey('une phrase secrète solide', 100000);
  assert.notEqual(again.meta.salt, meta.salt);
  assert.notEqual(await encryptJson(key, { a: 1 }), await encryptJson(key, { a: 1 }));
});

test('une donnée altérée ne se déchiffre pas', async () => {
  const { key } = await createVaultKey('une phrase secrète solide', 100000);
  const payload = await encryptJson(key, { a: 1 });
  const bytes = Buffer.from(payload, 'base64'); bytes[bytes.length - 1] ^= 1;
  await assert.rejects(decryptJson(key, bytes.toString('base64')));
});

test('phrase secrète et générateur', () => {
  assert.ok(passphraseProblem('court'));
  assert.ok(passphraseProblem('aaaaaaaaaaaaaaaa'));
  assert.equal(passphraseProblem('trois mots bien choisis'), '');
  const p = generatePassword(24);
  assert.equal(p.length, 24);
  assert.notEqual(p, generatePassword(24));
});
