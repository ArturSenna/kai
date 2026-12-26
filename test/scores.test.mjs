import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, parse } from '../src/js/lib/scores.js';

const short = (list) => list.map((r) => (r.label ? r.label + ' ' : '') + r.value).join(', ');
const BAR = '───────────────';

test("the add-on's answers, as it gives them", () => {
  assert.equal(short(parse(`${BAR}\n👶 14+\n🎥 TMDb     : 8.4/10\n🍅 RT       : 87/100\n✅ Parent-Safe\n${BAR}`)), '14+, TMDB 8.4, RT 87%');
  assert.equal(short(parse(`${BAR}\n👶 15+\n🎥 TMDb     : 7.1/10\n🍅 RT       : 65/100\n⚠️ Not Parent Safe\n🔞 Sex Scene\n👁️‍🗨️ Nudity\n${BAR}`)), '15+, TMDB 7.1, RT 65%');
  assert.equal(short(parse(`${BAR}\n👶 8+\n${BAR}`)), '8+');
  assert.deepEqual(parse(''), []);
  assert.deepEqual(parse(undefined), []);
});

test('the sources it lists but does not send today, unknown ones, and empty scores', () => {
  assert.equal(short(parse('⭐ IMDb : 8.8/10\nⓂ️ Metacritic : 74/100\n👤 Metacritic User : 8.1/10\nLetterboxd : 4.2/5\nAniList : 84%')), 'IMDb 8.8, MC 74, MC users 8.1, LB 4.2, AniList 84%');
  assert.deepEqual(parse('🎥 TMDb : 0.0/10\n🍅 RT : N/A\n🍅 RT : 0/100'), []);
  assert.deepEqual(parse('see https://example.com: 8/10x'.replace(': 8/10x', '')), []);
});

test('several lists as one: each rating once, the same order whichever answers first, age last', () => {
  const imdb = [{ key: 'imdb', label: 'IMDb', value: '8.8' }];
  const addon = parse('👶 14+\n🎥 TMDb : 8.4/10\n🍅 RT : 87/100');
  const mdb = [{ key: 'rt', label: 'RT', value: '86%' }, { key: 'mc', label: 'MC', value: '74' }, { key: 'rtu', label: 'Audience', value: '91%' }];
  assert.equal(short(merge([imdb, addon, mdb])), 'IMDb 8.8, TMDB 8.4, RT 87%, Audience 91%, MC 74, 14+');
  assert.equal(short(merge([imdb, undefined, mdb])), 'IMDb 8.8, RT 86%, Audience 91%, MC 74');
  assert.deepEqual(merge([[], undefined]), []);
});
