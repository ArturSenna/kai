// The film's audio tracks, read from the file itself, and an address that plays one of them.
//
// The TV's player lists a file's audio tracks and accepts a change of track, but on many files the
// sound stays on the first one. The app's helper on the TV (service/filetracks.cjs) reads the
// tracks from the start of the file, and gives the player the same file with only the wanted one.
import { getJSON } from './http.js';
import * as relay from './relay.js';
import * as lang from './lang.js';
import { isTizen } from './platform.js';
import { audioFormat } from './trackselect.js';

const ANSWER_MS = 30000;

let last = 'not asked'; // for Settings → Playback diagnostics

// What the helper said about the film: { id, audio: [{ lang, title, format, channels, isDefault,
// mute }] }, or null when there is no helper, or it can't read this file (HLS, AVI...). mute: a format
// Samsung TVs don't decode.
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
        last = file.kind + ', ' + file.audio.length + ' audio';
        return { id: file.id, audio: file.audio.map(describe) };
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

// The film with only audio track `index`. The name at the end is for players that look at it.
export function address(file, index) {
  return relay.HELPER + '/api/play/' + file.id + '/' + index + '/video.mkv';
}

// The helper on this TV is a copy from before it could do this: a restart of the TV loads the new one.
export function needsRestart() {
  return isTizen() && !relay.missing() && !relay.hasAudio();
}

export function status() {
  return last;
}
