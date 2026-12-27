import test from 'node:test';
import assert from 'node:assert/strict';
import { worthTrying, after, describe, DAY_MS, WEEK_MS } from '../src/js/lib/tvtrials.js';
import { ofTrack } from '../src/js/lib/lang.js';
import { streamOrder, placeOnTv } from '../src/js/lib/trackselect.js';

test('a stream the TV refused twice in a row is left out for a week; one that played is not', () => {
  let r = {};
  assert.equal(worthTrying(r, 'track', 1000), true);
  r = after(r, 'track', false, 1000);
  assert.equal(worthTrying(r, 'track', 1000), true);
  r = after(r, 'track', false, 2000);
  assert.equal(worthTrying(r, 'track', 3000), false);
  assert.equal(worthTrying(r, 'all', 3000), true);
  assert.equal(worthTrying(r, 'track', 2001 + WEEK_MS), true);
  assert.equal(describe(r, 'track'), 'played 0 times, then refused 2');
  r = after(r, 'track', true, 4000);
  assert.equal(worthTrying(r, 'track', 4001), true);
  assert.equal(describe(r, 'track'), 'played 1 times');
  assert.equal(describe({ track: { v: 1, no: 9, yes: 0, at: 4000 } }, 'track'), 'not tried yet'); // an earlier way of making it
  assert.equal(worthTrying({ track: { v: 1, no: 9, yes: 0, at: 4000 } }, 'track', 4001), true);
});

test('once the TV has played a kind, two bad starts in a row do not leave it out, and four only for a day', () => {
  let r = after({}, 'all', true, 1000);
  r = after(after(r, 'all', false, 2000), 'all', false, 3000);
  assert.equal(worthTrying(r, 'all', 4000), true);
  r = after(after(r, 'all', false, 5000), 'all', false, 6000);
  assert.equal(worthTrying(r, 'all', 7000), false);
  assert.equal(worthTrying(r, 'all', 6001 + DAY_MS), true);
  // What fork.12 to fork.14 noted down counted slow hosts as well: it is not carried over.
  assert.equal(worthTrying({ all: { v: 12, no: 5, yes: 0, at: 6000 } }, 'all', 7000), true);
});

const tr = (code, mute) => ({ lang: ofTrack(code, ''), mute: !!mute }); // as the app hands them over
test('where the TV lists a track of the file', () => {
  assert.deepEqual(streamOrder(3, null), [0, 1, 2]);
  assert.deepEqual(streamOrder(3, 2), [2, 0, 1]);
  const file = [tr('eng'), tr('pt-BR'), tr('jpn')];
  assert.equal(placeOnTv([tr('eng'), tr('por'), tr('jpn')], file, null, 1), 1);
  assert.equal(placeOnTv([tr('por'), tr('eng'), tr('jpn')], file, 1, 1), 0); // put first, and listed first
  assert.equal(placeOnTv([tr('eng'), tr('por'), tr('jpn')], file, 1, 1), 1); // the TV kept its own order
  assert.equal(placeOnTv([tr(''), tr(''), tr('und')], file, 1, 1), 0); // no languages: as we gave it
  // A track the TV can't play is missing from its list.
  const dts = [tr('eng', true), tr('eng'), tr('pt-BR')];
  assert.equal(placeOnTv([tr('eng'), tr('por')], dts, null, 2), 1);
  assert.equal(placeOnTv([tr('por')], dts, null, 2), 0); // one language, one match
  assert.equal(placeOnTv([], file, null, 1), -1);
  assert.equal(placeOnTv([tr('eng')], file, null, 1), -1);
});
