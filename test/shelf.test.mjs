import test from 'node:test';
import assert from 'node:assert/strict';

const saved = {};
let writes = 0;
globalThis.window = { localStorage: { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { writes++; saved[k] = v; }, removeItem: (k) => delete saved[k] } };
const { Shelf, today } = await import('../src/js/lib/shelf.js');

test('answers are kept for as many days as asked, the oldest go first, and one save covers many', async (t) => {
  saved['kai.shared.x'] = JSON.stringify({ old: [today() - 3, 'a'], bad: [today(), 0] });
  const s = Shelf('x', 3);
  assert.equal(s.get('old', 2), undefined);
  assert.equal(s.get('old', 3), 'a');
  assert.equal(s.get('bad', 0), 0); // "no" is an answer too
  assert.equal(s.get('none', 99), undefined);
  s.put('b', 1);
  s.put('bad', 1);
  s.put('c', 2);
  assert.equal(s.get('old', 99), undefined);
  assert.equal(s.get('bad', 0), 1);
  assert.equal(writes, 0);
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal(writes, 1);
  assert.deepEqual(Object.keys(JSON.parse(saved['kai.shared.x'])), ['b', 'bad', 'c']);
});
