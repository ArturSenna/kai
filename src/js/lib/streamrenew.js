// Opens a new connection to the file before an old one wears out.
// User report 2026-12-02: a 6 GB file played well for about an hour, then stopped every 20–30 s,
// and the stall rule (lib/streamwatch.js) never fired. Leaving the film and resuming cures it for a
// while, so the player now does that by itself once the TV's connection has carried a set amount
// of the file (Settings → Player, 2 GB unless changed).
// The TV fetches the video on its own (a plain <video> on the file's address), so the app never
// sees the bytes. They are worked out instead: each second of video is, on average, the file's
// size ÷ its length, and the TV has loaded up to the end of its buffer.
// No DOM and no clock (runs under `npm test`).

export const GB = 1024 * 1024 * 1024;
export const CHOICES = [0, 1, 2, 3, 4, 6]; // GB per connection; 0: never
export const DEFAULT_GB = 2;
export const PAUSE_SHARE = 0.75; // paused this far into the amount: renew now, nothing is interrupted
export const STALL_SHARE = 0.5; // stalled this far in: renew now, the video is waiting anyway
export const PAUSE_MS = 3000; // a pause counts once it has lasted this long (not a quick toggle)
export const END_MS = 180000; // no planned renewal this close to the end

// The setting (GB, 0 = never) as bytes.
export function everyBytes(setting) {
  const gb = setting === undefined || setting === null || setting === '' ? DEFAULT_GB : Number(setting);
  return gb > 0 ? gb * GB : 0;
}

// The file's size in bytes, as the add-on gave it: behaviorHints.videoSize, else "6.2 GB" (or MB,
// TB, GiB...) in its name or description. 0 when it doesn't say.
export function fileBytes(stream) {
  const hinted = stream && stream.behaviorHints && Number(stream.behaviorHints.videoSize);
  if (hinted > 0) return hinted;
  const text = stream ? (stream.title || '') + '\n' + (stream.description || '') + '\n' + (stream.name || '') : '';
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(TB|TiB|GB|GiB|MB|MiB)\b/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(',', '.'));
  const unit = m[2].charAt(0).toUpperCase();
  return Math.round(n * (unit === 'T' ? 1024 * GB : unit === 'G' ? GB : 1024 * 1024));
}

// Bytes per second of video, or 0 when the size or the length isn't known.
export function rate(size, duration) {
  return size > 0 && duration > 0 && isFinite(duration) ? size / duration : 0;
}

// Renew the connection now? carried: bytes it has brought so far; every: the setting in bytes.
// when: 'playing'; 'paused' (the viewer paused, at least PAUSE_MS ago); 'stall' (a counted stall).
export function renewNow(carried, every, when) {
  if (!every || !(carried > 0)) return false;
  if (when === 'stall') return carried >= every * STALL_SHARE;
  if (when === 'paused') return carried >= every * PAUSE_SHARE;
  return carried >= every;
}

// How much of the video the current connection has brought in, in seconds of video. Each stretch
// of the film is counted once: after a reopen the TV loads again what it held (often from its own
// cache), and only what lies past that counts for the new connection.
export function Tally() {
  let from = null; // the stretch the playhead is in: [from, reach], reach the furthest point loaded
  let reach = null;
  let secs = 0;
  let before = 0; // seconds brought by the earlier connections, for the diagnostics screen
  let renewed = 0;
  return {
    // A new connection (a reopen): counting starts again. planned: opened by renewNow().
    opened: (planned) => {
      before += secs;
      secs = 0;
      if (planned) renewed++;
    },
    // pos: the playhead; loadedTo: the end of what the TV holds from the playhead on (null when the
    // TV doesn't say: the playhead is used, a little behind the truth).
    tick: (pos, loadedTo) => {
      const end = Math.max(pos, loadedTo || 0);
      // A seek out of the stretch: the TV asks for the file from there. Count from there on.
      if (reach === null || pos < from - 2 || pos > reach + 2) {
        from = pos;
        reach = end;
        return;
      }
      if (end > reach) {
        secs += end - reach;
        reach = end;
      }
    },
    seconds: () => secs,
    summary: () => ({ seconds: secs, allSeconds: before + secs, renewed: renewed }),
  };
}
