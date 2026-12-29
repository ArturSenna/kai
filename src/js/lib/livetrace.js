// While the remote log is on (Settings → Remote log): what the TV's player does, twice a second, and what
// the helper reading the film ahead sees at the same time. Nothing runs when the log is off.
// One line every few seconds, so that the test itself doesn't disturb what it measures:
//   sample {"w":<clock, ms>,"s":[[ms since w, position, ready, seconds in hand, frames shown, dropped, moving]]}
//   helper {"ms":<its answer took>, ...its state, "trace":[its last seconds, see lib/steady.js explain()]}

export const EVERY_MS = 500;
const PER_LINE = 10;
const HELPER_EVERY = 20; // samples

// The samples of one line, without a clock or a video of its own (runs under `npm test`).
export function Lines(perLine) {
  let since = 0;
  let rows = [];
  return {
    // s: { pos, ready, ahead, shown, dropped, moving }. Returns a finished line, or null.
    add: (now, s) => {
      if (!rows.length) since = now;
      const num = (x, d) => (typeof x === 'number' && isFinite(x) ? Number(x.toFixed(d)) : null);
      rows.push([now - since, num(s.pos, 2), s.ready, num(s.ahead, 1), num(s.shown, 0), num(s.dropped, 0), s.moving ? 1 : 0]);
      if (rows.length < perLine) return null;
      const line = JSON.stringify({ w: since, s: rows });
      rows = [];
      return line;
    },
  };
}

// o: { video, moving(), loadedTo(pos), helper() → a promise of its state or null when it isn't used, log }
export function start(o) {
  const lines = Lines(PER_LINE);
  let n = 0;
  const frames = () => {
    try {
      return o.video.getVideoPlaybackQuality();
    } catch (e) {
      return {};
    }
  };
  const askHelper = () => {
    const asked = Date.now();
    const answer = o.helper();
    if (!answer) return;
    answer.then((s) => {
      const out = { ms: Date.now() - asked };
      if (s) {
        ['active', 'content', 'waiting', 'given', 'ahead', 'window', 'need', 'connections', 'requests', 'swaps', 'errors', 'dry', 'short', 'asked', 'last'].forEach((k) => (out[k] = s[k]));
        out.trace = (s.trace || []).slice((-HELPER_EVERY * EVERY_MS) / 1000);
      }
      o.log.info('helper', JSON.stringify(out));
    });
  };
  const timer = setInterval(() => {
    const pos = o.video.currentTime;
    const to = o.loadedTo(pos);
    const q = frames();
    const line = lines.add(Date.now(), { pos: pos, ready: o.video.readyState, ahead: to === null ? null : to - pos, shown: q.totalVideoFrames, dropped: q.droppedVideoFrames, moving: o.moving() });
    if (line) o.log.info('sample', line);
    if (n++ % HELPER_EVERY === 0) askHelper();
  }, EVERY_MS);
  return { stop: () => clearInterval(timer) };
}
