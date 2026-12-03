import test from 'node:test';
import assert from 'node:assert/strict';
import { GB, everyBytes, fileBytes, rate, renewNow, Tally, PAUSE_SHARE, STALL_SHARE } from '../src/js/lib/streamrenew.js';

test('the setting: 2 GB unless changed, 0 for never', () => {
  assert.equal(everyBytes(undefined), 2 * GB);
  assert.equal(everyBytes(3), 3 * GB);
  assert.equal(everyBytes(0), 0);
});

test("the file's size: from the add-on's hint, else from its text", () => {
  assert.equal(fileBytes({ behaviorHints: { videoSize: 6442450944 }, title: '💾 1 GB' }), 6442450944);
  assert.equal(fileBytes({ name: 'Torrentio\n1080p', title: 'Film.2010.1080p.mkv\n👤 12 💾 6.2 GB ⚙️ x' }), Math.round(6.2 * GB));
  assert.equal(fileBytes({ description: 'Size: 850 MB' }), 850 * 1024 * 1024);
  assert.equal(fileBytes({ title: '4,5 GiB' }), Math.round(4.5 * GB));
  assert.equal(fileBytes({ title: 'Film 1080p' }), 0);
  assert.equal(fileBytes(null), 0);
});

test('bytes per second of video: unknown without both the size and the length', () => {
  assert.equal(rate(6 * GB, 7200), (6 * GB) / 7200);
  assert.equal(rate(0, 7200), 0);
  assert.equal(rate(6 * GB, NaN), 0);
  assert.equal(rate(6 * GB, Infinity), 0);
});

test('when to renew: at the amount while playing, earlier while paused or stalled, never when off', () => {
  const every = 2 * GB;
  assert.equal(renewNow(every - 1, every, 'playing'), false);
  assert.equal(renewNow(every, every, 'playing'), true);
  assert.equal(renewNow(every * PAUSE_SHARE, every, 'paused'), true);
  assert.equal(renewNow(every * PAUSE_SHARE - 1, every, 'paused'), false);
  assert.equal(renewNow(every * STALL_SHARE, every, 'stall'), true);
  assert.equal(renewNow(every * STALL_SHARE - 1, every, 'stall'), false);
  assert.equal(renewNow(10 * GB, 0, 'playing'), false);
});

test('a 6 GB, two-hour film at 2 GB a connection: a new one about every 40 minutes', () => {
  const r = rate(6 * GB, 7200);
  const every = 2 * GB;
  const t = Tally();
  t.opened();
  const at = [];
  for (let pos = 0; pos <= 7200; pos += 0.25) {
    t.tick(pos, Math.min(7200, pos + 30)); // the TV holds 30 s ahead
    if (renewNow(t.seconds() * r, every, 'playing')) {
      at.push(Math.round(pos / 60));
      t.opened(true);
    }
  }
  assert.deepEqual(at, [40, 80]);
  assert.equal(t.summary().renewed, 2);
  // All of it but the 30 s already loaded when the first connection was first looked at.
  assert.ok(Math.abs(t.summary().allSeconds - (7200 - 30)) < 1, String(t.summary().allSeconds));
});

test('seeking: what the TV already holds is not counted again; a jump counts from where it lands', () => {
  const t = Tally();
  t.opened();
  for (let pos = 0; pos <= 600; pos += 1) t.tick(pos, pos + 20); // ten minutes in, 20 s ahead loaded
  assert.equal(t.seconds(), 600);
  t.tick(300, 620); // back into what is loaded
  assert.equal(t.seconds(), 600);
  t.tick(3000, 3000); // far ahead: nothing loaded there yet
  for (let pos = 3000; pos <= 3060; pos += 1) t.tick(pos, pos + 20);
  assert.equal(t.seconds(), 600 + 80);
  t.tick(100, 100); // far back
  t.tick(101, 130);
  assert.equal(t.seconds(), 680 + 30);
});

test('a TV that does not say what it holds: the playhead is counted', () => {
  const t = Tally();
  t.opened();
  for (let pos = 0; pos <= 100; pos += 0.25) t.tick(pos, null);
  assert.equal(t.seconds(), 100);
  t.opened(false); // a reopen after stalls: counting starts again, not counted as planned
  assert.deepEqual(t.summary(), { seconds: 0, allSeconds: 100, renewed: 0 });
});

test('after a reopen, what the TV loads again up to where it had got is not counted again', () => {
  const t = Tally();
  for (let pos = 0; pos <= 100; pos += 1) t.tick(pos, pos + 30);
  assert.equal(t.seconds(), 100);
  t.opened(true);
  t.tick(101, 103); // the new connection starts with little loaded
  t.tick(102, 131); // the old stretch comes back (from the cache, or fetched again)
  assert.equal(t.seconds(), 1);
  t.tick(103, 140);
  assert.equal(t.seconds(), 10);
  assert.deepEqual(t.summary(), { seconds: 10, allSeconds: 110, renewed: 1 });
});
