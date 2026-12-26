import test from 'node:test';
import assert from 'node:assert/strict';
import { eligible, starved, Judge, rows } from '../src/js/lib/steady.js';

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

test('a stall with film waiting is the player: reopen; without, reopening is no help, and in the end the plain link is tried', () => {
  const j = Judge();
  assert.equal(j.stall('stall', state(30 * MB)), 'stall');
  assert.equal(j.stall('reconnect', state(30 * MB)), 'reconnect');
  assert.equal(j.stall('reconnect', state(0)), 'stall');
  assert.equal(j.stall('slow', state(0)), 'slow');
  assert.equal(j.stall('reconnect', null), 'leave');
  assert.deepEqual(j.summary(), { withData: 2, without: 3 });
});

test('diagnostics rows', () => {
  const r = rows(state(24 * MB), { withData: 1, without: 0 });
  assert.equal(r[0].label, 'Read ahead: 24 of 48 MB · ~24 s');
  assert.match(r[1].sub, /slowest 0.5 MB\/s · fastest 12 MB\/s · the film needs 1.0 MB\/s · last: too slow/);
  assert.equal(r.length, 4);
  assert.equal(rows(state(0), { withData: 0, without: 0 }).length, 3);
  assert.deepEqual(rows(null), []);
});
