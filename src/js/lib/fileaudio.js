// The film's audio tracks, read from the file itself, and an address that plays one of them.
//
// The TV's player lists a file's audio tracks and accepts a change of track, but on many files the
// sound stays on the first one. The app's helper on the TV (service/filetracks.cjs) reads the
// tracks from the start of the file, and gives the player the same file with the wanted one put first.
import { getJSON } from './http.js';
import * as relay from './relay.js';
import * as lang from './lang.js';
import { isTizen } from './platform.js';
import { audioFormat } from './trackselect.js';

const ANSWER_MS = 30000;

let last = 'not asked'; // for Settings → Playback diagnostics

// What the helper said about the film: { id, audio: [{ lang, title, format, channels, isDefault,
// mute }], stream }, or null when there is no helper, or it can't read this file (HLS...). mute: a
// format Samsung TVs don't decode. stream: the helper can read the film ahead (lib/steady.js); it can
// do that with some files whose tracks it can't read (AVI...), and `audio` is empty then.
// subs: the subtitle tracks it can leave out for the TV's player.
export function read(url) {
  return relay.ready().then(() => {
    if (!relay.hasAudio()) {
      last = relay.missing() ? 'no helper' : 'older helper: restart the TV';
      return null;
    }
    return getJSON(relay.HELPER + '/api/tracks?u=' + encodeURIComponent(url), { timeout: ANSWER_MS, quiet: true }).then(
      (file) => {
        if (!file || !file.id || !file.audio) {
          last = 'not readable: ' + ((file && file.error) || 'no answer');
          return null;
        }
        last = file.kind ? file.kind + ', ' + file.audio.length + ' audio' : 'not readable: ' + file.error;
        return { id: file.id, audio: file.audio.map(describe), stream: !!file.stream, subs: file.subs || 0 };
      },
      () => {
        last = 'the helper gave no answer';
        return null;
      }
    );
  });
}

function describe(tr) {
  const format = audioFormat(tr.codec);
  return {
    lang: lang.ofTrack(tr.lang, tr.title),
    title: tr.title || '',
    format: format,
    channels: tr.channels || 0,
    isDefault: !!tr.isDefault,
    mute: isTizen() && /^(DTS|TrueHD)$/.test(format),
  };
}

// The film with audio track `index` put first. The name at the end is for players that look at it.
export function address(file, index) {
  return relay.HELPER + '/api/play/' + file.id + '/' + index + '/video.mkv';
}

// The film read ahead by the helper, with audio track `index` put first (null: the file as it is).
// bare: without its subtitle tracks, which the TV's player never shows but may choke on.
export function steadyAddress(file, index, bare) {
  return relay.HELPER + '/api/stream/' + file.id + '/' + (index === null ? 'all' : index) + (bare ? '-bare' : '') + '/video.mkv';
}

// How the reading ahead goes; also tells the helper the film's length (s), to know what the film
// needs per second. null: no answer.
export function steadyStatus(file, seconds) {
  const secs = seconds > 0 && isFinite(seconds) ? Math.round(seconds) : 0;
  return getJSON(relay.HELPER + '/api/stream?id=' + file.id + '&secs=' + secs, { timeout: 3000, quiet: true }).catch(() => null);
}

// The helper on this TV is a copy from before it could do this: a restart of the TV loads the new one.
export function needsRestart() {
  return isTizen() && !relay.missing() && !relay.hasOrder();
}

// This kind of device has a helper at all.
export function expected() {
  return relay.expected();
}

// Nobody answers for the helper, or only a copy too old to read films: a restart of the TV brings it.
export function unreachable() {
  return relay.missing() || !relay.hasStream();
}

// The helper can put a track first.
export function canOrder() {
  return relay.hasOrder();
}

export function status() {
  return last;
}
