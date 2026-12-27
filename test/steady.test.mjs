import test from 'node:test';
import assert from 'node:assert/strict';
import { eligible, starved, fault, comfortable, Judge, rows } from '../src/js/lib/steady.js';

const MB = 1048576;
const state = (ahead) => ({ active: true, ahead, need: MB, window: 48 * MB, memory: 60 * MB, free: 300 * MB, requests: 9, swaps: 1, splits: 1, errors: 0, slowest: MB / 2, fastest: 12 * MB, dry: 0, dryMs: 0, last: 'too slow' });

test('eligible: files by http(s), not playlists', () => {
  assert.equal(eligible('https://host/film.mkv?x=1'), true);
  assert.equal(eligible('https://host/resolve/abc'), true);
  for (const u of ['https://host/live.m3u8', 'https://host/a.m3u8?k=1', 'https://host/a.mpd', 'magnet:?xt=1', '', null]) assert.equal(eligible(u), false, String(u));
});

test('starved: less than two seconds of film in the helper, or no answer from it', () => {
  assert.equal(starved(state(30 * MB)), false);
  assert.equal(starved(state(MB)), true);
  assert.equal(starved(Object.assign(state(30 * MB), { active: false })), true);
  assert.equal(starved(null), true);
});

const dry = (bytes) => Object.assign(state(0), { bytes });
test('a stall with film waiting is the player: reopen; without, reopening is no help', () => {
  const j = Judge();
  assert.equal(j.stall('stall', state(30 * MB)), 'stall');
  assert.equal(j.stall('reconnect', state(30 * MB)), 'reconnect');
  assert.equal(j.stall('reconnect', dry(100 * MB)), 'stall');
  assert.equal(j.stall('slow', dry(110 * MB)), 'slow');
  assert.deepEqual(j.summary(), { withData: 2, without: 2 });
});

test('a slow host is not left: one plain connection would be slower still. One that sends nothing is', () => {
  const j = Judge();
  for (const mb of [100, 200, 300, 400, 500]) assert.equal(j.stall('reconnect', dry(mb * MB)), 'stall');
  assert.equal(j.stall('reconnect', dry(503 * MB)), 'leave'); // 3 s of film since the last bad spell
  assert.equal(j.stall('reconnect', dry(504 * MB)), 'stall'); // back from its rest: judged afresh
  const silent = Judge();
  assert.equal(silent.stall('reconnect', null), 'stall');
  assert.equal(silent.stall('reconnect', null), 'leave'); // the helper itself is gone
});

test('a film that does not start: the TV or the file host', () => {
  assert.equal(fault(null), '');
  assert.equal(fault({ asked: 0, errors: 0, waiting: false }), 'tv'); // it never came for it
  assert.equal(fault({ asked: 3, errors: 0, waiting: false }), 'tv'); // it was given what it asked for
  assert.equal(fault({ asked: 2, errors: 0, waiting: true }), 'host');
  assert.equal(fault({ asked: 2, errors: 4, waiting: false }), 'host');
});

test('the PC may read along once enough is in hand', () => {
  assert.equal(comfortable(state(21 * MB)), true);
  assert.equal(comfortable(state(15 * MB)), false);
  assert.equal(comfortable(Object.assign(state(30 * MB), { need: 6 * MB })), true); // a heavy film: most of what fits
  assert.equal(comfortable(Object.assign(state(30 * MB), { active: false })), false);
  assert.equal(comfortable(null), false);
});

test('diagnostics rows', () => {
  const r = rows(state(24 * MB), { withData: 1, without: 0 });
  assert.equal(r[0].label, 'Read ahead: 24 of 48 MB · ~24 s');
  assert.match(r[1].sub, /slowest 0.5 MB\/s · fastest 12 MB\/s · the film needs 1.0 MB\/s · last: too slow/);
  assert.equal(r.length, 4);
  assert.equal(rows(state(0), { withData: 0, without: 0 }).length, 3);
  assert.deepEqual(rows(null), []);
});
