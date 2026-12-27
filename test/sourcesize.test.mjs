import test from 'node:test';
import assert from 'node:assert/strict';
import { limitGB, mbps, tooHeavy, AUTO_GB, CHOICES } from '../src/js/lib/sourcesize.js';

const GB = 1024 ** 3;

test('the setting', () => {
  for (const s of [undefined, null, '', 'auto']) assert.equal(limitGB(s), AUTO_GB);
  assert.equal(limitGB(5), 5);
  assert.equal(limitGB('8'), 8);
  assert.equal(limitGB(0), 0);
  assert.ok(CHOICES.includes('auto') && CHOICES.includes(5) && CHOICES.includes(0));
});

test('too heavy goes by data per second, not by size', () => {
  assert.equal(tooHeavy(4.9 * GB, 120, 5), false);
  assert.equal(tooHeavy(5.2 * GB, 120, 5), true);
  assert.equal(tooHeavy(5.2 * GB, 180, 5), false); // a longer film
  assert.equal(tooHeavy(2.5 * GB, 45, 5), true); // an episode as heavy as a 6.7 GB film
  assert.equal(tooHeavy(24 * GB, 120, 'auto'), false);
  assert.equal(tooHeavy(60 * GB, 120, 'auto'), true);
  assert.equal(tooHeavy(60 * GB, 120, 0), false); // no limit
  assert.equal(tooHeavy(0, 120, 5), false); // size unknown
  assert.equal(tooHeavy(50 * GB, 0, 5), false);
  assert.equal(Math.round(mbps(25 * GB, 120)), 30);
});
