import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { windowFor, LIMITS } = createRequire(import.meta.url)('../service/readahead.cjs');
const MB = 1048576;

test('how far to read ahead follows the memory the TV has left', () => {
  assert.equal(windowFor(2000 * MB, 0), 48 * MB);
  assert.equal(windowFor(300 * MB, 0), 48 * MB);
  assert.equal(windowFor(200 * MB, 0), 26 * MB);
  assert.equal(windowFor(139 * MB, 0), 16 * MB); // a 2017 TV while it plays 4K
  assert.equal(windowFor(10 * MB, 30 * MB), 16 * MB);
  // What is already held counts as there: the window doesn't shrink because it filled up.
  assert.equal(windowFor(200 * MB - 30 * MB, 30 * MB), windowFor(200 * MB, 0));
});

test('the pieces never come near the 300 requests a minute that lock an address out', () => {
  assert.ok(LIMITS.requestsPerMinute <= 240);
  // ...and even the smallest ones carry more than a TV's 100 Mbit/s port.
  assert.ok((Math.floor(LIMITS.minWindow / 3) * LIMITS.requestsPerMinute * 8) / 60 > 100e6);
});
