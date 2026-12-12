import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, normalizeState, total, rankTeams, movePrice, trade, recordResult, shock, randomPct, renameTeam, formatters as fmt } from '../src/lib/bourse.js';

const NOW = 1_700_000_000_000;

test('départ : liquidités égales, cours d’ouverture', () => {
  const s = freshState(1000, ['A', 'B']);
  assert.equal(s.teams.length, 2);
  assert.equal(total(s, s.teams[0]), 1000);
  assert.equal(s.stocks.ALZ.price, 100);
});

test('achat : le cours monte de 1 % par 100 € (max 10 %), la valeur totale est conservée au prix d’achat', () => {
  const s = freshState(1000, ['A']);
  assert.deepEqual(trade(s, 0, 'ALZ', 'buy', 200, fmt, NOW), { ok: true });
  assert.equal(s.teams[0].cash, 800);
  assert.ok(Math.abs(s.teams[0].shares.ALZ - 2) < 1e-9);
  assert.ok(Math.abs(s.stocks.ALZ.price - 102) < 1e-9);
  trade(s, 0, 'BAL', 'buy', 800, fmt, NOW); // 8 % → 80 × 1,08
  assert.ok(Math.abs(s.stocks.BAL.price - 86.4) < 1e-9);
  assert.equal(s.teams[0].cash, 0);
  assert.match(trade(s, 0, 'LVT', 'buy', 50, fmt, NOW).error, /plus de liquidités/);
});

test('impact plafonné à 10 %', () => {
  const s = freshState(5000, ['A']);
  trade(s, 0, 'ALZ', 'buy', 3000, fmt, NOW);
  assert.ok(Math.abs(s.stocks.ALZ.price - 110) < 1e-9);
});

test('vente : le cours baisse, on ne vend pas plus que détenu', () => {
  const s = freshState(1000, ['A']);
  trade(s, 0, 'ALZ', 'buy', 500, fmt, NOW);
  assert.match(trade(s, 0, 'BAL', 'sell', 50, fmt, NOW).error, /ne détient pas/);
  const before = s.stocks.ALZ.price;
  assert.deepEqual(trade(s, 0, 'ALZ', 'sellAll', 0, fmt, NOW), { ok: true });
  assert.equal(s.teams[0].shares.ALZ, 0);
  assert.ok(s.stocks.ALZ.price < before);
  assert.ok(s.teams[0].cash > 500);
});

test('épreuve : liquidités seulement, jamais négatives', () => {
  const s = freshState(100, ['A']);
  recordResult(s, 0, true, 50, fmt, NOW);
  assert.equal(s.teams[0].cash, 150);
  recordResult(s, 0, false, 500, fmt, NOW);
  assert.equal(s.teams[0].cash, 0);
  assert.match(recordResult(s, 0, false, 10, fmt, NOW).error, /plus de liquidités/);
  assert.match(recordResult(s, 0, true, 0, fmt, NOW).error, /somme/);
  assert.equal(s.stocks.ALZ.price, 100);
});

test('cours : jamais sous 1 €, historique plafonné, choc et aléatoire déterministes', () => {
  const s = freshState(100, ['A']);
  movePrice(s, 'PIO', -99.9); assert.equal(s.stocks.PIO.price, 1);
  for (let i = 0; i < 60; i++) movePrice(s, 'ALZ', 1);
  assert.equal(s.stocks.ALZ.history.length, 40);
  assert.equal(randomPct(() => 0), -10);
  assert.equal(randomPct(() => 0.999), 10);
  shock(s, () => 0.5, NOW); // 0 → remplacé par +2 %
  assert.match(s.log[0].text, /ALZ \+2 %/);
});

test('classement, renommage, état sauvegardé réparé', () => {
  const s = freshState(1000, ['A', 'B']);
  recordResult(s, 1, true, 100, fmt, NOW);
  assert.equal(rankTeams(s)[0].team.name, 'B');
  assert.equal(renameTeam(s, 0, '  Lions  ', NOW), true);
  assert.equal(renameTeam(s, 0, 'Lions', NOW), false);
  const repaired = normalizeState({ start: '500', teams: [{ name: 'X', cash: '10' }], stocks: { ALZ: { price: 'x' } }, selected: 'NOPE', log: ['ancien'] });
  assert.equal(repaired.teams[0].cash, 10);
  assert.equal(repaired.stocks.ALZ.price, 100);
  assert.equal(repaired.selected, 'ALZ');
  assert.deepEqual(repaired.log, [{ t: null, text: 'ancien' }]);
  assert.equal(normalizeState({ teams: [] }), null);
});
