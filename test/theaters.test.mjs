import test from 'node:test';
import assert from 'node:assert/strict';
import { byCountry, byDate, candidate, listIds } from '../src/js/lib/theaters.js';

const now = Date.parse('2026-12-26T15:00:00Z');
const day = (n) => new Date(now - n * 86400000).toISOString();
const film = (x) => Object.assign({ id: 'tt1', type: 'movie' }, x);

test('which posters are worth a lookup', () => {
  assert.equal(candidate(film({ released: day(8) }), now), true);
  assert.equal(candidate(film({ released: day(170) }), now), true); // may have opened later elsewhere
  assert.equal(candidate(film({ released: day(400) }), now), false);
  assert.equal(candidate(film({ released: day(-90) }), now), false);
  assert.equal(candidate(film({ released: day(400), releaseInfo: '2026' }), now), false); // the date decides
  assert.equal(candidate(film({ releaseInfo: '2026' }), now), true);
  assert.equal(candidate(film({ year: '2025' }), now), false);
  assert.equal(candidate(film({ year: '2025' }), Date.parse('2026-02-01')), true);
  assert.equal(candidate(film({ year: '2027' }), now), false);
  assert.equal(candidate(film({ added: day(20) }), now), true); // library: only when it was added
  assert.equal(candidate(film({ added: day(300) }), now), false);
  assert.equal(candidate(film({}), now), false);
  assert.equal(candidate({ id: 'tt1', type: 'series', released: day(8) }, now), false);
  assert.equal(candidate({ id: 'kitsu:1', type: 'movie', released: day(8) }, now), false);
  assert.equal(candidate({ id: 'tmdb:5', type: 'movie', released: day(8) }, now), true);
  assert.equal(candidate({ type: 'movie', name: 'x' }, now), false);
  assert.equal(candidate(null, now), false);
});

test('without a TMDB key: opened in the last 60 days and not out on streaming', () => {
  assert.equal(byDate('2026-12-18T00:00:00.000Z', false, now), true);
  assert.equal(byDate('2026-12-18T00:00:00.000Z', true, now), false);
  assert.equal(byDate(day(61), false, now), false);
  assert.equal(byDate(day(-1), false, now), false);
  assert.equal(byDate('', false, now), false);
});

test('with TMDB: showing in some country, out in none', () => {
  const c = (...dates) => ({ iso_3166_1: 'XX', release_dates: dates.map(([type, d]) => ({ type, release_date: d })) });
  assert.deepEqual(byCountry([c([1, day(30)], [3, day(8)]), c([3, day(-20)])], now), { showing: true, out: false });
  assert.deepEqual(byCountry([c([3, day(40)]), c([4, day(2)])], now), { showing: false, out: true });
  assert.deepEqual(byCountry([c([3, day(40)], [4, day(-10)])], now), { showing: true, out: false }); // a streaming date still to come
  assert.deepEqual(byCountry([c([3, day(150)]), c([2, day(20)])], now), { showing: true, out: false }); // opened later elsewhere
  assert.deepEqual(byCountry([c([1, day(10)])], now), { showing: false, out: false }); // a festival is not cinemas
  assert.deepEqual(byCountry([c([3, day(4000)], [5, day(3800)], [3, day(5)])], now), { showing: false, out: true }); // an old film back in cinemas
  assert.deepEqual(byCountry(null, now), { showing: false, out: false });
});

test("MDBList's list as ids", () => {
  assert.deepEqual(listIds([{ id: 7, imdb_id: 'tt0000007' }, { id: 8, imdb_id: null }, null, { imdb_id: 'x' }]), ['tt0000007', 'tmdb:7', 'tmdb:8']);
  assert.deepEqual(listIds({ error: 'x' }), []);
});
