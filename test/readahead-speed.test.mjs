import test from 'node:test';
import assert from 'node:assert/strict';
import { KB, FILM, opts, setup } from '../tools/fakehost.mjs';

test('slow connections are given up, and the player never notices', opts, async (t) => {
  const s = await setup(t, (c) => (c.n % 2 ? { rate: 40 * KB } : { rate: 3000 * KB }));
  const r = await s.play(0, { rate: 700 * KB, most: 3800 * KB });
  assert.ok(r.body.equals(FILM.subarray(0, r.body.length)));
  assert.ok(r.longest < 350, 'longest wait ' + r.longest + ' ms');
  const st = s.status();
  assert.ok(st.swaps >= 2, st.swaps + ' swaps');
  assert.equal(st.dry, 0);
  assert.ok(s.log.length < 60, s.log.length + ' requests');
});

test('connections that each bring too little are added up', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 300 * KB }));
  const r = await s.play(0, { rate: 520 * KB, most: 2200 * KB });
  assert.ok(r.body.equals(FILM.subarray(0, r.body.length)));
  assert.ok(r.longest < 700, 'longest wait ' + r.longest + ' ms');
  assert.ok(s.log.some((c) => s.log.some((d) => d !== c && d.at > c.at && d.at < (c.closed || Infinity))), 'several at once');
});
