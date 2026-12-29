import test from 'node:test';
import assert from 'node:assert/strict';
import { Lines, start } from '../src/js/lib/livetrace.js';

test('samples are sent several to a line, each with its own time', () => {
  const l = Lines(2);
  assert.equal(l.add(1000, { pos: 10.004, ready: 4, ahead: 12.34, shown: 240, dropped: 1, moving: true }), null);
  const line = JSON.parse(l.add(1503, { pos: 10.5, ready: 2, ahead: null, moving: false }));
  assert.deepEqual(line, { w: 1000, s: [[0, 10, 4, 12.3, 240, 1, 1], [503, 10.5, 2, null, null, null, 0]] });
  assert.equal(l.add(2000, { pos: 11, ready: 4 }), null); // a new line
});

test('what the player and the helper do is logged, until it is stopped', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  const out = [];
  const video = { currentTime: 5, readyState: 4, getVideoPlaybackQuality: () => ({ totalVideoFrames: 9, droppedVideoFrames: 0 }) };
  const helper = () => Promise.resolve({ active: true, ahead: 7, link: 'https://host/secret', trace: Array(60).fill([1]) });
  const live = start({ video, moving: () => true, loadedTo: (p) => p + 3, helper, log: { info: (k, v) => out.push([k, JSON.parse(v)]) } });
  t.mock.timers.tick(5000);
  await null;
  await null;
  assert.equal(out.filter((o) => o[0] === 'sample').length, 1);
  assert.deepEqual(out.find((o) => o[0] === 'sample')[1].s[0], [0, 5, 4, 3, 9, 0, 1]);
  const h = out.find((o) => o[0] === 'helper')[1];
  assert.equal(h.trace.length, 10);
  assert.equal(h.link, undefined); // only what is named
  live.stop();
  const n = out.length;
  t.mock.timers.tick(20000);
  assert.equal(out.length, n);
});
