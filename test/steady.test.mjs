import test from 'node:test';
import assert from 'node:assert/strict';
import { eligible, starved, fault, comfortable, explain, enoughToStart, enoughInPlayer, Judge, rows } from '../src/js/lib/steady.js';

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
  assert.equal(starved(Object.assign(state(0), { active: false, content: true })), false); // it asks for nothing: it is full
  assert.equal(starved(null), true);
});

// A second of the helper's record: in hand (MB), in and out (KB), quarters waited, connections, free (MB),
// quarters the player was full, late (ms).
const sec = (hand, waits, full, late) => [hand, 2400, 2400, waits, 3, 200, full, late || 0];
const after = (st, trace) => Object.assign(st, { trace });

test('starved a moment ago: the late piece came, and with it all that had waited behind it', () => {
  assert.equal(starved(after(state(30 * MB), [sec(20, 0, 3), sec(0, 4, 0), sec(0, 3, 0), sec(30, 0, 2)])), true);
  assert.equal(starved(after(state(30 * MB), [sec(0, 4, 0), sec(0, 4, 0), ...Array(8).fill(sec(30, 0, 4))])), false); // long over
  assert.equal(starved(after(state(30 * MB), [sec(30, 1, 3), sec(30, 0, 4)])), false);
});

test('what a stop was: the film too slow, the player itself, or a busy TV', () => {
  const dryRun = explain(after(state(0), [sec(32, 0, 4), sec(12, 0, 2), sec(0, 4, 0), sec(0, 4, 0)]));
  assert.equal(dryRun.why, 'the film came in too slowly');
  assert.equal(dryRun.sub, 'reserve 32 → 0 MB · late 0 ms · out 2.3, in 2.3 MB/s · free 200 MB');
  assert.ok(dryRun.sub.length <= 72);
  assert.equal(explain(after(state(40 * MB), Array(12).fill(sec(40, 0, 4)))).why, "the TV's player had film and stood still");
  assert.equal(explain(after(state(40 * MB), Array(12).fill(sec(40, 0, 0, 1800)))).why, 'the TV was too busy to pass the film on');
  assert.equal(explain(after(state(40 * MB), Array(12).fill(sec(40, 0, 0)))).why, 'cause unclear');
  assert.equal(explain(state(MB)), null); // a helper from before the record
  assert.equal(explain(null), null);
});

const dry = (bytes) => Object.assign(state(0), { bytes });
test('a stall without film: reopening is no help', () => {
  const j = Judge();
  assert.equal(j.stall('stall', dry(90 * MB), 0), 'stall');
  assert.equal(j.stall('reconnect', dry(100 * MB), 1000), 'stall');
  assert.equal(j.stall('slow', dry(110 * MB), 2000), 'slow');
  assert.deepEqual(j.summary(), { withData: 0, without: 3, cure: '' });
});

const S = 1000;
const full = state(30 * MB);
// The stops at `times` (s); what is answered is done at once.
function stops(j, times) {
  return times.map((t) => {
    const what = j.stall('stall', full, t * S);
    if (what === 'refresh' || what === 'reopen') j.did(what, t * S);
    return what;
  });
}

test('the player stands still with film waiting: refreshed at once', () => {
  // Measured on the TV on 2026-12-29: 36:50 and 37:33, then 44:14 and 44:45; none after the refresh.
  assert.deepEqual(stops(Judge(), [0]), ['refresh']);
  assert.deepEqual(stops(Judge(), [0, 200, 1400]), ['refresh', 'refresh', 'refresh']); // each held for a while
});

test('a refresh that does not hold: the video is opened again, and no more than that for a while', () => {
  // The report of 2026-12-28: 3 s every 17 s of film.
  assert.deepEqual(stops(Judge(), [20, 40, 60, 80, 100]), ['refresh', 'reopen', 'wait', 'wait', 'wait']);
  assert.deepEqual(stops(Judge(), [20, 40, 60, 150, 195]), ['refresh', 'reopen', 'wait', 'wait', 'refresh']);
});

test('what has helped once is done at the first sign the next time', () => {
  const j = Judge();
  assert.deepEqual(stops(j, [20, 1220]), ['refresh', 'refresh']);
  assert.equal(j.summary().cure, 'refresh');
  assert.deepEqual(stops(j, [2500]), ['refresh']);
  const k = Judge();
  assert.deepEqual(stops(k, [20, 40, 1240, 1260]), ['refresh', 'reopen', 'reopen', 'wait']);
  assert.equal(k.summary().cure, ''); // this time it did not hold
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
  assert.equal(fault({ asked: 2, errors: 4, waiting: false }), 'host'); // a helper from before fork.17
  // One failed connection an hour ago says nothing about now.
  assert.equal(fault({ asked: 2, errors: 4, waiting: false, active: true, given: 900000, ahead: 0 }), 'tv');
  assert.equal(fault({ asked: 2, errors: 4, waiting: false, active: false, content: true }), 'tv');
  assert.equal(fault({ asked: 2, errors: 0, waiting: false, active: false, content: false }), 'host'); // it left while something was owed to it
  assert.equal(fault({ asked: 2, errors: 0, waiting: false, active: true, given: 0, ahead: 0 }), 'host');
});

test('the PC may read along once enough is in hand', () => {
  assert.equal(comfortable(state(26 * MB)), true);
  assert.equal(comfortable(state(16 * MB)), false);
  assert.equal(comfortable(state(16 * MB), true), true); // it is reading already: until less is left
  assert.equal(comfortable(state(14 * MB), true), false);
  assert.equal(comfortable(Object.assign(state(34 * MB), { need: 6 * MB })), true); // a heavy film: most of what fits
  assert.equal(comfortable(Object.assign(state(30 * MB), { active: false })), false);
  assert.equal(comfortable(null), false);
});

test('the start waits for a few seconds of film: fewer when it comes in fast', () => {
  const coming = (given, ahead, mbs, connections = 3) => Object.assign(state(ahead * MB), { given: given * MB, connections, trace: Array(4).fill([0, mbs * 1024, 0, 0, 3, 200, 0, 0]) });
  assert.deepEqual(enoughToStart(coming(6, 3, 4), 3000), { ok: false, have: 9, want: 10 }); // what the player has taken counts too
  assert.equal(enoughToStart(coming(8, 3, 4), 3000).ok, true);
  assert.equal(enoughToStart(coming(8, 3, 2), 3000).ok, false); // twice as fast as it plays: 15 s
  assert.equal(enoughToStart(coming(8, 8, 2), 3000).ok, true);
  assert.equal(enoughToStart(coming(10, 10, 1), 5000).ok, false); // it only just keeps up: 25 s
  assert.equal(enoughToStart(coming(1, 1, 1), 2000).want, 15); // too early to tell
  assert.equal(enoughToStart(coming(2, 1, 1), 25000).ok, true); // not for ever
  assert.equal(enoughToStart(coming(6, 0, 0, 0), 3000).ok, true); // no more fits
  assert.equal(enoughToStart(coming(2, 3, 1), 1000, true).ok, true); // opened again half-way: 5 s will do
  assert.equal(enoughToStart(null, 1000).ok, false);
  // A helper busy opening its connections answers late: seen on the TV (2026-12-29), a start with nothing in hand.
  assert.equal(enoughToStart(null, 5000).ok, false);
  assert.equal(enoughToStart(null, 12000).ok, true); // it doesn't answer at all: the TV goes on by itself
  assert.equal(enoughToStart(null, 8000, true).ok, true);
});

test('the start of a stream that is not read ahead', () => {
  assert.equal(enoughInPlayer(4, 2000, 500).ok, false);
  assert.equal(enoughInPlayer(11, 2000, 0).ok, true);
  assert.equal(enoughInPlayer(4, 5000, 3000).ok, true); // the player takes no more
  assert.equal(enoughInPlayer(4, 12000, 0).ok, true);
  assert.equal(enoughInPlayer(0, 4000, 4000).ok, false); // nothing came: that isn't "no more fits"
  assert.equal(enoughInPlayer(0, 12000, 12000).ok, true);
  assert.equal(enoughInPlayer(null, 1000, 1000).ok, false);
  assert.equal(enoughInPlayer(null, 3000, 3000).ok, true);
});

test('diagnostics rows', () => {
  const r = rows(state(24 * MB), { withData: 1, without: 0 });
  assert.equal(r[0].label, 'Read ahead: 24 of 48 MB · ~24 s');
  assert.match(r[1].sub, /slowest 0.5 MB\/s · fastest 12 MB\/s · the film needs 1.0 MB\/s · last: too slow/);
  assert.equal(r.length, 4);
  assert.equal(rows(state(0), { withData: 0, without: 0 }).length, 3);
  assert.deepEqual(rows(null), []);
});
