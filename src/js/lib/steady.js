// The film read ahead on the TV (service/readahead.cjs): when to use it, and what a stall means then.
//
// The app's helper on the TV fetches the film in pieces, gives up connections that are slow or silent
// and keeps up to a minute or so of it in memory; the TV's player reads from the helper. So a stall
// has two very different causes now, and the helper can tell them apart:
//   - it has the next part of the film and the player stands still all the same. Seen on the user's TV
//     (2026-12-28: 88 MB in hand, a stop of 3 s every 17 s, an hour into an episode): the player doesn't
//     get over that by itself. A new start inside the same video, or opening it again, does it;
//   - it has nothing either: the host is too slow on every connection. Opening again would change
//     nothing; the helper is already trying new ones, and the plain link would be just one more. Only
//     when the helper gets nothing at all is the plain link tried, and only for a while (REST_MS).
// No DOM and no clock (runs under `npm test`).

const ENOUGH_S = 2; // seconds of film in the helper's hands that a playing TV would have taken
const TRICKLE_S = 5; // less film than this between two bad spells: the helper gets next to nothing
const COMFORT_S = 25; // with this much film in hand (or COMFORT_SHARE of what it may hold)...
const COMFORT_SHARE = 0.7; // ...others may use the line too...
const KEEP_ON = 0.6; // ...and go on until this much of that is left
const LATELY_S = 6; // the helper having had nothing in these last seconds is why the player stands still now
export const STUCK_MS = 4000; // a player that has film waiting for it gets this long to go on by itself
const AGAIN_MS = 100000; // a second such stop within this: it goes on like that
const HELD_MS = 150000; // what was done about it has helped when there was no other stop for this long
export const REST_MS = 5 * 60 * 1000; // how long the plain link is used before reading ahead again

// A link worth reading ahead: a plain file on the internet. Not a playlist (HLS, DASH), whose parts are
// addressed from its own address.
export function eligible(url) {
  return /^https?:\/\//i.test(url || '') && !/\.(m3u8?|mpd)([?#]|$)/i.test(url);
}

// Has the helper itself run out of film, or had it a moment ago? A piece that was late lets all that had
// come in after it through at once: by the time anybody asks there is plenty again.
// state: its last answer (/api/stream), null: it gave none.
export function starved(state) {
  if (!state) return true;
  if (!state.active) return !state.content; // the player hung up with all it wanted, or the helper is out of it
  if (state.ahead < state.need * ENOUGH_S) return true;
  return (state.trace || []).slice(-LATELY_S).filter((s) => s[3] >= 2).length >= 2;
}

// Why a film the helper gives didn't start: 'tv' (the player turned it down, or never came for it),
// 'host' (the helper is waiting for the file host itself), '' unknown. state: as above.
export function fault(state) {
  if (!state) return '';
  if (!state.asked) return 'tv';
  if (state.waiting) return 'host';
  if (state.content) return 'tv'; // it hung up with all it had asked for
  if (state.active) return state.given > 0 || state.ahead > 0 ? 'tv' : 'host';
  // It hung up while something was owed to it. (A helper from before fork.17 doesn't say: its errors, of
  // the whole film so far, are all there is to go by.)
  return state.content === false || state.errors > 0 ? 'host' : 'tv';
}

// ---- The start ----
// A TV plays as soon as it has a second or two of film, when the helper has hardly opened its connections:
// it then stops a few times before it runs. So the start waits until this many seconds are in hand, in the
// player and in the helper together: fewer when film comes in several times faster than it plays.
export const START = { fast: 10, usual: 15, slow: 25, mostMs: 25000 };
const AGAIN = { want: 5, mostMs: 8000 }; // a video opened again half-way: the viewer waits for the second time
const SILENT_MS = 12000; // a helper busy opening its connections may take seconds to answer: that isn't film in hand

// state: the helper's last answer. again: not the first start of this video.
// Returns { ok, have, want } (seconds).
export function enoughToStart(state, waitedMs, again) {
  const most = again ? AGAIN.mostMs : START.mostMs;
  if (!state || !state.active || !(state.need > 0)) return { ok: waitedMs >= Math.min(most, state ? 5000 : SILENT_MS), have: 0, want: again ? AGAIN.want : START.usual };
  const have = ((state.given || 0) + state.ahead) / state.need;
  const lately = (state.trace || []).slice(-3);
  const times = lately.length ? (lately.reduce((n, s) => n + s[1], 0) / lately.length) * 1024 / state.need : 0; // how much faster than it plays
  const want = again ? AGAIN.want : times >= 3 ? START.fast : times >= 1.5 || waitedMs < 4000 ? START.usual : START.slow; // it always looks slow while the connections open
  const full = state.connections === 0 && have >= AGAIN.want; // no more fits in memory, or that is the whole film
  return { ok: have >= want || full || waitedMs >= most, have: have, want: want };
}

// The same for a stream the helper doesn't read ahead: have is what the player says it holds (seconds, null:
// it doesn't say), stillMs how long that hasn't grown (it takes no more; with next to nothing in hand it
// gets no more, which is no reason to begin).
export function enoughInPlayer(have, waitedMs, stillMs) {
  const ok = have === null ? waitedMs >= 3000 : have >= START.fast || (have >= 1 && stillMs >= 3000) || waitedMs >= 12000;
  return { ok: ok, have: Math.max(0, have || 0), want: START.fast };
}

// Enough film in hand for the PC to read the same file from the same host (for subtitles).
// already: it is reading.
export function comfortable(state, already) {
  if (!state || !state.active) return false;
  return state.ahead >= Math.min(state.need * COMFORT_S, state.window * COMFORT_SHARE) * (already ? KEEP_ON : 1);
}

// What the helper's record says about a stop, for the diagnostics: { why, sub }, or null without a record.
// A second of it: [in hand (MB), came in (KB), given to the player (KB), quarters it waited, connections,
// free on the TV (MB), quarters the player was full, how late the helper was (ms)].
export function explain(state) {
  const all = (state && state.trace) || [];
  if (!all.length) return null;
  const last = all.slice(-10);
  const sum = (i) => last.reduce((n, s) => n + s[i], 0);
  const most = (i) => last.reduce((n, s) => Math.max(n, s[i] || 0), 0);
  const perSec = (i) => (sum(i) / last.length / 1024).toFixed(1);
  const quarters = last.length * 4;
  let why = 'cause unclear';
  if (starved(state)) why = 'the film came in too slowly';
  else if (most(7) >= 1000) why = 'the TV was too busy to pass the film on';
  else if (sum(6) >= quarters / 2 || state.content) why = 'the TV\'s player had film and stood still';
  const now = last[last.length - 1];
  return {
    why: why,
    // Short: the TV cuts a line off after some 70 letters.
    sub: 'reserve ' + last[0][0] + ' → ' + now[0] + ' MB · late ' + most(7) + ' ms · out ' + perSec(2) + ', in ' + perSec(1) + ' MB/s · free ' + now[5] + ' MB',
  };
}

export function Judge() {
  let withData = 0;
  let without = 0;
  let stood = []; // when the player stood still with film waiting, lately
  let tried = null; // what was done about it last: { what, at, judged }
  let cure = ''; // what has helped in this video: done at the first sign from then on

  // The player stands still with film waiting for it. Returns 'wait' (one stop may be over by itself),
  // 'refresh' (a seek to where it is: the player starts its decoders afresh) or 'reopen'.
  function standing(now) {
    if (tried && !tried.judged) {
      tried.judged = true;
      if (now - tried.at >= HELD_MS) cure = tried.what;
      else if (cure === tried.what) cure = '';
    }
    stood = stood.filter((t) => now - t < AGAIN_MS).concat(now);
    const before = tried && now - tried.at < HELD_MS ? tried.what : '';
    if (before === 'refresh') return 'reopen';
    if (before === 'reopen') return 'wait'; // just done: more of it is only more waiting
    if (cure) return cure;
    return stood.length < 2 ? 'wait' : 'refresh';
  }

  let had = -1; // what had come in at the last bad spell (bytes)
  return {
    // what: the answer of lib/streamwatch.js to a stall. Returns what to do about it: the same,
    // 'leave' when next to nothing comes in through the helper: the plain link, for a while, or, when
    // film is there for the player, 'wait', 'refresh' or 'reopen' (standing()).
    stall: (what, state, now) => {
      const dry = starved(state);
      if (dry) without++;
      else withData++;
      if (!dry) return standing(now);
      if (what !== 'reconnect') return what;
      const bytes = state ? state.bytes : 0;
      const stuck = had >= 0 && bytes - had < (state ? state.need * TRICKLE_S : 1);
      had = stuck ? -1 : bytes;
      return stuck ? 'leave' : 'stall';
    },
    // It was done: 'refresh' or 'reopen'.
    did: (what, now) => {
      tried = { what: what, at: now, judged: false };
      stood = [];
    },
    summary: () => ({ withData: withData, without: without, cure: cure }),
  };
}

function mb(bytes) {
  return Math.round(bytes / 1048576);
}

function speed(bytes) {
  return (bytes / 1048576).toFixed(bytes < 10 * 1048576 ? 1 : 0) + ' MB/s';
}

// Rows for Settings → Playback diagnostics.
export function rows(state, stalls) {
  if (!state) return [];
  const seconds = state.need > 0 ? Math.round(state.ahead / state.need) : 0;
  const out = [
    {
      label: 'Read ahead: ' + mb(state.ahead) + ' of ' + mb(state.window) + ' MB · ~' + seconds + ' s',
      sub: 'memory in use ' + mb(state.memory) + ' MB · free on the TV ' + mb(state.free) + ' MB' + (state.leastWindow ? ' · lowest: room for ' + state.leastWindow + ' MB, free ' + state.leastFree + ' MB' : ''),
    },
    {
      label: 'Connections: ' + state.requests + ' so far · ' + (state.swaps + state.splits) + ' slow ones relieved · ' + state.errors + ' failed',
      sub: (state.fastest ? 'slowest ' + speed(state.slowest) + ' · fastest ' + speed(state.fastest) + ' · the film needs ' + speed(state.need) : 'the film needs ' + speed(state.need)) + (state.last ? ' · last: ' + state.last : ''),
    },
    { label: 'Ran out of film: ' + state.dry + ' times' + (state.dry ? ' · ' + Math.round(state.dryMs / 1000) + ' s in all' : '') + (state.short ? ' · short of film for ' + state.short + ' s' : ''), sub: state.kept ? 'reserve kept when the video was opened again: ' + state.kept + ' times' : '' },
  ];
  if (stalls && stalls.withData + stalls.without) {
    out.push({ label: 'Stalls with film waiting: ' + stalls.withData + ' · without: ' + stalls.without, sub: 'waiting: the TV\'s player was stuck · without: the file host was too slow' });
  }
  return out;
}
