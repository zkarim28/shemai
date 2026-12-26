import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.addEventListener = () => {}; 
globalThis.BroadcastChannel = undefined; delete globalThis.BroadcastChannel;
const { merge } = await import('../app/lib/store.js');
const { toggleLine, blocks, plain } = await import('../app/lib/markdown.js');

test('two tabs editing one day keep both changes', () => {
  assert.deepEqual(merge({ water: 1 }, { water: 1, mood: 4 }, { water: 3 }), { water: 3, mood: 4 });
  assert.deepEqual(merge({ water: 1, mood: 2 }, { water: 1 }, { water: 2, mood: 2 }), { water: 2 });
});
test('lists merge by record, newest edit wins', () => {
  const base = [{ id: 'a', t: 1, updatedAt: '1' }];
  const out = merge(base, [{ id: 'a', t: 2, updatedAt: '3' }, { id: 'b', updatedAt: '2' }], [{ id: 'a', t: 9, updatedAt: '2' }, { id: 'c', updatedAt: '2' }]);
  assert.deepEqual(out.map((r) => r.id).sort(), ['a', 'b', 'c']); assert.equal(out.find((r) => r.id === 'a').t, 2);
});
test('ticking a checklist line changes only that line', () => {
  const t = 'hi\n- [ ] one\n- [x] two [ ]';
  assert.equal(toggleLine(t, 1), 'hi\n- [x] one\n- [x] two [ ]'); assert.equal(toggleLine(t, 2), 'hi\n- [ ] one\n- [ ] two [ ]');
  assert.equal(blocks(t)[1].line, 1); assert.equal(plain('## Hi **you**'), 'Hi you');
});
