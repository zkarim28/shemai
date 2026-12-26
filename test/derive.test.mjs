import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.addEventListener = () => {}; delete globalThis.BroadcastChannel;
const { occursOn } = await import('../app/lib/derive.js');
test('repeating events land where people expect', () => {
  const rent = { date: '2026-01-31', repeat: { freq: 'monthly' } };
  for (const d of ['2026-01-31', '2026-02-28', '2026-04-30', '2028-02-29', '2026-03-31']) assert.ok(occursOn(rent, d), d);
  for (const d of ['2026-03-30', '2026-02-27', '2025-12-31']) assert.ok(!occursOn(rent, d), d);
  const leap = { date: '2024-02-29', repeat: { freq: 'yearly' } };
  assert.ok(occursOn(leap, '2026-02-28')); assert.ok(occursOn(leap, '2028-02-29')); assert.ok(!occursOn(leap, '2028-02-28'));
  const gym = { date: '2026-12-21', repeat: { freq: 'weekly', days: [1, 3], until: '2026-12-30' }, skip: ['2026-12-23'] };
  assert.deepEqual(['2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30', '2027-01-04'].map((d) => occursOn(gym, d)), [true, false, true, true, false]);
});
