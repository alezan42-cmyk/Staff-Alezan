import test from 'node:test';
import assert from 'node:assert/strict';
import { planSuggestions } from '../src/lib/camp-plan-suggestions.js';
import { PLAN_SUGGESTION_RULES as rules } from '../src/config/staff.config.js';

const ev = (title, starts_at, extra = {}) => ({ title, starts_at, audience_ids: [], ...extra });
test('suggère camps, hikes et veillées à venir, sans doublon avec les plans existants', () => {
  const events = [
    ev('Camp de Noël', '2026-12-26', { ends_at: '2026-12-30', scout_kind: 'Camp' }),
    ev('Veillée De Noël', '2026-12-19'),
    ev('Sortie', '2027-02-06', { scout_kind: 'Hike' }),
    ev('Réunion staff', '2026-12-20', { scout_kind: 'Réunion' }),
    ev('Camp passé', '2026-06-01'),
    ev('Camp perso', '2026-12-22', { audience_ids: ['x'] }),
    ev('Hike déjà planifié', '2027-03-06', { scout_kind: 'Hike' }),
    ev('Campagne de dons', '2026-12-24')
  ];
  const plans = [{ start_date: '2027-03-06', end_date: '2027-03-06' }];
  const out = planSuggestions({ events, plans, todayISO: '2026-12-13', rules });
  assert.deepEqual(out.map(s => [s.title, s.kind, s.start, s.end]), [
    ['Veillée De Noël', 'camp', '2026-12-19', '2026-12-19'],
    ['Camp de Noël', 'camp', '2026-12-26', '2026-12-30'],
    ['Sortie', 'hike', '2027-02-06', '2027-02-06']
  ]);
});
test('la faute « Véillée de Noêl » est reconnue sans accents', () => {
  const out = planSuggestions({ events: [ev('X', '2026-12-19', { scout_kind: 'Véillée de Noêl' })], plans: [], todayISO: '2026-12-13', rules });
  assert.equal(out.length, 1);
});
