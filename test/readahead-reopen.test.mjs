// A video that is opened again: the TV's player asks for the header, then for the index at the end, then
// for a place well before the end of what it had read. What was read ahead has to be there still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readahead, KB, SIZE, FILM, opts, setup, sleep, reader } from '../tools/fakehost.mjs';

const filmAt = (url) => ({ url, final: '', size: SIZE, type: 'video/x-matroska', head: null, agent: 'TV' });

test('a reopened player finds what was read ahead, and only the stretch before it is fetched again', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 6000 * KB }));
  const film = filmAt(s.url);
  const first = reader(film, 0);
  await first.take(2600 * KB);
  await sleep(300); // as much as fits is read past that
  const held = first.body().length;
  const ahead = readahead.status(film).ahead;
  assert.ok(ahead > 800 * KB, 'read ahead: ' + ahead / KB + ' KB');
  first.hangUp();
  const before = s.log.length;
  for (const [at, n] of [[0, 300 * KB], [SIZE - 20 * KB, 20 * KB]]) {
    const look = reader(film, at); // the header, then the index
    await look.take(n);
    look.hangUp();
  }
  const from = held - 1700 * KB; // back to the picture: what the player itself had read is gone, 128 KB are kept here
  const again = reader(film, from);
  await again.take(1700 * KB + ahead);
  assert.ok(again.body().equals(FILM.subarray(from, from + again.body().length)));
  assert.equal(readahead.status(film).kept, 1);
  again.hangUp();
  const twice = s.log.slice(before).filter((c) => c.from >= held && c.from < held + ahead && c.from < SIZE - 1024 * KB);
  assert.deepEqual(twice.map((c) => c.from), [], 'of the reserve itself nothing is asked for again');
});

test('a reopened player on a TV short of memory: what is held stays within the window', opts, async (t) => {
  const usual = readahead.LIMITS.reserve;
  readahead.LIMITS.reserve = 1e15; // nothing to spare
  t.after(() => (readahead.LIMITS.reserve = usual));
  const s = await setup(t, () => ({ rate: 20000 * KB }));
  const film = filmAt(s.url);
  const first = reader(film, 0);
  await first.take(2600 * KB);
  await sleep(300);
  const held = first.body().length;
  first.hangUp();
  const again = reader(film, held - 1500 * KB);
  let most = 0;
  const watch = setInterval(() => (most = Math.max(most, readahead.held().taken)), 2);
  await again.take(200 * KB); // it takes little: all of the stretch before what was held comes in meanwhile
  await sleep(400);
  clearInterval(watch);
  assert.ok(most * 64 <= 1536 + 512 + 128 + 192, `${most * 64} KB held`);
  await again.take(3000 * KB);
  const from = held - 1500 * KB;
  assert.ok(again.body().equals(FILM.subarray(from, from + again.body().length)));
  again.hangUp();
});

test('a player that goes elsewhere: the old place is given up after a while', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 6000 * KB }));
  const film = filmAt(s.url);
  const first = reader(film, 4500 * KB);
  await first.take(300 * KB);
  first.hangUp();
  const next = reader(film, 1000 * KB); // further back than a reopened player goes
  await next.take(300 * KB);
  assert.equal(readahead.held().feeds, 2, 'it may come back');
  await sleep(readahead.LIMITS.lookMs + 60);
  assert.equal(readahead.held().feeds, 1);
  await next.take(2000 * KB);
  assert.ok(next.body().equals(FILM.subarray(1000 * KB, 1000 * KB + next.body().length)));
  assert.equal(readahead.status(film).kept, 0);
  next.hangUp();
});

test('a full player that hangs up and comes back much later finds the reserve, while the app is there', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 6000 * KB }));
  const film = filmAt(s.url);
  const first = reader(film, 0);
  await first.take(1000 * KB);
  await sleep(300);
  const { ahead } = readahead.status(film);
  assert.ok(ahead > 800 * KB);
  first.hangUp();
  for (let i = 0; i < 8; i++) {
    await sleep(100); // twice as long as a reserve is kept for a player that is gone
    assert.equal(readahead.status(film).content, true);
  }
  assert.equal(readahead.held().feeds, 1);
  const from = first.body().length;
  const asked = s.log.length;
  const again = reader(film, from);
  await again.take(700 * KB);
  assert.ok(again.body().equals(FILM.subarray(from, from + again.body().length)));
  assert.ok(s.log.slice(asked).every((c) => c.from >= from + ahead), 'nothing of it asked for again');
  assert.equal(readahead.status(film).content, false);
  again.hangUp();
  await sleep(readahead.LIMITS.idleMs + readahead.LIMITS.pollMs + 100);
  assert.equal(readahead.held().feeds, 0, 'the app is gone too: the TV gets its memory back');
});

test('the piece the player waits for is shared out when its connection drags', opts, async (t) => {
  // Every fifth connection is ten times slower than the film; the others are quick.
  const s = await setup(t, (c) => ({ rate: c.n % 5 === 4 ? 90 * KB : 4000 * KB }));
  s.status(SIZE / (900 * KB));
  const r = await s.play(0, { rate: 900 * KB });
  assert.ok(r.body.equals(FILM));
  const st = s.status();
  assert.ok(st.swaps + st.splits >= 1, 'relieved');
  assert.ok(r.longest < 500, 'longest wait ' + r.longest + ' ms');
});

test('the record of the last minute, second by second', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 700 * KB }));
  await s.play(0, { rate: 1000 * KB, most: 3000 * KB });
  const { trace, leastWindow, leastFree } = s.status();
  assert.ok(trace.length >= 2, trace.length + ' seconds');
  for (const e of trace) assert.equal(e.length, 8);
  assert.ok(trace.some((e) => e[1] > 0 && e[2] > 0), 'came in and given');
  assert.ok(leastFree > 0 && leastWindow >= 1);
});

test('a TV that runs out of memory gets the far end of it back', opts, async (t) => {
  const s = await setup(t, () => ({ rate: 8000 * KB }));
  const { low, minWindow } = readahead.LIMITS;
  t.after(() => Object.assign(readahead.LIMITS, { low, minWindow }));
  const playing = s.play(0, { rate: 700 * KB });
  await sleep(1200);
  const full = readahead.held().taken;
  Object.assign(readahead.LIMITS, { low: 1e15, minWindow: 512 * KB }); // whatever is free counts as too little
  await sleep(60);
  const now = readahead.held();
  assert.ok(now.taken < full && now.taken * 64 <= 512 + 512 + 128 + 64, `${full} blocks, then ${now.taken}`);
  assert.equal(now.pool, 0);
  Object.assign(readahead.LIMITS, { low, minWindow });
  const r = await playing;
  assert.ok(r.body.equals(FILM), 'and the film is whole');
});
