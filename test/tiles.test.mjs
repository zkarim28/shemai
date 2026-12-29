import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, nearest, span } from '../app/lib/tiles.js';

const tiles = (...sizes) => sizes.map(span);
const at = (c) => ({ x: c.col * 100, y: c.row * 100 });
test('tiles fill gaps the way the dashboard grid does', () => {
  assert.deepEqual(pack(tiles('wide', 'tall', 'large', 'small', 'small'), 4), [{ col: 0, row: 0 }, { col: 2, row: 0 }, { col: 0, row: 1 }, { col: 3, row: 0 }, { col: 3, row: 1 }]);
  assert.deepEqual(pack(tiles('wide', 'large', 'small'), 1), [{ col: 0, row: 0 }, { col: 0, row: 1 }, { col: 0, row: 3 }]);
});
test('a carried tile goes to the nearest place and stays there', () => {
  const others = tiles('small', 'small', 'small', 'wide', 'tall'), me = span('small');
  assert.equal(nearest(others, me, 4, 0, 205, 4, at), 2);
  assert.equal(nearest(others, me, 4, 2, 205, 4, at), 2);
  assert.equal(nearest(others, me, 4, 2, 252, 0, at), 2); // halfway: no flicker between two places
  // Wherever it is held, asking again never changes the answer
  for (const size of ['small', 'wide', 'tall', 'large']) for (let x = -50; x < 400; x += 37) for (let y = -50; y < 500; y += 41) {
    const i = nearest(others, span(size), 4, 1, x, y, at);
    assert.equal(nearest(others, span(size), 4, i, x, y, at), i, `${size} at ${x},${y}`);
  }
});
