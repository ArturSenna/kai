// The film read ahead on the TV (service/readahead.cjs): when to use it, and what a stall means then.
//
// The app's helper on the TV fetches the film in pieces, gives up connections that are slow or silent
// and keeps up to a minute or so of it in memory; the TV's player reads from the helper. So a stall
// has two very different causes now, and the helper can tell them apart:
//   - it has the next part of the film and the player isn't taking it: the player is stuck, and
//     opening the video again gets it going (what is held in memory is still there);
//   - it has nothing either: the host is too slow on every connection. Opening again would change
//     nothing; the helper is already trying new ones.
// No DOM and no clock (runs under `npm test`).

const ENOUGH_S = 2; // seconds of film in the helper's hands that a playing TV would have taken

// A link worth reading ahead: a plain file on the internet. Not a playlist (HLS, DASH), whose parts are
// addressed from its own address.
export function eligible(url) {
  return /^https?:\/\//i.test(url || '') && !/\.(m3u8?|mpd)([?#]|$)/i.test(url);
}

// Has the helper itself run out of film? state: its last answer (/api/stream), null: it gave none.
export function starved(state) {
  return !state || !state.active || state.ahead < state.need * ENOUGH_S;
}

export function Judge() {
  let withData = 0;
  let without = 0;
  let waits = 0;
  return {
    // what: the answer of lib/streamwatch.js to a stall. Returns what to do about it: the same, or
    // 'leave' when reading ahead isn't working out for this film: back to the plain link.
    stall: (what, state) => {
      const dry = starved(state);
      if (dry) without++;
      else withData++;
      if (what !== 'reconnect' || !dry) return what;
      return ++waits > 1 ? 'leave' : 'stall';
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
