// The film read ahead on the TV (service/readahead.cjs): when to use it, and what a stall means then.
//
// The app's helper on the TV fetches the film in pieces, gives up connections that are slow or silent
// and keeps up to a minute or so of it in memory; the TV's player reads from the helper. So a stall
// has two very different causes now, and the helper can tell them apart:
//   - it has the next part of the film and the player isn't taking it: the player is stuck, and
//     opening the video again gets it going (what is held in memory is still there);
//   - it has nothing either: the host is too slow on every connection. Opening again would change
//     nothing; the helper is already trying new ones, and the plain link would be just one more. Only
//     when the helper gets nothing at all is the plain link tried, and only for a while (REST_MS).
// No DOM and no clock (runs under `npm test`).

const ENOUGH_S = 2; // seconds of film in the helper's hands that a playing TV would have taken
const TRICKLE_S = 5; // less film than this between two bad spells: the helper gets next to nothing
const COMFORT_S = 20; // with this much film in hand (or COMFORT_SHARE of what it may hold)...
const COMFORT_SHARE = 0.6; // ...others may use the line too
export const REST_MS = 5 * 60 * 1000; // how long the plain link is used before reading ahead again

// A link worth reading ahead: a plain file on the internet. Not a playlist (HLS, DASH), whose parts are
// addressed from its own address.
export function eligible(url) {
  return /^https?:\/\//i.test(url || '') && !/\.(m3u8?|mpd)([?#]|$)/i.test(url);
}

// Has the helper itself run out of film? state: its last answer (/api/stream), null: it gave none.
export function starved(state) {
  return !state || !state.active || state.ahead < state.need * ENOUGH_S;
}

// Why a film the helper gives didn't start: 'tv' (the player turned it down, or never came for it),
// 'host' (the helper is waiting for the file host itself), '' unknown. state: as above.
export function fault(state) {
  if (!state) return '';
  if (!state.asked) return 'tv';
  return state.waiting || state.errors > 0 ? 'host' : 'tv';
}

// Enough film in hand for the PC to read the same file from the same host (for subtitles).
export function comfortable(state) {
  return !!state && !!state.active && (state.ahead >= state.need * COMFORT_S || state.ahead >= state.window * COMFORT_SHARE);
}

export function Judge() {
  let withData = 0;
  let without = 0;
  let had = -1; // what had come in at the last bad spell (bytes)
  return {
    // what: the answer of lib/streamwatch.js to a stall. Returns what to do about it: the same, or
    // 'leave' when next to nothing comes in through the helper: the plain link, for a while.
    stall: (what, state) => {
      const dry = starved(state);
      if (dry) without++;
      else withData++;
      if (what !== 'reconnect' || !dry) return what;
      const bytes = state ? state.bytes : 0;
      const stuck = had >= 0 && bytes - had < (state ? state.need * TRICKLE_S : 1);
      had = stuck ? -1 : bytes;
      return stuck ? 'leave' : 'stall';
    },
    summary: () => ({ withData: withData, without: without }),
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
      sub: 'memory in use ' + mb(state.memory) + ' MB · free on the TV ' + mb(state.free) + ' MB',
    },
    {
      label: 'Connections: ' + state.requests + ' so far · ' + (state.swaps + state.splits) + ' slow ones relieved · ' + state.errors + ' failed',
      sub: (state.fastest ? 'slowest ' + speed(state.slowest) + ' · fastest ' + speed(state.fastest) + ' · the film needs ' + speed(state.need) : 'the film needs ' + speed(state.need)) + (state.last ? ' · last: ' + state.last : ''),
    },
    { label: 'Ran out of film: ' + state.dry + ' times' + (state.dry ? ' · ' + Math.round(state.dryMs / 1000) + ' s in all' : '') },
  ];
  if (stalls && stalls.withData + stalls.without) {
    out.push({ label: 'Stalls with film waiting: ' + stalls.withData + ' · without: ' + stalls.without, sub: 'waiting: the TV\'s player was stuck · without: the file host was too slow' });
  }
  return out;
}
