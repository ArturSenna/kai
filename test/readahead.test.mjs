import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as acorn from 'acorn';
import { readahead, filetracks, KB, SIZE, FILM, opts, sleep, setup } from '../tools/fakehost.mjs';

test('the helper stays plain ES5: the TV runs an old Node.js', () => {
  for (const f of ['readahead.cjs', 'filetracks.cjs', 'remote-service.js'])
    acorn.parse(fs.readFileSync(new URL('../service/' + f, import.meta.url), 'utf8'), { ecmaVersion: 5 });
});

test('ranges as a player asks for them', () => {
  assert.deepEqual(readahead.parseRange('bytes=5-', 100), { from: 5, to: 99 });
  assert.deepEqual(readahead.parseRange('bytes=5-9', 100), { from: 5, to: 9 });
  assert.deepEqual(readahead.parseRange('bytes=5-900', 100), { from: 5, to: 99 });
  assert.deepEqual(readahead.parseRange('bytes=-10', 100), { from: 90, to: 99 });
  assert.equal(readahead.parseRange(undefined, 100), null);
  assert.equal(readahead.parseRange('bytes=100-', 100), false);
});

test('the whole film, byte for byte, in pieces that end; nothing for the disk cache', opts, async (t) => {
  const s = await setup(t, () => ({}));
  const r = await s.play(0, { range: null });
  assert.equal(r.status, 200);
  assert.ok(r.body.equals(FILM));
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(r.headers['content-length'], String(SIZE));
  assert.ok(s.log.length >= 11 && s.log.length <= 14, s.log.length + ' requests'); // pieces of 512 KB, not less
  assert.ok(s.log.every((c) => c.to - c.from < 512 * KB + 64 * KB));
  const part = await s.play(1000, { range: 'bytes=1000-200999' });
  assert.equal(part.status, 206);
  assert.equal(part.headers['content-range'], `bytes 1000-200999/${SIZE}`);
  assert.ok(part.body.equals(FILM.subarray(1000, 201000)));
  assert.equal((await s.play(0, { range: `bytes=${SIZE}-` })).status, 416);
  const head = await s.play(0, { range: null, method: 'HEAD' });
  assert.equal(head.headers['content-length'], String(SIZE));
});

test('memory: never past the window, whatever the host and the player do', opts, async (t) => {
  const s = await setup(t, () => ({}));
  let most = 0;
  const watch = setInterval(() => (most = Math.max(most, readahead.held().taken)), 5);
  const r = await s.play(0, { rate: 3000 * KB, pauseAt: 2000 * KB, pauseMs: 600 });
  clearInterval(watch);
  assert.ok(r.body.equals(FILM));
  const window = (1536 + 128) / 64 + 3;
  assert.ok(most <= window, `${most} blocks of 64 KB, ${window} allowed`);
  assert.ok(most > 12, 'it did read ahead');
});

test('a paused film holds no connection to the host', opts, async (t) => {
  const s = await setup(t, () => ({}));
  const seen = [];
  setTimeout(() => seen.push(s.connections()), 900);
  const r = await s.play(0, { pauseAt: 1000 * KB, pauseMs: 1200 });
  assert.deepEqual(seen, [0]);
  assert.ok(r.body.equals(FILM));
});

test('a player that hangs up and comes back goes on from what is held', opts, async (t) => {
  const kept = readahead.LIMITS.behind;
  readahead.LIMITS.behind = 4096 * KB; // what was sent but still sits in socket buffers
  t.after(() => (readahead.LIMITS.behind = kept));
  const s = await setup(t, () => ({}));
  await s.play(0, { most: 1000 * KB });
  await sleep(60);
  const before = s.log.length;
  const r = await s.play(900 * KB, { most: 400 * KB });
  assert.ok(r.body.equals(FILM.subarray(900 * KB, 900 * KB + r.body.length)));
  assert.ok(s.log.slice(before).every((c) => c.from > 1000 * KB), 'nothing asked for again');
  // Somewhere else: a new place, and back at the start again.
  for (const at of [5000 * KB, 17, 3333333]) {
    const x = await s.play(at, { most: 300 * KB });
    assert.ok(x.body.equals(FILM.subarray(at, at + x.body.length)), 'from ' + at);
  }
});

test('two readers of the same film at once', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 8000 * KB }));
  const [a, b] = await Promise.all([s.play(0, { rate: 4000 * KB }), sleep(150).then(() => s.play(100 * KB, { rate: 4000 * KB }))]);
  assert.ok(a.body.equals(FILM));
  assert.ok(b.body.equals(FILM.subarray(100 * KB)));
});
