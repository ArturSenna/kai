import test from 'node:test';
import assert from 'node:assert/strict';
import { readahead, KB, SIZE, FILM, opts, setup } from '../tools/fakehost.mjs';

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

test('a host that caps every connection: more of them, and none given up for another just as slow', opts, async (t) => {
  // Four times what one connection brings: the usual three can't do it.
  const s = await setup(t, () => ({ rate: 250 * KB }));
  s.status(SIZE / (850 * KB)); // the film's length, as the app tells it
  const r = await s.play(0, { rate: 850 * KB });
  assert.ok(r.body.equals(FILM));
  const st = s.status();
  assert.ok(st.lanes > 3, st.lanes + ' connections at once');
  assert.ok(st.swaps <= 4, st.swaps + ' given up');
  assert.ok(r.longest < 900, 'longest wait ' + r.longest + ' ms');
});

test('the first pieces are small, then they grow', opts, async (t) => {
  const usual = readahead.LIMITS.firstPiece;
  readahead.LIMITS.firstPiece = 64 * KB;
  t.after(() => (readahead.LIMITS.firstPiece = usual));
  const s = await setup(t, () => ({ rate: 4000 * KB }));
  const r = await s.play(1000 * KB, { rate: 2500 * KB });
  assert.ok(r.body.equals(FILM.subarray(1000 * KB)));
  const sizes = s.log.map((c) => c.to - c.from + 1);
  assert.equal(sizes[0], 64 * KB);
  assert.ok(sizes[2] < 200 * KB, sizes.slice(0, 6).join());
  assert.ok(Math.max(...sizes) >= 500 * KB, 'they grew to ' + Math.max(...sizes));
  assert.ok(s.log.length < 30, s.log.length + ' requests');
});
