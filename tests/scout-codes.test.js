import test from 'node:test';
import assert from 'node:assert/strict';
import { aVaut, morse, nokia, vigenere, chinois, ssccoouutt, samourai, samouraiBars, everyNthWord, firstLetters, parseReference, CODES } from '../src/lib/scout-codes.js';

test('A vaut K et autres décalages', () => {
  assert.equal(aVaut('Rendez-vous à minuit', 'K'), 'BOXNOJ-FYEC K WSXESD');
  assert.equal(aVaut(aVaut('RENDEZ-VOUS A MINUIT', 'K'), 'K', true), 'RENDEZ-VOUS A MINUIT');
  assert.equal(aVaut('ABC', 'A'), 'ABC');
  assert.throws(() => aVaut('A', 'KL'));
});

test('morse, nokia, chinois : aller-retour', () => {
  assert.equal(morse('Le coffre'), '.-.. . / -.-. --- ..-. ..-. .-. .');
  assert.equal(morse(morse('Le coffre'), true), 'LE COFFRE');
  assert.equal(nokia('Le coffre'), '555 33 / 222 666 333 333 777 33');
  assert.equal(nokia(nokia('Le coffre'), true), 'LE COFFRE');
  assert.equal(chinois('K'), '●|');
  assert.equal(chinois(chinois('Le coffre'), true), 'LE COFFRE');
});

test('Vigenère : exemple du script', () => {
  assert.equal(vigenere('SCOUT', 'BONJOUR'), 'TQBDHMT');
  assert.equal(vigenere('SCOUT', 'TQBDHMT', true), 'BONJOUR');
  assert.throws(() => vigenere('123', 'A'));
});

test('ssccoouutt : tableau du carnet et aller-retour', () => {
  assert.equal(ssccoouutt('SCOUT', 'A'), 'SS');
  assert.equal(ssccoouutt('SCOUT', 'H'), 'CO');
  assert.equal(ssccoouutt('SCOUT', 'Y'), 'TT');
  assert.equal(ssccoouutt('SCOUT', ssccoouutt('SCOUT', 'Le coffre'), true), 'LE COFFRE');
  assert.throws(() => ssccoouutt('SCOUT', 'Zèbre'), /Z/);
  assert.throws(() => ssccoouutt('AAAAA', 'A'));
});

test('samouraï : exemples du carnet', () => {
  assert.deepEqual(samouraiBars('Q'), [4, 2]); // O (4e voyelle) + 2 barres horizontales
  assert.deepEqual(samouraiBars('Z'), [6, 1]);
  assert.equal(samourai('ALEZAN', { visual: true }), '| / |||––– / || / ||||||– / | / |||–––––');
  assert.equal(samourai(samourai('Le coffre Zéro'), { decode: true }), 'LE COFFRE ZERO');
});

test('code par référence', () => {
  assert.equal(everyNthWord('un deux trois quatre cinq six', 3), 'un quatre');
  assert.equal(everyNthWord('un deux trois quatre cinq six', 3, 2), 'deux cinq');
  assert.equal(firstLetters('Rendez-vous « à » minuit'), 'Ràm');
  assert.deepEqual(parseReference('50-6-10'), { page: 50, line: 6, letter: 10 });
  assert.throws(() => parseReference('abc'));
});

test('tous les codes de la liste codent puis décodent', () => {
  for (const code of CODES) {
    const key = code.defaultKey, coded = code.run('Le coffre est sous la monnaie', key, false);
    assert.equal(code.run(coded, key, true), 'LE COFFRE EST SOUS LA MONNAIE', code.id);
  }
});
