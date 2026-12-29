// What this TV's web engine exposes, to decide how embedded audio/subtitle tracks can be reached
// (Settings → Playback diagnostics, and the remote log). Read-only: it changes nothing in playback.
import { log } from './log.js';
import * as store from './store.js';
import * as asscanvas from './asscanvas.js';

// Rows are { label, sub } so they fit a menu line on the TV (long lines are cut off there).
let lastMedia = null; // rows about the last video played
// How the streams of the last videos held up (stalls, reconnects), kept by the player and on the TV:
// newest first, [{ at, title, size, rows }]. So a bad evening can still be looked at the next day.
const KEEP = 4;
const SAVE_MS = 60000;
let streams = null;
let savedAt = 0;
let current = null; // the video being played, among them

function kept() {
  return streams || (streams = store.getShared('lastStreams', []) || []);
}

function yn(x) {
  return x ? 'yes' : 'no';
}

export function environment() {
  const ua = navigator.userAgent || '';
  // Samsung TVs give the bare number: "... 94.0.4606.31/7.0 TV Safari/537.36".
  const chrome = (ua.match(/Chrom(?:e|ium)\/(\d+)/) || ua.match(/ (\d+)\.\d+\.\d+\.\d+\/[\d.]+ TV Safari/) || [])[1] || '?';
  let tizenVersion = '';
  try {
    tizenVersion = window.tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version');
  } catch (e) {
    /* not a Tizen app context */
  }
  let webgl2 = false;
  try {
    webgl2 = !!document.createElement('canvas').getContext('webgl2');
  } catch (e) {
    /* no WebGL2 */
  }
  const w = window.webapis;
  return [
    { label: 'Chromium ' + chrome + (tizenVersion ? ' · Tizen ' + tizenVersion : '') },
    { label: 'tizen: ' + yn(window.tizen) + ' · webapis: ' + yn(w) + ' · avplay: ' + yn(w && w.avplay) },
    { label: 'WebAssembly: ' + yn(typeof WebAssembly === 'object') + ' · WebGL2: ' + yn(webgl2), sub: 'OffscreenCanvas: ' + yn(typeof OffscreenCanvas === 'function') },
    { label: 'Styled ASS: ' + asscanvas.status() },
  ];
}

// Samsung's product APIs (webapis.avplay among them) come from a script the TV serves to packaged
// apps. Under TizenBrew the page is not packaged, so this asks for it and reports whether it came.
function loadWebapis() {
  if (window.webapis) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => resolve(!!window.webapis);
    const s = document.createElement('script');
    s.src = '$WEBAPIS/webapis/webapis.js';
    s.onload = s.onerror = done;
    setTimeout(done, 4000);
    document.head.appendChild(s);
  });
}

function trackRows(videoEl, name) {
  const tracks = videoEl[name];
  if (!tracks) return [{ label: name + ': not exposed' }];
  const out = [{ label: name + ': ' + tracks.length }];
  for (let i = 0; i < tracks.length && i < 12; i++) {
    const tr = tracks[i];
    const state = name === 'audioTracks' ? (tr.enabled ? 'on' : 'off') : tr.mode + (tr.cues ? ' · ' + tr.cues.length + ' cues' : '');
    out.push({ label: '#' + i + ' ' + ([tr.language, tr.label].filter(Boolean).join(' · ') || '(no language or title)'), sub: [tr.kind, state].filter(Boolean).join(' · ') });
  }
  return out;
}

// Called once a video has been playing for a few seconds (tracks appear after the start).
// Only the file extension is kept from the address: stream links carry account keys.
export function media(videoEl) {
  const ext = (String(videoEl.currentSrc || '').split(/[?#]/)[0].match(/\.([a-z0-9]{2,4})$/i) || [])[1] || '?';
  lastMedia = [{ label: 'video: ' + videoEl.videoWidth + 'x' + videoEl.videoHeight + ' · .' + ext }]
    .concat(trackRows(videoEl, 'audioTracks'))
    .concat(trackRows(videoEl, 'textTracks'));
  log.info(
    'Diagnóstico',
    environment()
      .concat(lastMedia)
      .map((r) => r.label + (r.sub ? ' (' + r.sub + ')' : ''))
      .join(' ; ')
  );
}

// The player's record of a video's stream, while it plays: how often it ran out of data and what was
// done. about: { title, size (bytes, 0 unknown) }.
export function stream(rows, about) {
  const list = kept();
  if (!current || current.title !== about.title || current.size !== about.size) {
    current = { title: about.title, size: about.size };
    list.unshift(current);
    list.length = Math.min(list.length, KEEP);
    savedAt = 0;
  }
  current.at = Date.now();
  current.rows = rows;
  if (Date.now() - savedAt >= SAVE_MS) save();
}

// The video was closed.
export function streamOver() {
  if (current) save();
  current = null;
}

function save() {
  savedAt = Date.now();
  store.setShared('lastStreams', kept());
}

function about(s) {
  const d = new Date(s.at);
  const two = (n) => ('0' + n).slice(-2);
  return s.title + (s.size ? ' · ' + (s.size / 1073741824).toFixed(1) + ' GB' : '') + ' · ' + d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
}

// The last video in full; of those before it, what tells a good stream from a bad one.
function streamRows() {
  const list = kept();
  if (!list.length) return null;
  const line = (s, start) => ((s.rows || []).filter((r) => r.label.indexOf(start) === 0)[0] || { label: '' }).label;
  const earlier = list.slice(1).reduce((out, s) => out.concat({ label: about(s), sub: ['Stalls:', 'Read ahead:', 'Ran out of film:'].map((x) => line(s, x)).filter(Boolean).join(' · ') }, (s.rows || []).filter((r) => /^(Stop at |Done about it|Subtitle tracks)/.test(r.label))), []);
  return [{ label: about(list[0]) }].concat(list[0].rows || [], earlier.length ? [{ label: 'Before that:' }].concat(earlier) : []);
}

// Rows for the Settings screen; media is null until a video has played in this session, stream until one has
// played on this TV.
export function report() {
  return loadWebapis().then(() => ({ environment: environment(), media: lastMedia, stream: streamRows() }));
}
