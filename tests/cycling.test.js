import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRanking, periodRange } from '../src/lib/cycling.js';

const patrols = [{ id: 'p1', name: 'Loups', category: 'homme' }, { id: 'ps', name: 'Staff troupe', category: 'staff' }];
const profiles = [
  { id: 'u1', totem: 'Loutre', patrol_id: 'p1' }, { id: 'u2', full_name: 'Anna B.', patrol_id: 'p1' },
  { id: 'u3', totem: 'Aigle', patrol_id: 'ps' }, { id: 'u4', totem: 'Sans', patrol_id: null, is_admin: true }
];
const activities = [
  { user_id: 'u1', km: '10', ride_date: '2026-12-08' }, { user_id: 'u2', km: 5.5, ride_date: '2026-12-09' },
  { user_id: 'u3', km: 20, ride_date: '2026-12-09' }, { user_id: 'u4', km: 4, ride_date: '2026-12-10' },
  { user_id: 'u1', km: 7, ride_date: '2026-11-02' }
];

test('semaine du lundi au dimanche', () => {
  assert.deepEqual(periodRange('semaine', new Date(2026, 11, 12)), { from: '2026-12-07', to: '2026-12-13' });
  assert.deepEqual(periodRange('tout'), { from: null, to: null });
});
test('classement de la semaine : total, patrouilles, scouts sans le staff', () => {
  const r = computeRanking({ profiles, activities, patrols }, 'semaine', new Date(2026, 11, 12));
  assert.equal(r.total, 39.5);
  assert.deepEqual(r.patrols.map(p => [p.name, p.km]), [['Staff troupe', 24], ['Loups', 15.5]]);
  assert.deepEqual(r.scouts.map(s => [s.name, s.km]), [['Loutre', 10], ['Anna B.', 5.5]]);
});
test('depuis le début inclut tout', () => {
  assert.equal(computeRanking({ profiles, activities, patrols }, 'tout').total, 46.5);
});
