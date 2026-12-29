// Player: <video> nativo da TV (decodificação por hardware), legendas próprias, faixas via Luna.
import { h, clear } from '../lib/dom.js';
import * as nav from '../lib/nav.js';
import { KEY } from '../lib/nav.js';
import { luna, hasLuna, closeHeavyBackgroundApps } from '../lib/luna.js';
import * as subs from '../lib/subs.js';
import * as substyle from '../lib/substyle.js';
import * as store from '../lib/store.js';
import { log } from '../lib/log.js';
import * as livetrace from '../lib/livetrace.js';
import * as server from '../api/server.js';
import * as addons from '../api/addons.js';
import * as stremio from '../api/stremio.js';
import * as skip from '../api/skip.js';
import { menu, toast, fmtTime, timeHM } from '../ui.js';
import * as router from '../router.js';
import { sortedVideos, openDetails } from './details.js';
import { nextAfter } from '../lib/episodes.js';
import { t, epLabel } from '../lib/i18n.js';
import * as watched from '../lib/watched.js';
import * as phone from '../lib/phone.js';
import * as lang from '../lib/lang.js';
import * as probe from '../lib/probe.js';
import * as trackselect from '../lib/trackselect.js';
import * as asscanvas from '../lib/asscanvas.js';
import * as streamwatch from '../lib/streamwatch.js';
import * as renew from '../lib/streamrenew.js';
import * as synccheck from '../lib/synccheck.js';
import * as audiodecode from '../lib/audiodecode.js';
import * as pcread from '../lib/pcread.js';
import * as fileaudio from '../lib/fileaudio.js';
import * as steady from '../lib/steady.js';
import * as trials from '../lib/tvtrials.js';
import { fileIdent as identOf } from '../lib/sourcesubs.js';
import * as filememory from '../lib/filememory.js';
import { langName, signed, syncLabel } from '../lib/sublabels.js';
import { isTizen } from '../lib/platform.js';

const HIDE_MS = 5000;
const SAVE_MS = 15000;
// The TV's own switch of audio track is ignored early on, and then taken for done (see tvSwitch).
const TV_SWITCH_AFTER_MS = 2500;
const TV_SWITCH_STEP_MS = 800;

// opts: { meta, video, stream, streams, startTime, isSeries, fallbacks, subtitle }
// subtitle: picked in the source list's sync test before playing, null for the automatic pick:
//   { kind: 'addon', key, lang, addon } or { kind: 'embedded', index, lang }
export function openPlayer(opts) {
  router.push(PlayerView(opts));
}

function PlayerView(opts) {
  const meta = opts.meta;
  let video = opts.video;
  let stream = opts.stream;
  const settings = store.settings();

  const videoEl = h('video', { preload: 'auto' });
  const subsEl = h('div.subs');
  const subLoadEl = h('div.p-subload', null, h('span', { text: t('Carregando legenda...') }));
  const titleEl = h('div.p-title');
  const clockEl = h('div.p-clock');
  const posEl = h('div.pos');
  const bufEl = h('div.buf');
  const knobEl = h('div.knob');
  const seekLabel = h('div.seek-label');
  const bar = h('div.p-bar', { focusable: true, onSelect: () => togglePlay() }, [bufEl, posEl, knobEl, seekLabel]);
  const curTimeEl = h('span');
  const durEl = h('span');
  const playBtn = h('div.btn', { focusable: true, onSelect: () => togglePlay() });
  const audioBtn = h('div.btn', { focusable: true, html: '<span class="ico">♫</span>' + t('Áudio'), onSelect: () => audioMenu() });
  const subsBtn = h('div.btn', { focusable: true, html: '<span class="ico">≡</span>' + t('Legendas'), onSelect: () => subsMenu() });
  const srcBtn = h('div.btn', { focusable: true, html: '<span class="ico">⇄</span>' + t('Fontes'), onSelect: () => sourcesMenu() });
  const nextBtn = h('div.btn', { focusable: true, html: '<span class="ico">⏭</span>' + t('Próximo'), onSelect: () => playNext() });
  const buttons = h('div.p-buttons', { 'data-group': '' }, [playBtn, audioBtn, subsBtn, srcBtn, nextBtn]);
  const spinner = h('div.p-center', null, h('div.spinner'));
  const msgEl = h('div.p-msg');
  const skipFill = h('i');
  const skipBtn = h('div.btn', { focusable: true, onSelect: () => doSkip() });
  const skipBox = h('div.p-skip', null, [skipBtn, h('div.bar', null, skipFill)]);
  const overlay = h('div.p-overlay', null, [
    h('div.p-top', null, [titleEl, clockEl]),
    h('div.p-bottom', null, [bar, h('div.p-times', null, [curTimeEl, h('div.spacer'), durEl]), buttons]),
  ]);
  // "Up next": a countdown card near the end of an episode.
  const upNextTitle = h('div.un-title');
  const upNextCount = h('div.un-count');
  const upNextPlay = h('div.btn.primary', { focusable: true, onSelect: () => upNextGo() }, [h('span.ico', { text: '▶' }), t('Assistir agora')]);
  const upNextCancel = h('div.btn', { focusable: true, onSelect: () => upNextStop(true) }, t('Cancelar'));
  const upNextBox = h('div.p-upnext', null, [
    h('div.un-label', { text: t('A seguir') }),
    upNextTitle,
    upNextCount,
    h('div.un-buttons', { 'data-group': '' }, [upNextPlay, upNextCancel]),
  ]);
  const el = h('div.view.player', null, [videoEl, subsEl, subLoadEl, overlay, skipBox, upNextBox, spinner, msgEl]);

  const renderer = subs.Renderer(subsEl);
  substyle.apply(subsEl, settings);

  let alive = true;
  let controlsOn = false;
  let hideTimer = null;
  let ticker = null;
  let ticks = 0;
  let saveTimer = null;
  let watchTimer = null;
  let statusTimer = null;
  let live = null; // the second-by-second record for the PC, while the remote log is on
  let mediaUrl = '';
  let viaServer = false;
  let lastTick = 0;
  let watchedDelta = 0;
  let pendingStart = opts.startTime || 0;
  let seekTarget = null;
  let seekCommitTimer = null;
  let seekRepeats = 0;
  let embedded = null; // { audio: [], subs: [] } do servidor
  let addonSubs = null;
  let currentSub = { kind: 'off' };
  let currentAudio = null;
  let triedTranscode = false;
  let fileAudio = null; // the file's audio tracks, read by the TV's helper (lib/fileaudio.js)
  let fileAudioAsked = null;
  let helperFile = null; // the film as the helper knows it, also when its tracks can't be read
  let fed = false; // the TV was given the film read ahead by the helper (lib/steady.js)
  let refused = []; // what the TV refused of this video: [{ kind, how, asked }] (lib/tvtrials.js)
  let steadyOff = false; // ...which the TV turned down for this video
  let bare = false; // ...without the file's subtitle tracks
  let bareRefused = false;
  let steadyRestUntil = 0; // ...or is left alone until then: next to nothing came in through it
  let trackRestUntil = 0; // the same for the stream with the audio track put first
  let toldOff = false; // the viewer was told that this video isn't read ahead
  let steadyState = null; // the helper's last word on how that goes
  let steadyJudge = steady.Judge();
  let ownTrack = null; // the audio track put first in the stream the TV was given; null = the file as it is
  let trackRefused = false; // the TV wouldn't play such a stream of this file
  let helperTimer = null;
  let helperRetried = 0; // when a one-track stream that broke while playing was last opened again
  let audioByHand = false; // picked from the menu for this video: the automatic pick stays out of it
  let openings = 0; // counts them: a reopen under way gives way to a newer one

  const seriesInfo = () => (opts.isSeries ? { season: video.season, episode: video.episode } : null);

  function setTitle() {
    clear(titleEl);
    titleEl.appendChild(document.createTextNode(meta.name || ''));
    if (opts.isSeries) titleEl.appendChild(h('small', { text: epLabel(video.season, video.episode) + ' · ' + (video.name || video.title || '') }));
    nextBtn.style.display = opts.isSeries && nextVideo() ? '' : 'none';
  }

  function nextVideo() {
    return opts.isSeries ? nextAfter(sortedVideos(meta), video.id, Date.now()) : null;
  }

  // ---------- Carregamento ----------
  let changing = false; // `video` and `stream` are the next ones already, the TV still has the last one

  function start() {
    changing = true;
    videoEl.pause();
    setTitle();
    showSpinner(true);
    message('');
    embedded = null;
    tracksPromise = null;
    addonSubs = null;
    renderer.clear();
    currentSub = { kind: 'off' };
    asscanvas.stop();
    currentAudio = null;
    fileAudio = null;
    fileAudioAsked = null;
    helperFile = null;
    fed = false;
    refused = [];
    bare = false;
    bareRefused = false;
    acts = [];
    steadyOff = false;
    steadyRestUntil = 0;
    trackRestUntil = 0;
    toldOff = false;
    steadyState = null;
    steadyJudge = steady.Judge();
    ownTrack = null;
    trackRefused = false;
    helperRetried = 0;
    audioByHand = false;
    tvSwitches++; // a switch still under way is for the video before
    tvAsked = '';
    clearInterval(helperTimer);
    audioAfterReopen = null;
    const opening = ++openings;
    autoSub = { order: Infinity, tries: 0, forcedOnly: '' };
    failedSubs = {};
    stopEmbLoaders();
    resetSyncCheck();
    pendingEmbedded = null;
    preloadIndex = null;
    embeddedAuto = false;
    watch = streamwatch.Watch();
    tally = renew.Tally();
    pausedSince = 0;
    holdPaused = false;
    ahead = { n: 0, sum: 0, min: Infinity, max: 0 };
    stops = [];
    endHold(false);
    begun = null;
    toldSlow = false;
    segments = [];
    segmentsLoaded = false;
    if (typeof upNextStop === 'function') upNextStop(false);
    upNextCancelled = false;
    nativeOffDone = false;
    hideSkip();
    server
      .toPlayable(stream, seriesInfo())
      .then((res) => {
        if (!alive || opening !== openings) return null;
        mediaUrl = res.url;
        viaServer = res.viaServer;
        return addressToOpen();
      })
      .then((src) => {
        if (!alive || !src || opening !== openings) return;
        log.info('Tocando', mediaUrl);
        // Só src + autoplay, como o player oficial do Stremio no webOS: load()/play() extras
        // faziam a TV abrir o stream duas vezes.
        hasPlayed = false;
        videoEl.autoplay = true;
        videoEl.src = src;
        changing = false;
        watchHelper();
        freeBackgroundMemory();
        loadSubtitles();
        readEmbedded();
      })
      .catch((e) => fail(e.message));
  }

  let tracksPromise = null;
  function loadEmbeddedTracks() {
    if (!server.isAvailable()) return Promise.resolve(null);
    if (!tracksPromise) {
      const forUrl = mediaUrl;
      tracksPromise = server
        .tracks(mediaUrl)
        .then((tracks) => {
          if (!alive || !tracks || forUrl !== mediaUrl) return null;
          embedded = tracks;
          log.info('Faixas embutidas', JSON.stringify(tracks));
          return tracks;
        })
        .catch(() => {
          tracksPromise = null;
          return null;
        });
    }
    return tracksPromise;
  }

  function loadSubtitles() {
    const forVideo = video;
    addonSubs = null;
    addons
      .fetchSubtitles(meta.type, video.id, {}, (list) => {
        if (!alive || forVideo !== video) return;
        addonSubs = (addonSubs || []).concat(list);
        autoPick();
      })
      .catch(() => {
        if (!addonSubs) addonSubs = [];
      })
      .then(() => {
        if (alive && forVideo === video && !addonSubs) addonSubs = [];
      });
  }

  // Seleção automática no estilo do Smart Track Selector do Kai (versão leve).
  // Legenda: prefere a dos addons (arquivo pequeno à parte, não mexe no vídeo). Faixas embutidas
  // só são lidas se o usuário pediu um áudio preferido, e só depois de o vídeo estar rodando.
  // Languages are compared by what they mean, not how the source spells them (lib/lang.js):
  // "pob", "pt-BR" and "Portuguese (Brazil)" are one language, ahead of generic Portuguese.
  // Which track wins is decided in lib/trackselect.js (the Smart Track Selector).
  let autoDone = { sub: false, audio: false };
  let autoSub = { order: Infinity, tries: 0, forcedOnly: '' }; // the automatic pick so far, for this video
  let failedSubs = {}; // subtitles that wouldn't download, came empty or the server couldn't read
  let embeddedAuto = false; // the file's own tracks were read at the start, for the automatic pick
  let preloadIndex = null; // the file's track in the wanted language: always fetched in the background
  let handPick = opts.subtitle || null; // picked in the source list's sync test: comes on as soon as it is listed
  const AUTO_SUB_TRIES = 4;

  function subKey(s) {
    return s.id || s.url;
  }

  // What was picked by hand is remembered per title (series or film) and comes back on the next
  // episodes. Subtitles: { lang: canonical code or 'off', addon: who provided it }. Audio: the code.
  const SUB_CHOICES = 'subChoices';
  const AUDIO_CHOICES = 'audioChoices';

  function savedFor(key) {
    return (store.get(key, {}) || {})[meta.id] || null;
  }

  function rememberFor(key, value) {
    if (meta.id === 'dev') return;
    const all = store.get(key, {}) || {};
    delete all[meta.id];
    all[meta.id] = value;
    const keys = Object.keys(all);
    if (keys.length > 200) delete all[keys[0]]; // oldest first (insertion order)
    store.set(key, all);
  }

  function savedChoice() {
    return savedFor(SUB_CHOICES);
  }

  function rememberChoice(choice) {
    if (choice.lang && choice.lang !== 'und') rememberFor(SUB_CHOICES, choice);
  }

  // ---- Audio ----
  // Samsung's player lists the tracks and accepts a change, but on many files the sound stays on the
  // first one. So the helper on the TV reads the tracks from the file, and to change the TV is
  // given the file with the wanted track put first (lib/fileaudio.js). The TV's own switch (tvSwitch)
  // is what is left when the helper can't: an older copy of it, a stream that isn't an MKV or MP4, or
  // a TV that refuses the changed file.
  const FILE_WAIT_MS = 8000; // how long the start of a video waits for the helper to read the file's header

  function readFileAudio() {
    if (!fileAudioAsked) {
      const forUrl = mediaUrl;
      fileAudioAsked = fileaudio.read(mediaUrl).then((file) => {
        if (!alive || forUrl !== mediaUrl) return null;
        helperFile = file;
        fileAudio = file && file.audio.length ? file : null;
        if (!file) fileAudioAsked = null; // the helper may only be starting: asked again next time
        return fileAudio;
      });
    }
    return fileAudioAsked;
  }

  function canGiveTrack() {
    return !!fileAudio && !triedTranscode && !trackRefused && Date.now() >= trackRestUntil && fileaudio.canOrder() && worthTrying('track');
  }

  // What to open for audio track `index`, noting it as the one playing.
  function openTrack(index) {
    currentAudio = index;
    ownTrack = trackselect.needsOwnStream(fileAudio.audio, index) ? index : null;
    return addressNow();
  }

  function worthTrying(kind) {
    return trials.worthTrying(store.get(trials.KEY, {}), kind, Date.now());
  }

  function noteTrial(kind, played) {
    store.set(trials.KEY, trials.after(store.get(trials.KEY, {}), kind, played, Date.now()));
  }

  // Not for what comes through the PC: that is on the home network already, and a torrent downloads
  // in the order it is read.
  function maySteady() {
    return steadyFits() && !steadyOff && Date.now() >= steadyRestUntil && worthTrying('all') && store.settings().steadyStream !== false;
  }

  function steadyFits() {
    return !viaServer && !triedTranscode && !!mediaUrl && steady.eligible(mediaUrl);
  }

  // Why the video isn't being read ahead, '' when it is, or when that isn't meant for it.
  function whyNotSteady() {
    if (fed || !steadyFits() || !fileaudio.expected()) return '';
    if (store.settings().steadyStream === false) return 'user';
    if (steadyOff || !worthTrying('all')) return 'tv';
    if (Date.now() < steadyRestUntil) return 'host';
    if (!helperFile) return fileaudio.unreachable() ? 'helper' : 'late';
    return helperFile.stream ? 'late' : 'file';
  }

  // The address that plays the film as it is wanted now: read ahead when the helper can, with the
  // audio track picked.
  function addressNow() {
    fed = !!helperFile && helperFile.stream && maySteady();
    bare = fed && helperFile.subs > 0 && !bareRefused && worthTrying('bare');
    if (fed) return fileaudio.steadyAddress(helperFile, ownTrack, bare);
    return ownTrack === null ? mediaUrl : fileaudio.address(fileAudio, ownTrack);
  }

  // Before a video opens, the helper reads the start of the file: to read it ahead, and, with a
  // language to look for, so that it starts in that language instead of changing to it.
  function addressToOpen() {
    if (!wantedAudio().length && !maySteady()) return Promise.resolve(mediaUrl);
    const patience = new Promise((resolve) => setTimeout(resolve, FILE_WAIT_MS));
    return Promise.race([readFileAudio(), patience]).then(() => {
      if (!fileAudio || !wantedAudio().length) return addressNow();
      autoDone.audio = true;
      const idx = fileAudio.audio.length > 1 ? trackselect.pickAudio(fileAudio.audio, wantedAudio()) : -1;
      if (idx < 0) return addressNow();
      if (!canGiveTrack()) {
        // The TV is asked once the video plays.
        audioAfterReopen = trackselect.needsOwnStream(fileAudio.audio, idx) ? idx : null;
        currentAudio = idx;
        return addressNow();
      }
      log.info('Áudio automático: faixa ' + idx + ' (' + fileAudio.audio[idx].lang + ')');
      return openTrack(idx);
    });
  }

  // The TV plays what the helper gives it, not the link itself.
  function throughHelper() {
    return ownTrack !== null || fed;
  }

  // The TV turned the helper's stream down. how: what it did, for the diagnostics. One step back at a
  // time: with the subtitle tracks left in, then without the change to the audio tracks (the TV's own
  // switch does that then), then the plain link.
  function refuseHelper(how, detail) {
    const kind = bare ? 'bare' : ownTrack !== null ? 'track' : 'all';
    log.warn('A TV não abriu o vídeo pelo ajudante (' + kind + '): ' + how);
    const entry = { kind: kind, how: how, asked: '', detail: detail || '' };
    refused.push(entry);
    if (fed && steadyState) entry.asked = 'asked the helper ' + steadyState.asked + ' times, took ' + Math.round(steadyState.taken / 1024) + ' KB';
    if (kind === 'bare') bareRefused = true;
    else {
      if (kind === 'track') trackRefused = true;
      else steadyOff = true;
      ownTrack = null;
    }
    reopenAt(whereNow());
  }

  // Next to nothing comes in through the helper, which isn't the TV's doing: the plain link for a while.
  function restHelper(pos, why) {
    acted('plain link (' + why + ')', pos);
    log.warn('Leitura adiantada: sem dados do servidor do vídeo; link direto por ' + steady.REST_MS / 60000 + ' min');
    if (!fed) {
      // Only passed on by the helper, for its audio track: the TV is asked for the track instead.
      trackRefused = true;
      ownTrack = null;
    } else {
      steadyRestUntil = Date.now() + steady.REST_MS;
      if (!hasPlayed && ownTrack !== null) {
        trackRestUntil = steadyRestUntil; // it never got to play: the same here
        ownTrack = null;
      }
    }
    noteStream();
    reopenAt(pos);
  }

  // The video is short of data and could be read ahead, but isn't: the helper had no answer in time at
  // the start, or its rest is over. The picture is standing still anyway.
  function backToSteady() {
    if (fed || !maySteady()) return false;
    if (!helperFile) {
      readFileAudio(); // known by the next time
      return false;
    }
    if (!helperFile.stream) return false;
    const src = currentAudio !== null && canGiveTrack() && fileAudio.audio[currentAudio] ? openTrack(currentAudio) : addressNow();
    if (!fed) return false;
    log.info('Leitura adiantada: de volta');
    reopenAt(videoEl.currentTime, { src: src });
    return true;
  }

  // Who is behind a helper's stream that doesn't start: lib/steady.js fault(). otherwise: the answer for a
  // stream the helper only passes on, about which it keeps no record.
  function whoseFault(otherwise) {
    return fed ? askSteady().then(() => steady.fault(steadyState)) : Promise.resolve(otherwise);
  }

  const HEADER_MS = 15000; // the helper has the film's header at hand: a TV that wants it has it by then
  const DATA_MS = 25000;

  function watchHelper() {
    clearInterval(helperTimer);
    if (!throughHelper()) return;
    const opened = Date.now();
    const opening = openings;
    const waiting = () => alive && opening === openings && throughHelper();
    let asked = false;
    helperTimer = setInterval(() => {
      if (!waiting() || videoEl.readyState >= 3) return clearInterval(helperTimer);
      const waited = Date.now() - opened;
      if (waited >= DATA_MS) {
        clearInterval(helperTimer);
        restHelper(whereNow(), 'no picture in ' + DATA_MS / 1000 + ' s');
      } else if (videoEl.readyState < 1 && waited >= HEADER_MS && !asked) {
        asked = true;
        whoseFault('').then((who) => {
          if (who === 'tv' && waiting() && videoEl.readyState < 1) refuseHelper('no answer in ' + HEADER_MS / 1000 + ' s');
        });
      }
    }, 500);
  }

  // The position to come back to, also while a reopen is still on its way there.
  function whereNow() {
    return pendingStart > 0 ? pendingStart / 1000 + 1 : videoEl.currentTime;
  }

  // again: picked in the menu though it is the one that should be playing already.
  function selectAudio(index, again) {
    if (!canGiveTrack() || !fileAudio.audio[index] || again) return selectEmbeddedAudio(index);
    // Already the right stream for it (what the TV was asked before the file was read doesn't count:
    // it may have gone on with the first track).
    if (trackselect.needsOwnStream(fileAudio.audio, index) ? ownTrack === index : ownTrack === null) {
      if (currentAudio !== null && currentAudio !== index) selectEmbeddedAudio(index);
      return;
    }
    const paused = videoEl.paused && hasPlayed && !hold;
    const src = openTrack(index);
    reopenAt(whereNow(), { src: src, paused: paused, message: t('Áudio: {lang}', { lang: langName(fileAudio.audio[index].lang) }) });
  }

  // The tracks as the file has them, else as the TV's own player lists them (Samsung does), else as
  // the PC server read them.
  function audioTracks() {
    const native = videoEl.audioTracks;
    const out = [];
    if (fileAudio && !triedTranscode) {
      let on = currentAudio;
      // The file as it is: the TV says which one it plays, else it is the first.
      if (on === null && native && native.length === fileAudio.audio.length) for (let i = 0; i < native.length && on === null; i++) if (native[i].enabled) on = i;
      fileAudio.audio.forEach((tr, i) => out.push(Object.assign({}, tr, { active: i === (on || 0) })));
    } else if (native && native.length) {
      // Some files' languages the TV leaves out: the PC server's list has them.
      const named = embedded && embedded.audio.length === native.length ? embedded.audio : [];
      for (let i = 0; i < native.length; i++) {
        const other = named[i] || {};
        const title = native[i].label || other.label || '';
        let code = lang.ofTrack(native[i].language, title);
        if (!code || code === 'und') code = lang.ofTrack(other.lang, title);
        out.push({ lang: code, title: title, active: !!native[i].enabled });
      }
    } else if (embedded && embedded.audio.length) {
      embedded.audio.forEach((tr, i) =>
        out.push({ lang: lang.ofTrack(tr.lang, tr.label), title: tr.label || '', format: tr.codec, channels: tr.channels, active: currentAudio === null ? i === 0 : currentAudio === i })
      );
    }
    return out;
  }

  // Most wanted first: the language picked by hand for this title, then the one in Settings.
  function wantedAudio() {
    const choice = savedFor(AUDIO_CHOICES);
    const wanted = lang.prefs(settings.audioLangs);
    return choice ? [choice].concat(wanted.filter((x) => x !== choice)) : wanted;
  }

  // The language being heard, '' while it isn't known.
  function audioLang() {
    const on = audioTracks().find((a) => a.active);
    return on && on.lang !== 'und' ? on.lang : '';
  }

  // For a video that opened before its tracks were known. The TV may list them one at a time, or
  // without their languages: the question stays open until every track has one, or the most wanted
  // language is found.
  function autoPickAudio() {
    const list = audioTracks();
    if (autoDone.audio || !list.length) return;
    const wanted = wantedAudio();
    const idx = trackselect.pickAudio(list, wanted);
    if ((idx >= 0 && list[idx].lang === wanted[0]) || (list.length > 1 && list.every((tr) => tr.lang && tr.lang !== 'und'))) autoDone.audio = true;
    if (idx >= 0 && (!list[idx].active || canGiveTrack())) {
      log.info('Áudio automático: faixa ' + idx + ' (' + list[idx].lang + ')');
      selectAudio(idx);
    }
    autoPick(); // which subtitle is wanted depends on the language being heard
  }

  // The TV lists the tracks a moment after playback starts. While they leave the question open, the
  // helper's list decides when it comes, and the PC server's is read once, 20s in (its probe would
  // compete with a torrent still starting).
  function scheduleAudioPick() {
    const forUrl = mediaUrl;
    const again = () => alive && hasPlayed && forUrl === mediaUrl && autoPickAudio();
    autoPickAudio();
    [1500, 5000].forEach((ms) => setTimeout(again, ms));
    if (!wantedAudio().length || fileAudio) return;
    readFileAudio().then(again);
    // The helper starts a moment after the app: asked once more, and its answer counts over a change
    // the TV itself was asked for in the meantime.
    setTimeout(() => {
      if (!alive || forUrl !== mediaUrl || fileAudio || audioByHand) return;
      readFileAudio().then((file) => {
        if (!file || audioByHand) return;
        autoDone.audio = false;
        again();
      });
    }, 12000);
    setTimeout(() => {
      if (alive && forUrl === mediaUrl && hasPlayed && !autoDone.audio && server.isAvailable()) loadEmbeddedTracks().then(again);
    }, 20000);
  }

  // ---- Subtitles ----
  // Wanted languages, most wanted first: this title's remembered choice, then Settings (first and
  // second choice).
  function wantedSubs() {
    const choice = savedChoice();
    const list = lang.prefs((settings.subtitleLangs || []).concat(settings.subtitleLangs2 || []));
    if (!choice || choice.lang === 'off') return list;
    return [choice.lang].concat(list.filter((x) => x !== choice.lang));
  }

  // The audio is already in the viewer's language (the first choice in Settings): that language,
  // else ''. Then only a forced track is wanted. A subtitle picked by hand for this title wins.
  function nativeAudio() {
    if (settings.subsSkipNative === false || savedChoice()) return '';
    const heard = lang.base(audioLang());
    return heard && lang.prefs(settings.subtitleLangs).map(lang.base).indexOf(heard) >= 0 ? heard : '';
  }

  function subCandidates() {
    // Among an add-on's subtitles in one language, those tested and found in time with this file
    // come first, those found not to follow it last (see "keep time with this file" below).
    const list = (addonSubs || [])
      .filter((s) => !failedSubs[subKey(s)])
      .map((s, i) => ({ source: 'addon', sub: s, lang: lang.canon(s.lang), title: '', i: i }))
      .sort((a, b) => syncRank(a.sub) - syncRank(b.sub) || a.i - b.i);
    if (embedded && embeddedAuto) {
      embedded.subs.forEach((tr, i) => {
        if (failedSubs['embedded:' + i]) return;
        list.push({ source: 'embedded', index: i, lang: lang.ofTrack(tr.lang, tr.label), title: tr.label || '', forced: !!tr.forced, bitmap: /PGS|VOBSUB|DVD/i.test(tr.codec || '') });
      });
    }
    return list;
  }

  function autoPick() {
    pickSubtitle();
    refreshPreload();
  }

  // The subtitle picked before playing, once its source lists it: as if picked from the menu.
  // Until then the automatic pick fills in.
  function applyHandPick() {
    const p = handPick;
    if (p.kind === 'embedded') {
      if (!embedded || !embeddedAuto || !embedded.subs[p.index]) return false;
      handPick = null;
      autoDone.sub = true;
      pendingEmbedded = null;
      rememberChoice({ lang: p.lang, embedded: true });
      selectEmbeddedSub(p.index);
      return true;
    }
    const sub = (addonSubs || []).find((x) => subKey(x) === p.key);
    if (!sub) return false;
    handPick = null;
    autoDone.sub = true;
    pendingEmbedded = null;
    rememberChoice({ lang: lang.canon(sub.lang), addon: sub.addon });
    selectAddonSub(sub);
    return true;
  }

  function pickSubtitle() {
    if (handPick && applyHandPick()) return;
    if (autoDone.sub || !settings.subtitlesAuto || autoSub.tries >= AUTO_SUB_TRIES) return;
    const choice = savedChoice();
    if (choice && choice.lang === 'off') return; // turned off by hand for this title
    const forcedOnly = nativeAudio();
    if (forcedOnly !== autoSub.forcedOnly) {
      // The language being heard just became known, or changed: the earlier pick no longer applies.
      autoSub.forcedOnly = forcedOnly;
      autoSub.order = Infinity;
      pendingEmbedded = null;
      if (currentSub.auto) subsOff();
    }
    const hit = trackselect.pickSub(subCandidates(), { langs: wantedSubs(), preferEmbedded: embeddedFirst(), forcedOnly: forcedOnly });
    // Sources answer one at a time: only a better match than the current pick replaces it
    // (Brazilian Portuguese arriving after generic Portuguese).
    if (!hit || hit.order >= autoSub.order) return;
    autoSub.order = hit.order;
    if (hit.track.source === 'embedded') {
      selectEmbeddedSub(hit.track.index, true);
      return;
    }
    // The remembered language again: the same add-on as last time, when it has it.
    const again =
      choice &&
      hit.rank === 0 &&
      (addonSubs || []).find((s) => !failedSubs[subKey(s)] && s.addon === choice.addon && lang.canon(s.lang) === choice.lang && syncRank(s) <= syncRank(hit.track.sub));
    selectAddonSub(again || hit.track.sub, true);
  }

  // This title's subtitles should come from the file itself: asked for in Settings, or a built-in
  // track was picked by hand on an earlier episode.
  function embeddedFirst() {
    const choice = savedChoice();
    return settings.preferEmbedded === true || !!(choice && choice.embedded);
  }

  // The file's own tracks reach this TV through the PC server. Their list is asked for the moment
  // a stream starts, so the menu has them at once and the automatic pick can use them.
  // Not on LG (its own player shows built-in tracks), and not while a torrent is still
  // downloading: the read would fight the download for the same pieces.
  function readEmbedded() {
    if (hasLuna() || !server.isAvailable()) return;
    const forUrl = mediaUrl;
    server.streamProgress(mediaUrl).then((p) => {
      if (!alive || forUrl !== mediaUrl || (p !== null && p < 0.999)) return;
      loadEmbeddedTracks().then((tracks) => {
        if (!alive || !tracks || forUrl !== mediaUrl) return;
        embeddedAuto = true;
        autoPick();
      });
    });
  }

  // The file's track in the wanted language is always fetched in the background once the video
  // plays, whether or not it is the one on screen: picking it from the menu is then immediate.
  // (It means the PC reads the file alongside the TV for as long as the video plays.)
  function refreshPreload() {
    preloadIndex = null;
    const choice = savedChoice();
    if (embedded && embeddedAuto && settings.subtitlesAuto && !(choice && choice.lang === 'off')) {
      const own = subCandidates().filter((c) => c.source === 'embedded');
      const hit = trackselect.pickSub(own, { langs: wantedSubs(), preferEmbedded: true, forcedOnly: nativeAudio() });
      if (hit && settings.embeddedPreload !== false) preloadIndex = hit.track.index;
    }
    if (preloadIndex !== null && hasPlayed) embLoader(preloadIndex);
    pruneEmbLoaders();
  }

  // ---------- Eventos do vídeo ----------
  videoEl.addEventListener('loadedmetadata', () => {
    if (pendingStart > 0) {
      try {
        videoEl.currentTime = pendingStart / 1000;
        autoResume = !holdPaused; // reopened while the viewer had paused: stays paused
      } catch (e) {
        /* ignore */
      }
      pendingStart = 0;
    }
    holdPaused = false;
    updateTimes();
    loadSegments();
  });
  videoEl.addEventListener('playing', () => {
    if (hold) {
      if (videoEl.paused) return; // said by the TV for the moment before the pause
      endHold(false); // the viewer pressed play: no more waiting
    }
    const first = !hasPlayed;
    if (first) {
      // A start or a reopen: its first seconds are not judged. After a wait for enough film a stop is a stop.
      watch.disrupted(Date.now() - (heldFor === openings ? streamwatch.SETTLE_MS - 2000 : 0));
      playedAt = Date.now();
      if (throughHelper()) noteTrial(ownTrack !== null ? 'track' : 'all', true);
      if (bare) noteTrial('bare', true);
      // Something else of this video plays: it was the stream the TV didn't want, not the film.
      // Of several steps back the last one made the difference; the ones before it may be innocent.
      const last = refused[refused.length - 1];
      if (last && !last.noted) noteTrial(last.kind, false);
      refused.forEach((r) => (r.noted = true));
      if (audioAfterReopen !== null) {
        // The TV is to be asked for the track: a stalled video was reopened (it went back to the file's
        // first one), or it can't be given a stream with the track put first.
        const idx = audioAfterReopen;
        audioAfterReopen = null;
        selectEmbeddedAudio(idx);
      } else scheduleAudioPick();
      if (ownTrack !== null) checkOwnTrack();
      if (fed) askSteady();
      tellSteady();
      // Diagnostics: what the TV exposes for this file (tracks show up a little after the start).
      setTimeout(() => alive && probe.media(videoEl), 6000);
    }
    hasPlayed = true;
    refreshPreload(); // the TV's own connection is up: the PC may start reading too
    if (first && holdStart()) return;
    showSpinner(false);
    message('');
    updatePlayBtn();
    scheduleHide();
  });
  videoEl.addEventListener('pause', () => {
    updatePlayBtn();
    if (hold) return; // only waiting for more film
    showControls();
    saveProgress();
  });
  videoEl.addEventListener('waiting', () => {
    showSpinner(true);
    if (begun && moving() && Date.now() - begun.at < EARLY_MS) begun.stops++;
    if (moving()) onStall(watch.waiting(Date.now(), videoEl.currentTime, pcReading()));
  });
  // autoplay: off when it was opened again during a pause, which it stays in.
  videoEl.addEventListener('canplay', () => {
    if (hold || (!hasPlayed && videoEl.autoplay && holdStart())) return;
    showSpinner(false);
  });
  videoEl.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (!videoEl.paused && lastTick) {
      const d = now - lastTick;
      if (d > 0 && d < 3000) watchedDelta += d;
    }
    lastTick = now;
    renderer.update(videoEl.currentTime);
    if (controlsOn) updateTimes();
    checkUpNext();
  });
  videoEl.addEventListener('ended', () => {
    if (changing || searching) return; // the next one is on its way
    saveProgress();
    watched.record(video.id, 1);
    if (opts.isSeries && nextVideo() && !upNextCancelled) playNext();
    else router.pop();
  });

  // ---------- Now playing on the phone remote ----------
  function sendNowPlaying() {
    const d = videoEl.duration;
    phone.nowPlaying({
      title: meta.name || '',
      episode: opts.isSeries ? epLabel(video.season, video.episode) + (video.name || video.title ? ' · ' + (video.name || video.title) : '') : '',
      poster: meta.poster || '',
      position: Math.floor(videoEl.currentTime || 0),
      duration: d > 0 && isFinite(d) ? Math.floor(d) : 0,
      paused: videoEl.paused,
    });
  }
  phone.onSeek((sec) => {
    if (!alive || !(videoEl.duration > 0)) return;
    videoEl.currentTime = Math.max(0, Math.min(sec, videoEl.duration - 2));
    showControls();
    sendNowPlaying();
  });
  ['play', 'pause', 'seeked', 'loadedmetadata'].forEach((ev) => videoEl.addEventListener(ev, sendNowPlaying));
  const nowTimer = setInterval(() => alive && !videoEl.paused && sendNowPlaying(), 15000);

  // ---------- Up next ----------
  // Starts at the credits (the outro segment, when known) or UP_NEXT_SECONDS before the end.
  const UP_NEXT_SECONDS = 25;
  const UP_NEXT_COUNT = 10;
  let upNextTimer = null;
  let upNextLeft = 0;
  let upNextCancelled = false;

  function upNextStart() {
    const outro = segments.find((s) => s.type === 'outro');
    const d = videoEl.duration;
    return outro ? outro.start : d - UP_NEXT_SECONDS;
  }

  function checkUpNext() {
    if (upNextTimer || upNextCancelled || !opts.isSeries || seekTarget !== null || videoEl.paused) return;
    const d = videoEl.duration;
    const nv = nextVideo();
    if (!nv || !(d > 300) || !isFinite(d) || videoEl.currentTime < upNextStart()) return;
    hideSkip();
    upNextTitle.textContent = epLabel(nv.season, nv.episode) + (nv.name || nv.title ? ' · ' + (nv.name || nv.title) : '');
    upNextLeft = UP_NEXT_COUNT;
    upNextCount.textContent = t('Começa em {n}s', { n: upNextLeft });
    upNextBox.classList.add('show');
    nav.focus(upNextPlay, { noScroll: true });
    upNextTimer = setInterval(() => {
      upNextLeft--;
      upNextCount.textContent = t('Começa em {n}s', { n: upNextLeft });
      if (upNextLeft <= 0) upNextGo();
    }, 1000);
  }

  function upNextStop(cancelled) {
    clearInterval(upNextTimer);
    upNextTimer = null;
    upNextBox.classList.remove('show');
    if (cancelled) {
      upNextCancelled = true;
      nav.focus(bar, { noScroll: true });
    }
  }

  function upNextGo() {
    upNextStop(false);
    watched.record(video.id, 1); // reached the credits
    upNextCancelled = false;
    playNext();
  }

  // ---------- Subtitle sync shortcut ----------
  // Channel up/down (or yellow/blue, or the phone remote) move add-on subtitles by SUB_STEP
  // seconds while playing; the value is remembered per episode/film.
  const SUB_STEP = 0.25;
  const SUB_DELAYS = 'subDelays';

  function savedDelay() {
    return (store.get(SUB_DELAYS, {}) || {})[video.id] || 0;
  }

  function rememberDelay(v) {
    const all = store.get(SUB_DELAYS, {}) || {};
    delete all[video.id];
    if (v) all[video.id] = v;
    const keys = Object.keys(all);
    if (keys.length > 200) delete all[keys[0]]; // oldest first (insertion order)
    store.set(SUB_DELAYS, all);
  }

  // How far the subtitle on screen is moved: what was set by hand for this video, plus what the
  // sync test measured for this very subtitle on this file (0 when it is in time, or not tested).
  function autoShift() {
    const r = currentSub.kind === 'addon' ? syncResults[currentSub.id] : null;
    return r && r.state === 'shift' ? r.shift : 0;
  }

  function applyDelay() {
    const v = Math.round((savedDelay() + autoShift()) * 100) / 100;
    renderer.setOffset(v);
    asscanvas.setOffset(v);
    return v;
  }

  // v: the whole delay wanted; what goes beyond the measured part is remembered as set by hand.
  function setSubDelay(v) {
    rememberDelay(Math.round(Math.max(-30, Math.min(30, v - autoShift())) * 100) / 100);
    return applyDelay();
  }

  function nudgeSubs(dir) {
    if (currentSub.kind === 'off') return toast(t('Ligue uma legenda primeiro.'));
    // Built-in tracks drawn by the TV itself can't be shifted; the ones the server extracts can.
    if (currentSub.kind === 'embedded' && !currentSub.extracted) return toast(t('O ajuste funciona com legendas de addons (OpenSubtitles etc.).'), 4000);
    const v = setSubDelay(renderer.offset() + dir * SUB_STEP);
    toast(t('Atraso da legenda: {n}s', { n: (v > 0 ? '+' : '') + v.toFixed(2) }) + '  ·  ' + (v < 0 ? t('Legenda aparece antes') : v > 0 ? t('Legenda aparece depois') : t('Sem ajuste')), 1800);
  }
  videoEl.addEventListener('error', () => {
    const err = videoEl.error;
    log.warn('Erro de vídeo', err && err.code, mediaUrl);
    if (!alive) return;
    if (throughHelper()) {
      // It was playing: the connection broke, so the same stream once more. Else the TV won't have it,
      // unless the helper itself was still waiting for the file host.
      clearInterval(helperTimer);
      if (hasPlayed && Date.now() - helperRetried >= 60000) {
        helperRetried = Date.now();
        return reopenAt(whereNow());
      }
      const opening = openings;
      const pos = whereNow();
      const how = 'error ' + (err ? err.code : '?');
      const detail = err && err.message ? String(err.message).slice(0, 80) : '';
      whoseFault('tv').then((who) => {
        if (!alive || opening !== openings) return;
        if (hasPlayed || who !== 'tv') restHelper(pos, how);
        else refuseHelper(how, detail);
      });
      return;
    }
    // Smart Choice: before giving up, try its next-best source.
    if (!hasPlayed && opts.fallbacks && opts.fallbacks.length) {
      stream = opts.fallbacks.shift();
      handPick = null;
      toast(t('Essa fonte não tocou. Tentando outra...'));
      triedTranscode = false;
      autoDone = { sub: false, audio: false };
      start();
      return;
    }
    if (!triedTranscode && server.isAvailable()) {
      fail(t('A TV não conseguiu tocar este arquivo diretamente.'), true);
    } else fail(t('A TV não conseguiu tocar este arquivo (formato ou codec não suportado).'));
  });

  // ---------- Pular abertura / recapitulação / encerramento ----------
  let segments = [];
  let segmentsLoaded = false;
  let activeSeg = null;
  const doneSegs = {};

  function loadSegments() {
    if (segmentsLoaded || store.settings().skipMode === 'off') return;
    segmentsLoaded = true;
    const forVideo = video;
    skip
      .getSegments(meta, video, videoEl.duration)
      .then((list) => {
        if (alive && forVideo === video) segments = list;
      })
      .catch(() => {});
  }

  function segLabel(seg) {
    if (seg.type === 'intro') return t('Pular abertura');
    if (seg.type === 'recap') return t('Pular recapitulação');
    return opts.isSeries && nextVideo() ? t('Próximo episódio') : t('Pular encerramento');
  }

  function segKey(seg) {
    return video.id + ':' + seg.type + ':' + seg.start;
  }

  function checkSkip() {
    if (!segments.length || seekTarget !== null) return;
    const pos = videoEl.currentTime;
    const seg = segments.find((x) => pos >= x.start && pos < x.end - 0.5) || null;
    if (seg !== activeSeg) {
      activeSeg = seg;
      if (!seg || doneSegs[segKey(seg)]) {
        hideSkip();
        if (seg) activeSeg = null;
        return;
      }
      // Auto mode skips intros and recaps; the credits of a series are left to the Up next card.
      if (store.settings().skipMode === 'auto' && !(seg.type === 'outro' && opts.isSeries && nextVideo())) {
        doSkip();
        return;
      }
      skipBtn.innerHTML = '<span class="ico">⏭</span>' + segLabel(seg);
      skipBox.classList.add('show');
      if (controlsOn) nav.focus(skipBtn, { noScroll: true });
    }
    if (activeSeg) skipFill.style.width = Math.max(0, Math.min(100, ((pos - activeSeg.start) / (activeSeg.end - activeSeg.start)) * 100)) + '%';
  }

  function hideSkip() {
    skipBox.classList.remove('show');
    if (nav.current() === skipBtn) nav.focus(bar, { noScroll: true });
  }

  function dismissSkip() {
    if (activeSeg) doneSegs[segKey(activeSeg)] = true;
    activeSeg = null;
    hideSkip();
  }

  function doSkip() {
    const seg = activeSeg;
    if (!seg) return;
    doneSegs[segKey(seg)] = true;
    activeSeg = null;
    hideSkip();
    if (seg.type === 'outro' && opts.isSeries && nextVideo()) {
      playNext();
      return;
    }
    const d = videoEl.duration;
    try {
      videoEl.currentTime = Math.min(seg.end, isFinite(d) ? d - 1 : seg.end);
    } catch (e) {
      /* ignore */
    }
    if (store.settings().skipMode === 'auto') toast(seg.type === 'intro' ? t('Abertura pulada') : seg.type === 'recap' ? t('Recapitulação pulada') : t('Encerramento pulado'));
  }

  // ---------- Diagnóstico e recuperação de travamentos ----------
  function bufferedInfo() {
    try {
      const b = videoEl.buffered;
      const out = [];
      for (let i = 0; i < b.length; i++) out.push(b.start(i).toFixed(0) + '-' + b.end(i).toFixed(0));
      return out.join(',');
    } catch (e) {
      return '?';
    }
  }

  function diag(ev) {
    log.info(
      'video',
      ev,
      't=' + videoEl.currentTime.toFixed(1),
      'dur=' + (isFinite(videoEl.duration) ? videoEl.duration.toFixed(0) : '?'),
      'ready=' + videoEl.readyState,
      'net=' + videoEl.networkState,
      'buf=' + bufferedInfo()
    );
  }
  ['waiting', 'stalled', 'suspend', 'abort', 'emptied', 'seeking', 'seeked', 'ended', 'loadeddata'].forEach((ev) =>
    videoEl.addEventListener(ev, () => diag(ev))
  );

  // O player do webOS às vezes para de pedir dados no meio de arquivos longos via HTTP
  // e fica "carregando" para sempre. Se o tempo não anda por 15s sem pausa, reabre o stream no mesmo ponto.
  let lastT = -1;
  let hasPlayed = false; // só vigia depois que o vídeo começou (o torrent pode demorar a iniciar)
  let gaveUp = false;
  let autoResume = false;
  videoEl.addEventListener('seeked', () => {
    watch.disrupted(Date.now());
    if (autoResume && hold) autoResume = false; // it plays when enough is in
    if (autoResume) {
      autoResume = false;
      const p = videoEl.play();
      if (p && p.catch) p.catch(() => {});
    }
  });

  function stuckMenu(pos) {
    showSpinner(false);
    menu(
      t('O vídeo parou de carregar'),
      [
        { label: t('Tentar de novo'), sub: t('Reabre o vídeo em {time}', { time: fmtTime(pos) }), value: 'retry', checked: true },
        { label: t('Escolher outra fonte'), value: 'src' },
        { label: t('Voltar'), value: 'back' },
      ],
      {
        center: true,
        onPick: (v) => {
          if (v === 'retry') {
            gaveUp = false;
            recoveries = 0;
            reopenAt(pos);
          } else if (v === 'src') sourcesMenu();
          else router.pop();
        },
      }
    );
  }

  // Memória: fecha apps pesados que o webOS deixa em segundo plano (ex.: Netflix ~80 MB)
  // e pede para a tela inicial soltar as fileiras enquanto o vídeo toca.
  function freeBackgroundMemory() {
    closeHeavyBackgroundApps().then((closed) => closed.length && log.info('Apps fechados em segundo plano: ' + closed.join(', ')));
    const home = router.tabView('home');
    if (home && home.freeMemory) home.freeMemory();
  }
  let stuckSince = 0;
  let recoveries = 0;
  let lastRecoveryAt = 0;
  function watchdog() {
    if (!alive || gaveUp || !hasPlayed || !mediaUrl || videoEl.paused || seekTarget !== null || videoEl.ended) {
      stuckSince = 0;
      return;
    }
    const pos = videoEl.currentTime;
    if (Math.abs(pos - lastT) > 0.05) {
      lastT = pos;
      stuckSince = 0;
      if (Date.now() - lastRecoveryAt > 120000) recoveries = 0;
      return;
    }
    if (!stuckSince) {
      stuckSince = Date.now();
      return;
    }
    const stuckFor = Date.now() - stuckSince;
    if (stuckFor > 15000) {
      stuckSince = 0;
      if (recoveries >= 3) {
        diag('travado-desisti');
        gaveUp = true; // para de vigiar até o usuário escolher (antes reabria o aviso sem parar)
        stuckMenu(pos);
        return;
      }
      recoveries++;
      lastRecoveryAt = Date.now();
      // The helper has nothing either after all this time, or opening it again didn't do it: the plain link.
      if (fed && (recoveries >= 2 || steady.starved(steadyState))) steadyRestUntil = Date.now() + steady.REST_MS;
      diag('travado-recuperando#' + recoveries);
      reopenAt(pos);
    }
  }

  // ---- The start waits for some seconds of film (lib/steady.js) ----
  // The TV begins with a second or two in hand and then stops a few times before it runs. So its first
  // picture is held until enough is in; play (or OK on the button) starts it at once.
  const EARLY_MS = 30000; // stops this soon after the start are counted on their own
  let hold = null; // { opening, since, timer, again, most, grownAt, asking }
  let heldFor = 0; // the opening that has had its wait
  let begun = null; // how the start of this video went: { at, waited, have, stops }

  // true: the video waits. Not for live streams, clips, or a plain link opened again on purpose.
  function holdStart() {
    const again = !!begun;
    const left = videoEl.duration - videoEl.currentTime;
    if (hold || heldFor === openings || !isFinite(left) || left < 60 || (again && !fed)) return false;
    heldFor = openings;
    hold = { opening: openings, since: Date.now(), again: again, most: 0, grownAt: Date.now(), timer: setInterval(lookAtHold, 500) };
    videoEl.pause();
    diag('espera');
    showSpinner(true);
    lookAtHold();
    return true;
  }

  function lookAtHold() {
    const mine = hold;
    // One question at a time: those a busy helper hasn't answered yet would take up all the connections
    // the browser has for it, and the next ones would never get there.
    if (!mine || mine.asking) return;
    mine.asking = true;
    (fed ? askSteady() : Promise.resolve()).then(() => {
      mine.asking = false;
      if (!alive || hold !== mine) return;
      if (mine.opening !== openings) return endHold(false);
      if (!videoEl.paused) {
        // It plays all the same: then it isn't held.
        endHold(false);
        return showSpinner(false);
      }
      const now = Date.now();
      let state;
      // A helper from before this version doesn't say what the player has taken. One that is only late with
      // its answer (busy opening its connections) is no reason to begin with nothing in hand.
      if (fed && (!steadyState || steadyState.given !== undefined)) state = steady.enoughToStart(steadyState, now - mine.since, mine.again);
      else {
        const to = loadedTo(videoEl.currentTime);
        const have = to === null ? null : to - videoEl.currentTime;
        if (have > mine.most + 0.2) {
          mine.most = have;
          mine.grownAt = now;
        }
        state = steady.enoughInPlayer(have, now - mine.since, now - mine.grownAt);
      }
      if (!state.ok) return holdText(state);
      if (!begun) begun = { stops: 0, waited: now - mine.since, have: state.have };
      begun.at = now;
      endHold(true);
    });
  }

  function holdText(state) {
    msgEl.classList.add('under');
    message(t('Carregando o vídeo: {n} de {m} s', { n: Math.floor(Math.min(state.have, state.want)), m: state.want }));
  }

  function endHold(play) {
    if (!hold) return;
    clearInterval(hold.timer);
    diag('espera-fim:' + (play ? 'pronto' : videoEl.paused ? 'interrompida' : 'tocando') + ':' + (Date.now() - hold.since) + 'ms');
    if (!begun) begun = { stops: 0, waited: Date.now() - hold.since, have: 0 };
    begun.at = Date.now();
    hold = null;
    msgEl.classList.remove('under');
    message('');
    playedAt = Date.now();
    watch.disrupted(Date.now() - streamwatch.SETTLE_MS + 2000);
    if (!play) return;
    const p = videoEl.play();
    if (p && p.catch) p.catch(() => {});
  }

  // ---- The stream not keeping up (lib/streamwatch.js) ----
  let watch = streamwatch.Watch();
  let ahead = { n: 0, sum: 0, min: Infinity, max: 0 }; // seconds of video the TV holds past the playhead
  let toldSlow = false;

  // The video should be moving right now.
  function moving() {
    return alive && hasPlayed && !!mediaUrl && !videoEl.paused && !videoEl.seeking && seekTarget === null && !videoEl.ended;
  }

  // The PC is reading this file for a built-in subtitle track.
  function pcReading() {
    return Object.keys(embLoaders).some((i) => embLoaders[i].reading()) || (!!checker && checker.pcReading());
  }

  // While the film is read ahead: enough of it is in hand for the PC to use the same line. The PC takes
  // minutes of the film at full speed each time, for a subtitle track too.
  function pcHasRoom() {
    return !fed || steady.comfortable(steadyState, pcReading());
  }

  // The subtitle on screen is about to run out of lines: that can't wait for a full reserve.
  function runsOut(loader, now) {
    const in_ = loader.covered(now);
    return !in_ || in_.to - now < 20;
  }

  function onStall(what) {
    if (!what) return;
    if (!fed) return actOnStall(what);
    const opening = openings;
    askSteady().then(() => {
      if (!alive || opening !== openings) return;
      const verdict = steadyJudge.stall(what, steadyState, Date.now());
      noteStop();
      const standing = verdict === 'wait' || verdict === 'refresh' || verdict === 'reopen';
      if (standing && what === 'reconnect') watch.spared(); // that is decided here
      if (verdict === 'leave') restHelper(videoEl.currentTime, 'nothing came in');
      else if (verdict === 'refresh') refreshPlayer();
      else if (verdict === 'reopen') openAfresh();
      else if (verdict === 'wait') waitForPlayer(steady.STUCK_MS);
      else actOnStall(verdict);
    });
  }

  // What was done about this video's stops, for the diagnostics.
  let acts = [];
  function acted(what, pos) {
    acts = acts.concat(fmtTime(pos) + ' ' + what).slice(-6);
  }

  // A seek to where it is already: the player lets go of all it holds and starts its decoders afresh, with
  // the film still in its memory. Much quicker than opening the video again.
  function refreshPlayer() {
    const pos = videoEl.currentTime;
    steadyJudge.did('refresh', Date.now());
    acted('refreshed', pos);
    log.info('Player parado com vídeo pronto: recomeço no mesmo ponto');
    watch.disrupted(Date.now());
    try {
      videoEl.currentTime = pos;
    } catch (e) {
      return openAfresh();
    }
    noteStream();
    waitForPlayer(steady.STUCK_MS + 2000);
  }

  function openAfresh() {
    const pos = videoEl.currentTime;
    steadyJudge.did('reopen', Date.now());
    acted('opened again', pos);
    noteStream();
    reopenAt(pos);
  }

  // The player stands still with film waiting for it: opened again if it doesn't go on by itself.
  function waitForPlayer(ms) {
    const opening = openings;
    const at = videoEl.currentTime;
    diag('parado-com-video');
    setTimeout(() => {
      if (!alive || opening !== openings || videoEl.paused || videoEl.ended || seekTarget !== null) return;
      if (Math.abs(videoEl.currentTime - at) < 0.3) openAfresh();
      else noteStream();
    }, ms);
  }

  // The last stops, each with what the helper saw in the minute before it.
  let stops = [];
  function noteStop() {
    const e = steady.explain(steadyState);
    if (e) stops = stops.concat({ label: 'Stop at ' + fmtTime(videoEl.currentTime) + ': ' + e.why, sub: e.sub }).slice(-5);
  }

  function askSteady() {
    const file = helperFile;
    return fileaudio.steadyStatus(file, videoEl.duration).then((s) => {
      if (alive && file === helperFile) steadyState = s;
    });
  }

  function actOnStall(what) {
    diag('sem-dados:' + what + (pcReading() ? ':pc-lendo' : '') + (fed && steadyState ? ':adiantado=' + Math.round(steadyState.ahead / 1048576) + 'MB' : ''));
    noteStream();
    if (backToSteady()) return;
    // This connection has already carried half its share of the file (lib/streamrenew.js): the
    // video is waiting anyway, so a new connection now costs nothing extra.
    if (what === 'stall' && renewEvery() && renew.renewNow(carried(), renewEvery(), 'stall')) {
      renewAt(videoEl.currentTime, false);
      return;
    }
    // A torrent coming through the PC is as fast as its peers: reopening changes nothing there.
    if (what === 'reconnect' && viaServer) what = 'slow';
    if (what === 'reconnect') reopenAt(videoEl.currentTime);
    else if (what === 'slow' && !toldSlow) {
      toldSlow = true;
      toast(t('Esta fonte não está acompanhando o vídeo. Experimente uma mais leve.'), 7000);
    }
  }

  function sampleAhead() {
    try {
      const b = videoEl.buffered;
      const now = videoEl.currentTime;
      for (let i = 0; i < b.length; i++) {
        if (b.start(i) <= now + 0.5 && b.end(i) >= now) {
          const a = b.end(i) - now;
          ahead.n++;
          ahead.sum += a;
          ahead.min = Math.min(ahead.min, a);
          ahead.max = Math.max(ahead.max, a);
          return;
        }
      }
    } catch (e) {
      /* this TV doesn't say */
    }
  }

  // ---- A new connection every few GB (lib/streamrenew.js) ----
  let tally = renew.Tally();
  let pausedSince = 0;
  let holdPaused = false; // the reopen under way was made during a pause: don't start playing

  // Bytes per connection before a new one, or 0: off, or not a direct link the TV fetches itself
  // (a torrent or a conversion through the PC gains nothing from a new connection, and the helper
  // reading ahead opens new ones all the time).
  function renewEvery() {
    if (fed || viaServer || triedTranscode || !mediaUrl) return 0;
    return renew.everyBytes(store.settings().reopenEveryGB);
  }

  // Bytes the TV's current connection has brought in (0 when the file's size or length is unknown).
  function carried() {
    return tally.seconds() * renew.rate(renew.fileBytes(stream), videoEl.duration);
  }

  // The end of what the TV holds from pos on, or null when it doesn't say.
  function loadedTo(pos) {
    try {
      const b = videoEl.buffered;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= pos + 0.5 && b.end(i) >= pos) return b.end(i);
    } catch (e) {
      /* this TV doesn't say */
    }
    return null;
  }

  function tickRenew(nowMs, pos) {
    if (!alive || !hasPlayed || videoEl.ended || videoEl.seeking || seekTarget !== null) {
      pausedSince = 0;
      return;
    }
    tally.tick(pos, loadedTo(pos));
    if (!videoEl.paused) pausedSince = 0;
    else if (!pausedSince) pausedSince = nowMs;
    const every = renewEvery();
    // In the last minutes the TV holds most of what's left: a new connection would only interrupt.
    if (!every || videoEl.duration - pos < renew.END_MS / 1000) return;
    if (moving() && renew.renewNow(carried(), every, 'playing')) renewAt(pos, false);
    // The viewer paused a while ago and the connection is near its share: renew it now, while
    // there's nothing to interrupt.
    else if (pausedSince && nowMs - pausedSince >= renew.PAUSE_MS && renew.renewNow(carried(), every, 'paused')) renewAt(pos, true);
  }

  function renewAt(pos, paused) {
    const gb = renewEvery() / renew.GB;
    diag('conexao-nova:' + (carried() / renew.GB).toFixed(2) + 'GB' + (paused ? ':pausado' : ''));
    log.info('Nova conexão com o vídeo após ~' + (carried() / renew.GB).toFixed(2) + ' GB (a cada ' + gb + ' GB)');
    reopenAt(pos, { planned: true, paused: paused });
    noteStream();
  }

  // ---- Whether the film is read ahead, on screen with the controls ----
  const OFF_WHY = {
    tv: 'a TV não aceitou',
    host: 'o servidor do vídeo não responde',
    helper: 'reinicie a TV (segure o botão de ligar)',
    file: 'este arquivo não permite',
    late: 'o arquivo demorou a abrir',
  };

  function steadyLine() {
    if (fed) return { text: steadyState && steadyState.need > 0 ? t('Vídeo adiantado: {n} s', { n: Math.round(steadyState.ahead / steadyState.need) }) : t('Vídeo adiantado: começando') };
    const why = whyNotSteady();
    if (!why) return null;
    return why === 'user' ? { text: t('Leitura adiantada desligada') } : { text: t('Sem leitura adiantada: {why}', { why: t(OFF_WHY[why]) }), warn: true };
  }

  // Said once for a video that should be read ahead and isn't: it is more likely to stop.
  function tellSteady() {
    const line = steadyLine();
    if (toldOff || !line || !line.warn) return;
    toldOff = true;
    toast(line.text, 6000);
  }

  function gbText(bytes) {
    return (bytes / renew.GB).toFixed(1) + ' GB';
  }

  // What happened to this video's stream, for Settings → Playback diagnostics.
  function noteStream() {
    const s = watch.summary(Date.now());
    const rows = [
      {
        label: 'Stalls: ' + s.stalls + (s.stalls ? ' · ' + Math.round(s.stalledMs / 1000) + ' s in all' : ''),
        sub: s.stalls ? 'first at ' + fmtTime(s.firstAt) + ' · last at ' + fmtTime(s.lastAt) : '',
      },
    ];
    if (begun) rows.push({ label: 'Start: waited ' + Math.round(begun.waited / 1000) + ' s for ' + Math.round(begun.have) + ' s of film · ' + begun.stops + ' stops in the first ' + EARLY_MS / 1000 + ' s' });
    if (acts.length) rows.push({ label: 'Done about it: ' + acts.slice(-3).join(' · '), sub: acts.slice(0, -3).join(' · ') });
    if (helperFile && helperFile.subs) rows.push({ label: 'Subtitle tracks in the file: ' + helperFile.subs + ' · ' + (bare ? 'left out for the TV' : fed ? 'left in' + (bareRefused ? ', the TV turned it down without them' : '') : 'not read ahead'), sub: 'without them: ' + trials.describe(store.get(trials.KEY, {}), 'bare') });
    if (s.stalls) rows.push({ label: 'Reconnects: ' + s.reconnects, sub: 'PC reading the file at ' + s.pcBusy + ' of ' + s.stalls + ' stalls' });
    // The browser works this out from the average bitrate, so it can be minutes off.
    rows.push({ label: 'TV buffer ahead, by its own guess: ' + (ahead.n ? Math.round(ahead.sum / ahead.n) + ' s (' + Math.round(ahead.min) + '–' + Math.round(ahead.max) + ')' : 'not reported') });
    if (!fed) rows.push({ label: 'Read ahead: ' + ({ user: 'off in Settings', tv: steadyOff ? 'the TV turned it down' : 'left out, the TV turned it down before', host: 'resting, nothing came in', helper: 'no helper: restart the TV', file: 'not possible with this file', late: 'the file took too long to open' }[whyNotSteady()] || 'not meant for this stream'), sub: 'file read by the helper: ' + fileaudio.status() + ' · read ahead: ' + trials.describe(store.get(trials.KEY, {}), 'all') });
    if (steadyState && (fed || steadyState.requests)) steady.rows(steadyState, steadyJudge.summary()).forEach((r) => rows.push(r));
    stops.forEach((r) => rows.push(r));
    const every = renewEvery();
    const perSec = renew.rate(renew.fileBytes(stream), videoEl.duration);
    const ts = tally.summary();
    rows.push({
      label: 'New connection every: ' + (every ? gbText(every) + ' · renewed ' + ts.renewed + ' times' : fed ? 'not needed, the film is read ahead' : viaServer || triedTranscode ? 'not for a stream through the PC' : 'off'),
      sub: fed ? '' : perSec ? 'this connection ~' + gbText(ts.seconds * perSec) + ' · this video ~' + gbText(ts.allSeconds * perSec) : 'file size unknown: can\'t count',
    });
    // A picture that freezes while the clock runs on isn't a stall the app can see: the TV's frame
    // counts may show it.
    try {
      const q = videoEl.getVideoPlaybackQuality && videoEl.getVideoPlaybackQuality();
      if (q && q.totalVideoFrames > 0) rows.push({ label: 'Frames: ' + q.totalVideoFrames + ' shown · ' + q.droppedVideoFrames + ' dropped' });
    } catch (e) {
      /* not reported */
    }
    const preload = settings.embeddedPreload === false ? 'off' : s.quiet ? 'paused for this video' : preloadIndex !== null ? 'on' : 'no track to load';
    rows.push({
      label: 'Audio: ' + (ownTrack !== null ? 'track #' + ownTrack + ' put first by the helper' : tvAsked ? 'track #' + currentAudio + ' asked of the TV · ' + tvAsked : currentAudio !== null ? 'track #' + currentAudio : 'the file as it is'),
      sub: 'file read by the helper: ' + fileaudio.status() + ' · track put first: ' + (fileaudio.canOrder() ? trials.describe(store.get(trials.KEY, {}), 'track') : 'needs a TV restart'),
    });
    refused.forEach((r) => rows.push({ label: 'Refused by the TV: ' + (r.kind === 'bare' ? 'the film without subtitle tracks' : r.kind === 'track' ? 'the track put first' : 'the film read ahead') + ' · ' + r.how, sub: [r.asked, r.detail].filter(Boolean).join(' · ') }));
    rows.push({ label: 'Subtitle pre-load: ' + preload });
    rows.push(syncRow());
    probe.stream(rows, { title: (meta.name || '') + (opts.isSeries ? ' ' + epLabel(video.season, video.episode) : ''), size: renew.fileBytes(stream) });
  }

  let audioAfterReopen = null; // audio track to ask of the TV once the video plays
  // how: { planned: a new connection every few GB (lib/streamrenew.js), paused: the viewer had
  // paused, stay paused, src: another address to open, message: what to tell the viewer }.
  function reopenAt(pos, how) {
    const planned = !!(how && how.planned);
    const paused = !!(how && how.paused);
    const unbegun = !!hold && !begun;
    endHold(false);
    if (unbegun) begun = null; // it never got to begin: the next opening waits as the first one would have
    if (planned) watch.reopened(Date.now());
    else watch.disrupted(Date.now());
    tally.opened(planned);
    pausedSince = 0;
    holdPaused = paused;
    if (!paused) showSpinner(true);
    if (how && how.message) toast(how.message);
    else if (planned) toast(t('Abrindo uma conexão nova com o vídeo (a cada {n} GB)...', { n: renewEvery() / renew.GB }));
    else toast(t('Reconectando ao vídeo...'));
    pendingStart = Math.max(0, pos - 1) * 1000;
    const src = (how && how.src) || (triedTranscode ? videoEl.currentSrc : addressNow());
    const opening = ++openings;
    clearInterval(helperTimer);
    try {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    } catch (e) {
      /* ignore */
    }
    // Reabre do zero: o ponto certo é aplicado no loadedmetadata e o play vem depois do seek.
    setTimeout(() => {
      if (!alive || opening !== openings) return;
      hasPlayed = false;
      audioAfterReopen = canGiveTrack() ? null : currentAudio; // else the address itself has the track
      videoEl.autoplay = !paused;
      videoEl.src = src;
      watchHelper();
      nativeOffDone = false;
      // Legenda embutida nativa precisa ser reaplicada no novo mediaId.
      if (currentSub.kind === 'embedded' && !currentSub.extracted) {
        const idx = currentSub.index;
        setTimeout(() => alive && selectEmbeddedSub(idx), 2500);
      }
    }, 300);
  }

  function fail(text, offerTranscode) {
    showSpinner(false);
    const box = h('div', null, [text, h('small', { text: t('Tente outra fonte (de preferência MP4/MKV com H.264 ou HEVC e áudio AAC/AC3).') })]);
    clear(msgEl);
    msgEl.appendChild(box);
    const opts2 = [{ label: t('Escolher outra fonte'), value: 'src' }];
    if (offerTranscode) opts2.unshift({ label: t('Converter no PC (experimental)'), sub: t('O servidor converte para HLS que a TV aceita'), value: 'hls' });
    opts2.push({ label: t('Voltar'), value: 'back' });
    menu(t('Problema na reprodução'), opts2, {
      center: true,
      onPick: (v) => {
        if (v === 'hls') transcode();
        else if (v === 'src') sourcesMenu();
        else router.pop();
      },
    });
  }

  function transcode() {
    changing = false;
    triedTranscode = true;
    ownTrack = null;
    fed = false;
    currentAudio = null;
    const base = server.baseUrl();
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const q = ['mediaURL=' + encodeURIComponent(mediaUrl)];
    ['h264', 'h265', 'hevc'].forEach((c) => q.push('videoCodecs=' + c));
    ['aac', 'mp3', 'ac3', 'eac3'].forEach((c) => q.push('audioCodecs=' + c));
    q.push('maxAudioChannels=6');
    const url = base + 'hlsv2/' + id + '/master.m3u8?' + q.join('&');
    pendingStart = videoEl.currentTime * 1000 || pendingStart;
    showSpinner(true);
    message('');
    log.info('Transcodificando', url);
    watch.disrupted(Date.now()); // the PC takes a while to start converting: not a stall
    videoEl.src = url;
    videoEl.load();
    videoEl.play();
  }

  // ---------- Controles ----------
  function togglePlay() {
    if (videoEl.paused) videoEl.play();
    else videoEl.pause();
    showControls();
  }

  function updatePlayBtn() {
    playBtn.innerHTML = videoEl.paused ? '<span class="ico">▶</span>' + t('Tocar') : '<span class="ico">❚❚</span>' + t('Pausar');
  }

  function updateTimes() {
    const d = videoEl.duration;
    const pos = seekTarget !== null ? seekTarget : videoEl.currentTime;
    const pct = d > 0 && isFinite(d) ? Math.min(100, (pos / d) * 100) : 0;
    posEl.style.width = pct + '%';
    knobEl.style.left = pct + '%';
    seekLabel.style.left = pct + '%';
    curTimeEl.textContent = fmtTime(pos);
    durEl.textContent = isFinite(d) ? fmtTime(d) : '--:--';
    try {
      const b = videoEl.buffered;
      for (let i = 0; i < b.length; i++) {
        if (b.start(i) <= videoEl.currentTime + 1 && b.end(i) >= videoEl.currentTime) {
          bufEl.style.width = (d > 0 ? Math.min(100, (b.end(i) / d) * 100) : 0) + '%';
        }
      }
    } catch (e) {
      /* ignore */
    }
    // Relógio + horário de término (player-clock-eta do Kai).
    const now = new Date();
    clear(clockEl);
    clockEl.appendChild(document.createTextNode(timeHM(now)));
    if (d > 0 && isFinite(d)) {
      const end = new Date(now.getTime() + Math.max(0, d - videoEl.currentTime) * 1000);
      clockEl.appendChild(h('small', { text: t('Termina às {time}', { time: timeHM(end) }) }));
    }
    const line = hasPlayed && steadyLine();
    if (line) clockEl.appendChild(h('small', { cls: 'p-steady' + (line.warn ? ' warn' : ''), text: line.text }));
  }

  function showControls(focusEl) {
    if (!controlsOn) {
      controlsOn = true;
      el.classList.add('controls-on');
      updateTimes();
      updatePlayBtn();
      if (!nav.current() || !overlay.contains(nav.current())) nav.focus(focusEl || bar);
    } else if (focusEl) nav.focus(focusEl);
    scheduleHide();
  }

  function hideControls() {
    controlsOn = false;
    el.classList.remove('controls-on');
    clearTimeout(hideTimer);
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!videoEl.paused && seekTarget === null && nav.topLayer() && nav.topLayer().root === el) hideControls();
    }, HIDE_MS);
  }

  function showSpinner(on) {
    spinner.style.display = on ? '' : 'none';
  }

  function message(text) {
    msgEl.textContent = text;
  }

  // Busca acumulada: segurar a seta acelera (10s → 30s → 60s).
  function seekBy(dir) {
    const d = videoEl.duration;
    if (!(d > 0) || !isFinite(d)) return;
    if (seekTarget === null) {
      seekTarget = videoEl.currentTime;
      seekRepeats = 0;
    }
    seekRepeats++;
    const step = seekRepeats > 15 ? 60 : seekRepeats > 5 ? 30 : 10;
    seekTarget = Math.max(0, Math.min(d - 2, seekTarget + dir * step));
    bar.classList.add('seeking');
    seekLabel.textContent = fmtTime(seekTarget);
    showControls(bar);
    updateTimes();
    clearTimeout(seekCommitTimer);
    seekCommitTimer = setTimeout(commitSeek, 700);
  }

  function commitSeek() {
    if (seekTarget === null) return;
    try {
      videoEl.currentTime = seekTarget;
    } catch (e) {
      /* ignore */
    }
    seekTarget = null;
    bar.classList.remove('seeking');
    if (videoEl.paused) videoEl.play();
    scheduleHide();
  }

  function cancelSeek() {
    clearTimeout(seekCommitTimer);
    seekTarget = null;
    bar.classList.remove('seeking');
    updateTimes();
  }

  // ---------- Faixas ----------
  function mediaId() {
    const id = String(videoEl.mediaId || '').trim();
    return id && id !== '<invalid mediaId>' ? id : null;
  }

  function selectEmbeddedAudio(index) {
    const native = videoEl.audioTracks;
    if (native && (native.length > index || isTizen())) return tvSwitch(index);
    const id = mediaId();
    if (!id || !hasLuna()) return toast(t('Troca de áudio indisponível agora.'));
    luna('luna://com.webos.media', 'selectTrack', { mediaId: id, type: 'audio', index: index })
      .then(() => (currentAudio = index))
      .catch((e) => toast(t('Falha ao trocar áudio: {msg}', { msg: e.message })));
  }

  // The TV's own switch. On a 2023 Samsung (MoazSalem/litefin#323) a change asked for as the video
  // starts is not carried out, yet the TV lists the track as the one playing, so asking for it again
  // changes nothing; going to another track and back does. So: not before the video has played for a
  // while, and always by way of another track.
  let playedAt = 0;
  let tvSwitches = 0;
  let tvAsked = ''; // for the diagnostics

  function tvPlace(index) {
    const tv = [];
    for (let i = 0; i < videoEl.audioTracks.length; i++) tv.push({ lang: lang.ofTrack(videoEl.audioTracks[i].language, videoEl.audioTracks[i].label) });
    if (!fileAudio || !fileAudio.audio[index]) return index < tv.length ? index : -1;
    return trackselect.placeOnTv(tv, fileAudio.audio, ownTrack, index);
  }

  function tvSwitch(index) {
    currentAudio = index;
    const mine = ++tvSwitches;
    const opening = openings;
    const still = () => alive && mine === tvSwitches && opening === openings && !!videoEl.audioTracks;
    const only = (n) => {
      for (let i = 0; i < videoEl.audioTracks.length; i++) videoEl.audioTracks[i].enabled = i === n;
      watch.disrupted(Date.now()); // the TV may pause to switch
    };
    tvAsked = 'waiting to ask';
    let waits = 0;
    const go = () => {
      if (!still()) return;
      const n = tvPlace(index);
      if (!moving() || Date.now() - playedAt < TV_SWITCH_AFTER_MS || videoEl.audioTracks.length < 2 || n < 0) {
        // Paused: whenever it goes on. The tracks not listed yet: half a minute.
        if (!moving() || ++waits < 60) setTimeout(go, 500);
        else tvAsked = 'not found in its list of ' + videoEl.audioTracks.length;
        return;
      }
      only(n === 0 ? 1 : 0);
      setTimeout(() => {
        if (!still()) return;
        only(n);
        tvAsked = 'as its #' + n + ', there and back';
        log.info('Áudio: pedido à TV, faixa ' + n + ' de ' + videoEl.audioTracks.length);
      }, TV_SWITCH_STEP_MS);
    };
    go();
  }

  // The wanted track was put first in the stream. Should the TV list it further down all the same,
  // it goes by an order of its own: it is asked for the track.
  function checkOwnTrack() {
    const opening = openings;
    setTimeout(() => {
      if (!alive || opening !== openings || ownTrack === null || !videoEl.audioTracks || !videoEl.audioTracks.length) return;
      if (tvPlace(ownTrack) > 0) tvSwitch(ownTrack);
    }, TV_SWITCH_AFTER_MS);
  }

  // O player da TV às vezes liga sozinho a legenda padrão do MKV; desliga assim que houver mediaId.
  let nativeOffDone = false;
  function nativeSubsOff() {
    const id = mediaId();
    if (!id || !hasLuna()) return;
    nativeOffDone = true;
    luna('luna://com.webos.media', 'setSubtitleEnable', { mediaId: id, enable: false }).catch(() => {});
  }

  // Legenda embutida: se o arquivo já está 100% no PC, o servidor extrai a faixa (WebVTT, blocos
  // de 10s) e o app desenha no estilo Kai, sem os códigos ASS crus ({\an8}) do player da TV.
  // Com o torrent ainda baixando, não extrai: o ffmpeg leria o arquivo e roubaria a prioridade do download.
  // On Samsung the TV's player can't turn a built-in track on (no Luna), so the server always
  // extracts it there. auto = picked by the app, not from the menu.
  function selectEmbeddedSub(index, auto) {
    server.streamProgress(mediaUrl).then((p) => {
      if (!alive) return;
      if ((p !== null && p >= 0.999) || !hasLuna()) return extractedSub(index, auto);
      renderer.clear();
      asscanvas.stop();
      nativeEmbeddedSub(index);
    });
  }

  // ---- Built-in tracks as text from the PC server (lib/embedsubs.js) ----
  let embLoaders = {}; // track index -> loader, for this video
  let pendingEmbedded = null; // { index }: loading in the background, shown once its text is in

  function embLoader(index) {
    if (embLoaders[index]) return embLoaders[index];
    const forUrl = mediaUrl;
    embLoaders[index] = pcread.subtitleTrack(
      mediaUrl,
      index,
      () => alive && forUrl === mediaUrl && embeddedChanged(index),
      () => alive && forUrl === mediaUrl && embeddedFailed(index)
    );
    return embLoaders[index];
  }

  // Stops the server reading the file for every track.
  function stopEmbLoaders() {
    Object.keys(embLoaders).forEach((i) => embLoaders[i].stop());
    embLoaders = {};
  }

  // Stops it for the tracks nobody needs: all but the one on screen, the one about to take over
  // and the one in the wanted language.
  function pruneEmbLoaders() {
    const keep = [preloadIndex, currentSub.extracted ? currentSub.index : null, pendingEmbedded ? pendingEmbedded.index : null, syncHeld ? syncTrackIndex : null];
    Object.keys(embLoaders).forEach((i) => {
      if (keep.indexOf(Number(i)) >= 0) return;
      embLoaders[i].stop();
      delete embLoaders[i];
    });
  }

  // The first lines take several seconds to come from the server. Picked from the menu: the track
  // is on at once, with "loading" on screen until its text is in. Picked by the app while another
  // subtitle is showing: it loads in the background and takes over when ready, so the screen is
  // never left without subtitles.
  function extractedSub(index, auto) {
    const loader = embLoader(index);
    // Before the video plays, and while it is short of data, the TV's own connection comes first.
    if (hasPlayed && !hold && watch.pcMayRead(Date.now(), true)) loader.want(videoEl.currentTime);
    if (auto && currentSub.kind !== 'off' && !loader.covers(videoEl.currentTime)) {
      pendingEmbedded = { index: index };
      return;
    }
    showExtracted(index, auto);
  }

  function showExtracted(index, auto) {
    pendingEmbedded = null;
    disableEmbeddedSubs();
    nativeSubsOff();
    asscanvas.stop();
    currentSub = { kind: 'embedded', index: index, extracted: true, auto: !!auto };
    applyDelay();
    renderer.set(embLoader(index).cues());
    renderer.update(videoEl.currentTime);
    pruneEmbLoaders();
    updateSubLoading();
  }

  // More text arrived for a track.
  function embeddedChanged(index) {
    if (!currentSub.extracted || currentSub.index !== index) return;
    renderer.set(embLoaders[index].cues());
    renderer.update(videoEl.currentTime);
    updateSubLoading();
  }

  // The server couldn't read the track (a picture-based one, or the server is gone).
  function embeddedFailed(index) {
    failedSubs['embedded:' + index] = true;
    const shown = currentSub.extracted && currentSub.index === index;
    const byHand = shown && !currentSub.auto;
    if (pendingEmbedded && pendingEmbedded.index === index) pendingEmbedded = null;
    if (embLoaders[index]) {
      embLoaders[index].stop();
      delete embLoaders[index];
    }
    if (shown) subsOff();
    updateSubLoading();
    if (byHand) toast(t('O servidor do PC não conseguiu ler esta legenda.'));
    // It was on screen by the app's own choice: the next best takes its place. Loading behind
    // another subtitle, or picked by hand: what is on screen stays as it is.
    if (!byHand && currentSub.kind === 'off') autoSub = { order: Infinity, tries: autoSub.tries + 1, forcedOnly: autoSub.forcedOnly };
    autoPick();
  }

  // "Loading subtitle..." while the track that is on has no text yet for this moment.
  let subLoadOn = false;
  function updateSubLoading() {
    let on = false;
    if (currentSub.extracted) on = !embLoaders[currentSub.index] || !embLoaders[currentSub.index].covers(videoEl.currentTime);
    else if (currentSub.kind === 'addon') on = !!currentSub.loading;
    if (on === subLoadOn) return;
    subLoadOn = on;
    subLoadEl.classList.toggle('show', on);
  }

  // ---- Which add-on subtitles keep time with this file (lib/synccheck.js) ----
  // An add-on's subtitle was timed for some copy of the film, not always this one. Once the video
  // plays, the ones in the wanted languages are tested in the background: against a built-in text
  // track when the file has one, else against a few minutes of its sound, both read through the PC
  // server. The Subtitles menu marks what was found; a subtitle that is off by a fixed amount is
  // moved by that much while it is on screen; and a subtitle the app picked itself gives way to
  // one in the same language that follows the file, when it doesn't.
  const SYNC_AFTER_TICKS = 80; // 20 s of playing first: the TV's own stream settles before the PC reads
  let checker = null;
  let syncResults = {}; // subtitle key -> { state: 'ok' | 'shift' | 'bad' | 'unsure', shift }
  let syncTrackIndex = null; // the built-in track the subtitles are compared with
  let syncHeld = false; // ...kept loading for that
  let subFiles = {}; // subtitle key -> its file, downloaded once (a Promise)
  let playedTicks = 0;

  function syncOn() {
    return settings.subSyncCheck !== false;
  }

  // Answers are remembered per file name (lib/filememory.js): the source list shows them, and
  // the next viewing of the same file doesn't test again.
  function seenSync() {
    return filememory.seenSync(identOf(stream, video.id));
  }

  function rememberSync(key, v) {
    if (meta.id === 'dev') return;
    const s = (addonSubs || []).find((x) => subKey(x) === key);
    filememory.rememberSync(identOf(stream, video.id), key, v, s ? lang.canon(s.lang) : '');
  }

  function resetSyncCheck() {
    if (checker) checker.stop();
    checker = null;
    syncResults = syncOn() ? seenSync() : {};
    // A subtitle picked in the sync test before playing keeps what that test found, even with the
    // test during playback turned off.
    if (!syncOn() && handPick && handPick.key && seenSync()[handPick.key]) syncResults[handPick.key] = seenSync()[handPick.key];
    syncTrackIndex = null;
    syncHeld = false;
    subFiles = {};
    playedTicks = 0;
  }

  // A subtitle's file, downloaded once: the test and the screen share it.
  function subFile(s) {
    const key = subKey(s);
    if (!subFiles[key]) {
      const p = subs.loadFile(s.url, server.subtitlesProxy(s.url));
      subFiles[key] = p;
      p.catch(() => {
        if (subFiles[key] === p) delete subFiles[key];
      });
    }
    return subFiles[key];
  }

  // 0: in time · 1: in time once shifted · 2: not known · 3: doesn't follow this file
  function syncRank(s) {
    const r = syncResults[subKey(s)];
    return !r ? 2 : r.state === 'ok' ? 0 : r.state === 'shift' ? 1 : r.state === 'bad' ? 3 : 2;
  }

  // What the Subtitles menu says about an add-on subtitle.
  function syncTag(s) {
    const key = subKey(s);
    const label = syncLabel(syncResults[key]);
    if (label.text) return label;
    if (checker && checker.waiting(key)) return { text: t('Testando a sincronia...'), cls: '' };
    return label;
  }

  // The add-on subtitles worth testing: the one on screen, then those in the wanted languages.
  function syncCandidates() {
    const pref = wantedSubs();
    const list = [];
    (addonSubs || []).forEach((s, i) => {
      const key = subKey(s);
      if (failedSubs[key]) return;
      const shown = currentSub.kind === 'addon' && currentSub.id === key;
      const place = pref.indexOf(lang.canon(s.lang));
      if (!shown && place < 0) return;
      list.push({ key: key, at: shown ? -1 : place, i: i, cues: () => subFile(s).then((f) => f.cues) });
    });
    return list.sort((a, b) => a.at - b.at || a.i - b.i);
  }

  // The built-in track they are compared with: a full text track (no signs-and-songs, no forced
  // one), the one the player is loading anyway when there is one, else the one in the language
  // being heard. Any language will do: the lines come and go where people speak.
  function syncTrack() {
    if (!embedded || !embeddedAuto) return null;
    if (syncTrackIndex === null || failedSubs['embedded:' + syncTrackIndex]) {
      const heard = lang.base(audioLang());
      const loading = (c) => (embLoaders[c.index] ? 0 : 1);
      const spoken = (c) => (heard && lang.base(c.lang) === heard ? 0 : 1);
      const own = subCandidates()
        .filter((c) => c.source === 'embedded' && trackselect.pickSub([c], { langs: [c.lang] }))
        .sort((a, b) => loading(a) - loading(b) || spoken(a) - spoken(b) || a.index - b.index);
      syncTrackIndex = own.length ? own[0].index : null;
    }
    if (syncTrackIndex === null) return null;
    const index = syncTrackIndex;
    const loader = embLoader(index);
    syncHeld = true;
    return { covered: loader.covered, cues: loader.cues, failed: () => !!failedSubs['embedded:' + index] || loader.failed() };
  }

  // The track held only to compare subtitles with is read where the test began, not at the playhead.
  function heldForSync(i) {
    return syncHeld && !!checker && i === syncTrackIndex && i !== preloadIndex && !(currentSub.extracted && currentSub.index === i) && !(pendingEmbedded && pendingEmbedded.index === i);
  }

  // A stretch of the file's sound, from the PC server (lib/soundsample.js): the track being heard.
  function syncSound(from, seconds, onDone, onFail) {
    const forUrl = mediaUrl;
    let heard = currentAudio;
    const native = videoEl.audioTracks;
    if (heard === null && native) for (let i = 0; i < native.length && heard === null; i++) if (native[i].enabled) heard = i;
    if (heard === null || !embedded || heard >= embedded.audio.length) heard = 0;
    return pcread.sound(
      mediaUrl,
      heard,
      from,
      seconds,
      (sound) => alive && forUrl === mediaUrl && onDone(sound),
      (reason) => alive && forUrl === mediaUrl && onFail(reason)
    );
  }

  function onSyncResult(key, v) {
    syncResults[key] = v;
    rememberSync(key, v);
    log.info('Sincronia de legenda: ' + v.state + (v.state === 'shift' ? ' ' + signed(v.shift) + 's' : '') + (typeof v.conf === 'number' ? ' ' + Math.round(v.conf * 100) + '%' : '') + ' (' + v.via + ')');
    if (currentSub.kind !== 'addon') return;
    if (currentSub.id === key) {
      // A delay set by hand before this answer came was an attempt at the same correction: the
      // measured one takes its place instead of adding to it.
      if (v.state === 'shift' && savedDelay()) rememberDelay(0);
      const before = renderer.offset();
      if (applyDelay() !== before && v.state === 'shift') toast(t('Legenda ajustada em {n}s para acompanhar este arquivo.', { n: signed(v.shift) }), 5000);
    }
    replaceMisfit();
  }

  // The subtitle the app picked doesn't follow this file, and another in the same language does:
  // an add-on's that was found in time, else the file's own track (in time by nature).
  function replaceMisfit() {
    if (currentSub.kind !== 'addon' || !currentSub.auto) return;
    const mine = syncResults[currentSub.id];
    const cur = (addonSubs || []).find((s) => subKey(s) === currentSub.id);
    if (!mine || mine.state !== 'bad' || !cur) return;
    const fits = (addonSubs || [])
      .map((s, i) => ({ s: s, i: i, fit: syncRank(s) }))
      .filter((x) => x.fit < 2 && !failedSubs[subKey(x.s)] && lang.canon(x.s.lang) === lang.canon(cur.lang))
      .sort((a, b) => a.fit - b.fit || a.i - b.i);
    if (fits.length) selectAddonSub(fits[0].s, true);
    else {
      // Not while an add-on's subtitle in that language is still being tested: it may fit.
      const mineLang = lang.canon(cur.lang);
      if ((addonSubs || []).some((s) => lang.canon(s.lang) === mineLang && checker && checker.waiting(subKey(s)))) return;
      const wanted = wantedSubs();
      const own = subCandidates().filter(
        (c) => c.source === 'embedded' && wanted.indexOf(c.lang) >= 0 && lang.base(c.lang) === lang.base(mineLang) && trackselect.pickSub([c], { langs: [c.lang] })
      );
      if (!own.length) return;
      selectEmbeddedSub(own[0].index, true);
    }
    toast(t('Legenda trocada por uma que acompanha este arquivo.'), 5000);
  }

  // From the player's clock, four times a second.
  function tickSyncCheck(nowMs, now) {
    if (!syncOn()) return;
    if (moving()) playedTicks++;
    if (!checker) {
      // Needs the file's track list (so: the PC server, and a file that is all there) and the
      // add-ons' answers.
      if (playedTicks < SYNC_AFTER_TICKS || !embeddedAuto || addonSubs === null || !server.isAvailable()) return;
      checker = synccheck.Checker({ candidates: syncCandidates, track: syncTrack, sound: syncSound, known: seenSync(), onResult: onSyncResult });
      // Near the end there is too little left to compare with: an earlier stretch does as well.
      const d = videoEl.duration;
      checker.start(isFinite(d) && d > 900 ? Math.min(now, d - 780) : now);
    }
    checker.tick(hasPlayed && !hold && watch.pcMayRead(nowMs, false) && pcHasRoom(), now);
    if (syncHeld && !checker.needsTrack()) {
      syncHeld = false;
      pruneEmbLoaders();
    }
  }

  // For Settings → Playback diagnostics.
  function syncRow() {
    const decoder = ' · sound decoder: ' + audiodecode.status();
    if (!syncOn()) return { label: 'Subtitle sync test: off' };
    if (!checker) return { label: 'Subtitle sync test: not started', sub: (embeddedAuto ? 'waiting' : "no track list from the PC server") + decoder };
    const s = checker.summary();
    const how = s.via === 'track' ? 'built-in track #' + syncTrackIndex : 'the sound';
    let state = 'nothing to test';
    if (s.phase === 'off') state = 'stopped' + (s.why ? ': ' + s.why : '');
    else if (s.phase === 'ref') state = 'reading ' + how + (s.via === 'sound' ? ' ' + Math.round(s.loading * 100) + '%' : '');
    else if (s.phase === 'score') state = 'against ' + how + ', ' + fmtTime(s.from) + '–' + fmtTime(s.to);
    return {
      label: 'Subtitle sync test: ' + state,
      sub: s.tested + ' tested · ' + s.count.ok + ' in time · ' + s.count.shift + ' shifted · ' + s.count.bad + ' off · ' + s.count.unsure + ' unsure' + decoder,
    };
  }

  function nativeEmbeddedSub(index) {
    const id = mediaId();
    if (!id || !hasLuna()) {
      // mediaId pode demorar a existir logo após abrir o vídeo.
      setTimeout(() => alive && mediaId() && nativeEmbeddedSub(index), 1200);
      return;
    }
    substyle.applyNative(id, store.settings());
    luna('luna://com.webos.media', 'setSubtitleEnable', { mediaId: id, enable: true })
      .then(() => luna('luna://com.webos.media', 'selectTrack', { mediaId: id, type: 'text', index: index }))
      .then(() => {
        currentSub = { kind: 'embedded', index: index };
      })
      .catch((e) => toast(t('Falha na legenda embutida: {msg}', { msg: e.message })));
  }

  function disableEmbeddedSubs() {
    const id = mediaId();
    if (id && hasLuna() && currentSub.kind === 'embedded' && !currentSub.extracted) {
      luna('luna://com.webos.media', 'setSubtitleEnable', { mediaId: id, enable: false }).catch(() => {});
    }
  }

  function subsOff() {
    disableEmbeddedSubs();
    asscanvas.stop();
    renderer.clear();
    currentSub = { kind: 'off' };
    updateSubLoading();
  }

  // silent = the automatic pick: no toast, and a subtitle that fails makes way for the next match.
  function selectAddonSub(s, silent) {
    disableEmbeddedSubs();
    const key = subKey(s);
    currentSub = { kind: 'addon', id: key, auto: !!silent, loading: !silent };
    updateSubLoading();
    applyDelay();
    subFile(s)
      .then(
        (file) => {
          if (!alive || currentSub.id !== key) return;
          currentSub.loading = false;
          updateSubLoading();
          if (!file.cues.length) return subFailed(s, silent, t('Esta legenda está vazia ou em um formato que o app não lê.'));
          showSubFile(file);
          // Picked by hand: says so, and how far it was moved when the sync test found it off.
          const r = syncResults[key];
          if (!silent) toast(t('Legenda: {lang}', { lang: langName(s.lang) }) + (r && r.state === 'shift' ? '  ·  ' + t('ajustada em {n}s para acompanhar o arquivo', { n: signed(r.shift) }) : ''), r && r.state === 'shift' ? 5000 : undefined);
        },
        () => alive && currentSub.id === key && subFailed(s, silent, t('Não foi possível baixar a legenda.'))
      );
  }

  // An ASS/SSA file is drawn with its own fonts, colours and positions when the TV can run the
  // renderer (lib/asscanvas.js). If that fails, and for every other format, the app draws the text.
  function showSubFile(file) {
    asscanvas.stop();
    if (!file.ass || settings.assStyled === false || !asscanvas.supported()) return renderer.set(file.cues);
    const cs = currentSub;
    renderer.clear();
    asscanvas.start(videoEl, file.ass, {
      offset: renderer.offset(),
      onFail: () => {
        if (!alive || currentSub !== cs) return;
        renderer.set(file.cues);
        renderer.update(videoEl.currentTime);
      },
    });
  }

  function subFailed(s, silent, text) {
    failedSubs[subKey(s)] = true;
    currentSub.loading = false;
    updateSubLoading();
    if (!silent) return toast(text);
    subsOff();
    autoSub = { order: Infinity, tries: autoSub.tries + 1, forcedOnly: autoSub.forcedOnly };
    autoPick();
    if (currentSub.kind === 'off') toast(text); // nothing else to try
  }

  // Menus de faixas: lê as faixas embutidas só agora, quando o usuário pede.
  function withTracks(open) {
    if (embedded || !server.isAvailable()) return open();
    toast(t('Lendo as faixas do arquivo...'), 2500);
    loadEmbeddedTracks().then(() => alive && open());
  }

  function audioMenu() {
    if (fileAudio || triedTranscode) return withTracks(openAudioMenu);
    toast(t('Lendo as faixas do arquivo...'), 2500);
    readFileAudio().then((file) => alive && (file ? openAudioMenu() : withTracks(openAudioMenu)));
  }

  function openAudioMenu() {
    const list = audioTracks().map((tr, i) => ({
      label: langName(tr.lang) + (tr.title ? ' · ' + tr.title : ''),
      sub: [tr.format, tr.channels ? t('{n} canais', { n: tr.channels }) : '', tr.mute ? t('a TV não toca este formato') : ''].filter(Boolean).join(' · '),
      value: i,
      checked: tr.active,
    }));
    menu(t('Áudio'), list, {
      empty: server.isAvailable() ? t('Só uma faixa de áudio.') : t('Para listar as faixas, conecte o servidor do PC em Ajustes.'),
      onPick: (i) => {
        const picked = audioTracks()[i];
        if (picked && picked.lang && picked.lang !== 'und') rememberFor(AUDIO_CHOICES, picked.lang);
        autoDone.audio = true; // the viewer's pick stands
        audioByHand = true;
        selectAudio(i, !!(picked && picked.active));
        if (!canGiveTrack() && fileaudio.needsRestart()) toast(t('Se o som não mudar, reinicie a TV (segure o botão de ligar) e abra o app de novo.'), 6000);
        // A dub in the viewer's language needs no subtitles; the original language does.
        setTimeout(() => alive && autoPick(), 500);
      },
    });
  }

  function subsMenu() {
    withTracks(openSubsMenu);
  }

  function openSubsMenu() {
    const opts2 = [{ label: t('Desligada'), value: { kind: 'off' }, checked: currentSub.kind === 'off' }];
    // In this order: the file's tracks in a wanted language, add-on subtitles in a wanted
    // language, the file's other tracks, the other add-on subtitles. Inside a group, the wanted
    // languages keep their order (Brazilian Portuguese before Portuguese before the second choice).
    const pref = wantedSubs();
    const place = (code) => {
      const i = pref.indexOf(code);
      return i < 0 ? 99 : i;
    };
    // ...and inside a language, add-on subtitles found in time with this file before the untested,
    // those found not to follow it last.
    const byPlace = (a, b) => a.at - b.at || (a.fit || 0) - (b.fit || 0) || a.i - b.i;
    const own = ((embedded && embedded.subs) || [])
      .map((tr, i) => ({ tr: tr, i: i, at: place(lang.ofTrack(tr.lang, tr.label)) }))
      .filter((x) => !/PGS|VOBSUB|DVD/i.test(x.tr.codec || ''))
      .sort(byPlace);
    const others = (addonSubs || []).map((sub, i) => ({ sub: sub, i: i, at: place(lang.canon(sub.lang)), fit: syncRank(sub) })).sort(byPlace).slice(0, 60);
    const ownOption = (x) => ({
      label: langName(lang.ofTrack(x.tr.lang, x.tr.label)) + (x.tr.label ? ' · ' + x.tr.label : ''),
      sub: t('Embutida no arquivo') + (x.tr.codec ? ' · ' + x.tr.codec : ''),
      value: { kind: 'embedded', index: x.i },
      checked: currentSub.kind === 'embedded' && currentSub.index === x.i,
    });
    const addonOption = (x) => {
      const tag = syncTag(x.sub);
      return {
        label: langName(x.sub.lang),
        sub: (x.sub.addon || 'Addon') + (tag.text ? '  ·  ' + tag.text : ''),
        cls: tag.cls,
        value: { kind: 'addon', sub: x.sub },
        checked: currentSub.kind === 'addon' && currentSub.id === (x.sub.id || x.sub.url),
      };
    };
    const wanted = (x) => x.at < 99;
    const rest = (x) => x.at === 99;
    own.filter(wanted).forEach((x) => opts2.push(ownOption(x)));
    others.filter(wanted).forEach((x) => opts2.push(addonOption(x)));
    own.filter(rest).forEach((x) => opts2.push(ownOption(x)));
    others.filter(rest).forEach((x) => opts2.push(addonOption(x)));
    opts2.push({ label: t('Atraso da legenda: {n}s', { n: renderer.offset().toFixed(1) }), sub: t('Ajustar sincronia'), value: { kind: 'delay' } });
    opts2.push({ label: t('Tamanho: {n}%', { n: store.settings().subtitleSize || 100 }), value: { kind: 'size' } });
    menu(t('Legendas'), opts2, {
      empty: addonSubs === null ? t('Carregando legendas...') : t('Nenhuma legenda.'),
      onPick: (v) => {
        if (v.kind === 'off' || v.kind === 'embedded' || v.kind === 'addon') autoDone.sub = true;
        if (v.kind === 'off' || v.kind === 'embedded' || v.kind === 'addon') pendingEmbedded = null;
        if (v.kind === 'off') {
          subsOff();
          rememberChoice({ lang: 'off' });
        } else if (v.kind === 'embedded') {
          const tr = embedded.subs[v.index];
          // Remembered as "from the file": the next episodes load it in the background from the start.
          rememberChoice({ lang: lang.ofTrack(tr.lang, tr.label), embedded: true });
          selectEmbeddedSub(v.index);
        } else if (v.kind === 'addon') {
          rememberChoice({ lang: lang.canon(v.sub.lang), addon: v.sub.addon });
          selectAddonSub(v.sub);
        }
        if (v.kind === 'off' || v.kind === 'embedded' || v.kind === 'addon') refreshPreload();
        else if (v.kind === 'delay') delayMenu();
        else if (v.kind === 'size') sizeMenu();
      },
    });
  }

  function delayMenu() {
    const vals = [-5, -3, -2, -1, -0.5, -0.25, 0, 0.25, 0.5, 1, 2, 3, 5];
    menu(
      t('Atraso da legenda'),
      vals.map((v) => ({ label: (v > 0 ? '+' : '') + v + 's', sub: v < 0 ? t('Legenda aparece antes') : v > 0 ? t('Legenda aparece depois') : t('Sem ajuste'), value: v, checked: renderer.offset() === v })),
      { onPick: (v) => setSubDelay(v) }
    );
  }

  function sizeMenu() {
    const vals = [70, 85, 100, 115, 130, 150];
    const cur = store.settings().subtitleSize || 100;
    menu(
      t('Tamanho da legenda'),
      vals.map((v) => ({ label: v + '%', value: v, checked: v === cur })),
      {
        onPick: (v) => {
          const next = store.saveSettings({ subtitleSize: v });
          substyle.apply(subsEl, next);
          if (currentSub.kind === 'embedded') substyle.applyNative(mediaId(), next);
        },
      }
    );
  }

  function sourcesMenu() {
    const list = (opts.streams || []).map((s, i) => ({
      label: ((s.name || s.addon || '') + '').replace(/\n/g, ' '),
      sub: ((s.title || s.description || '') + '').replace(/\n/g, ' · '),
      value: i,
      checked: s === stream,
    }));
    menu(t('Fontes'), list, {
      onPick: (i) => {
        const s = opts.streams[i];
        if (!s || s === stream) return;
        if (server.needsServer(s) && !server.isAvailable()) return toast(t('Essa fonte precisa do servidor do PC.'));
        saveProgress();
        pendingStart = videoEl.currentTime * 1000;
        stream = s;
        handPick = null;
        triedTranscode = false;
        autoDone = { sub: false, audio: false };
        start();
      },
    });
  }

  // Próximo episódio: mantém o mesmo "bingeGroup" (mesma qualidade/fonte) quando possível.
  let searching = false;
  function playNext() {
    const nv = nextVideo();
    if (!nv || searching || changing) return;
    searching = true;
    saveProgress();
    const group = stream.behaviorHints && stream.behaviorHints.bingeGroup;
    showSpinner(true);
    message(t('Procurando o próximo episódio...'));
    addons.fetchStreams(meta.type, nv.id).then((list) => {
      searching = false;
      if (!alive) return;
      const match = group ? list.find((s) => s.behaviorHints && s.behaviorHints.bingeGroup === group) : null;
      if (match && (!server.needsServer(match) || server.isAvailable())) {
        video = nv;
        stream = match;
        handPick = null;
        opts.streams = list;
        pendingStart = 0;
        triedTranscode = false;
        autoDone = { sub: false, audio: false };
        start();
      } else {
        router.pop();
        openDetails(meta.type, meta.id, { videoId: nv.id, autoStreams: true });
      }
    }).catch(() => (searching = false));
  }

  // ---------- Progresso ----------
  function saveProgress() {
    const d = videoEl.duration;
    if (changing || !(d > 0) || !isFinite(d) || !videoEl.currentTime) return;
    const delta = watchedDelta;
    watchedDelta = 0;
    if (meta.id === 'dev') return; // teste de desenvolvimento: não mexe na biblioteca
    watched.record(video.id, videoEl.currentTime / d);
    const next = nextVideo();
    stremio.saveProgress(meta, video.id, videoEl.currentTime * 1000, d * 1000, delta, next && next.id);
  }

  // ---------- Teclas ----------
  function onKey(e) {
    const k = e.keyCode;
    const cur = nav.current();
    if (upNextTimer && (k === KEY.BACK || k === KEY.ESC || k === KEY.BACKSPACE)) {
      upNextStop(true);
      return true;
    }
    if (upNextTimer && cur && upNextBox.contains(cur)) return false; // arrows/OK on the card
    if (k === KEY.CH_UP || k === KEY.YELLOW) {
      nudgeSubs(1);
      return true;
    }
    if (k === KEY.CH_DOWN || k === KEY.BLUE) {
      nudgeSubs(-1);
      return true;
    }
    switch (k) {
      case KEY.PLAY:
        videoEl.play();
        showControls();
        return true;
      case KEY.PAUSE:
        if (hold) {
          endHold(false); // stays paused
          showSpinner(false);
        }
        videoEl.pause();
        return true;
      case KEY.PLAYPAUSE:
        togglePlay();
        return true;
      case KEY.STOP:
        close();
        return true;
      case KEY.FF:
        seekBy(1);
        return true;
      case KEY.RW:
        seekBy(-1);
        return true;
      case KEY.BACK:
      case KEY.ESC:
      case KEY.BACKSPACE:
        if (seekTarget !== null) cancelSeek();
        else if (activeSeg && !controlsOn) dismissSkip();
        else if (controlsOn && !videoEl.paused) hideControls();
        else close();
        return true;
    }
    if (!controlsOn && activeSeg) {
      if (k === KEY.ENTER) {
        doSkip();
        return true;
      }
    }
    if (!controlsOn) {
      if (k === KEY.LEFT) seekBy(-1);
      else if (k === KEY.RIGHT) seekBy(1);
      else if (k === KEY.ENTER) togglePlay();
      else if (k === KEY.DOWN) showControls(playBtn);
      else showControls(bar);
      return true;
    }
    scheduleHide();
    if (cur === bar) {
      if (k === KEY.LEFT) {
        seekBy(-1);
        return true;
      }
      if (k === KEY.RIGHT) {
        seekBy(1);
        return true;
      }
      if (k === KEY.UP) {
        hideControls();
        return true;
      }
    }
    return false;
  }

  function close() {
    saveProgress();
    router.pop();
  }

  return {
    el: el,
    onKey: onKey,
    onShow: () => {
      if (!ticker) {
        start();
        ticker = setInterval(() => {
          if (controlsOn) updateTimes();
          renderer.update(videoEl.currentTime);
          checkSkip();
          if (!nativeOffDone && !(currentSub.kind === 'embedded' && !currentSub.extracted)) nativeSubsOff();
          const now = videoEl.currentTime;
          const nowMs = Date.now();
          onStall(watch.tick(nowMs, now, moving(), pcReading()));
          tickRenew(nowMs, now);
          // The PC reads the file for subtitles only while the video itself has all it needs.
          Object.keys(embLoaders).forEach((i) => {
            const shown = !!currentSub.extracted && currentSub.index === Number(i);
            if (hasPlayed && !hold && watch.pcMayRead(nowMs, shown) && (pcHasRoom() || (shown && runsOut(embLoaders[i], now)))) embLoaders[i].want(heldForSync(Number(i)) ? checker.wantAt() : now);
            else embLoaders[i].rest();
          });
          tickSyncCheck(nowMs, now);
          // Every second while the PC takes its part of the line, so that it lets go in time.
          if (fed && ticks % 4 === 2 && pcReading()) askSteady();
          if (++ticks % 20 === 0 && hasPlayed) {
            if (moving()) sampleAhead();
            if (fed) askSteady().then(() => alive && noteStream());
            else noteStream();
          }
          if (pendingEmbedded && embLoaders[pendingEmbedded.index] && embLoaders[pendingEmbedded.index].covers(now)) showExtracted(pendingEmbedded.index, true);
          updateSubLoading();
        }, 250);
        saveTimer = setInterval(() => {
          if (!videoEl.paused) saveProgress();
        }, SAVE_MS);
        watchTimer = setInterval(watchdog, 2000);
        // Build de desenvolvimento: estado do buffer a cada 10s no log remoto.
        if (__KAI_DEVLOG__) statusTimer = setInterval(() => !videoEl.paused && diag('status'), 10000);
        if (log.remote()) live = livetrace.start({ video: videoEl, moving: moving, loadedTo: loadedTo, helper: () => (fed && helperFile ? fileaudio.steadyStatus(helperFile, videoEl.duration) : null), log: log });
      }
      showControls(bar);
    },
    onBack: () => {
      close();
      return true;
    },
    destroy: () => {
      alive = false;
      if (hold) clearInterval(hold.timer);
      clearInterval(nowTimer);
      phone.onSeek(null);
      phone.nowPlaying(null);
      clearInterval(ticker);
      clearInterval(saveTimer);
      clearInterval(watchTimer);
      clearInterval(statusTimer);
      if (live) live.stop();
      clearTimeout(hideTimer);
      clearTimeout(seekCommitTimer);
      clearInterval(helperTimer);
      disableEmbeddedSubs();
      asscanvas.stop();
      stopEmbLoaders(); // or the PC would go on downloading the film after it is closed
      if (checker) checker.stop();
      if (hasPlayed) noteStream();
      probe.streamOver();
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (e) {
        /* ignore */
      }
    },
  };
}
