import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { windowFor, LIMITS } = createRequire(import.meta.url)('../service/readahead.cjs');
const MB = 1048576;

test('how far to read ahead follows the memory the TV has left', () => {
  assert.equal(windowFor(2000 * MB, 0), 96 * MB);
  assert.equal(windowFor(300 * MB, 0), 96 * MB);
  assert.equal(windowFor(200 * MB, 0), 52 * MB);
  assert.equal(windowFor(139 * MB, 0), 32 * MB); // a 2017 TV while it plays 4K
  assert.equal(windowFor(100 * MB, 0), 16 * MB); // really short
  assert.equal(windowFor(10 * MB, 30 * MB), 16 * MB);
  // What is already held counts as there: the window doesn't shrink because it filled up.
  assert.equal(windowFor(200 * MB - 30 * MB, 30 * MB), windowFor(200 * MB, 0));
});

test('the pieces never come near the 300 requests a minute that lock an address out', () => {
  assert.ok(LIMITS.requestsPerMinute <= 240);
  // ...and even the smallest ones (the smallest window, shared by the most connections) carry more than
  // the 50 Mbit/s the TV's decoder takes.
  assert.ok((Math.floor(LIMITS.minWindow / LIMITS.topLanes) * LIMITS.requestsPerMinute * 8) / 60 > 50e6);
});
