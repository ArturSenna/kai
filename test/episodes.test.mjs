import test from 'node:test';
import assert from 'node:assert/strict';
import { sorted, nextAfter, toWatch } from '../src/js/lib/episodes.js';

const NOW = Date.parse('2026-12-26T12:00:00Z');
const ep = (season, episode, released) => ({ id: `tt1:${season}:${episode}`, season, episode, released });
const list = sorted([ep(0, 1), ep(1, 2), ep(1, 1), ep(2, 1, '2026-12-01T00:00:00Z'), ep(2, 2, '2027-01-05T00:00:00Z'), { name: 'no id' }]);

test('in watching order, the specials last', () => {
  assert.deepEqual(list.map((v) => v.id), ['tt1:1:1', 'tt1:1:2', 'tt1:2:1', 'tt1:2:2', 'tt1:0:1']);
  assert.deepEqual(sorted(null), []);
});

test('the next episode: across seasons, not one that is not out, not a special after a regular one', () => {
  assert.equal(nextAfter(list, 'tt1:1:2', NOW).id, 'tt1:2:1');
  assert.equal(nextAfter(list, 'tt1:2:1', NOW), null);
  assert.equal(nextAfter(list, 'tt1:2:1', Date.parse('2027-01-06')).id, 'tt1:2:2');
  assert.equal(nextAfter(list, 'tt1:2:2', NOW), null);
  assert.equal(nextAfter(list, 'elsewhere', NOW), null);
  assert.equal(nextAfter(sorted([ep(0, 1), ep(0, 2)]), 'tt1:0:1', NOW).id, 'tt1:0:2');
});

test('what "Watch" means', () => {
  const none = () => false;
  const seen = (id) => id === 'tt1:1:1' || id === 'tt1:2:1';
  assert.equal(toWatch(list, null, none, NOW).id, 'tt1:1:1');
  assert.equal(toWatch(list, { video_id: 'tt1:1:1', timeOffset: 60000 }, seen, NOW).id, 'tt1:1:1'); // half-way, perhaps for the second time
  assert.equal(toWatch(list, { video_id: 'tt1:1:1', timeOffset: 0 }, seen, NOW).id, 'tt1:1:2'); // finished: used to be offered again
  assert.equal(toWatch(list, { video_id: 'tt1:1:1', timeOffset: 0, flaggedWatched: 1 }, none, NOW).id, 'tt1:1:2'); // finished on another device
  assert.equal(toWatch(list, { video_id: 'tt1:1:2', timeOffset: 0 }, seen, NOW).id, 'tt1:1:2'); // never watched
  assert.equal(toWatch(list, { video_id: 'tt1:2:1', timeOffset: 0 }, seen, NOW).id, 'tt1:2:1'); // the next one is not out yet
  assert.equal(toWatch(list, { video_id: 'gone', timeOffset: 5 }, seen, NOW).id, 'tt1:1:1');
  assert.equal(toWatch([], null, none, NOW), null);
});
