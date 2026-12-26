var REMOTE_PAGE = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#0d0b14\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<title>Stremio Kai remote</title>\n<style>\n  :root { --bg: #0d0b14; --card: #1b1826; --key: #262236; --text: #f2f0f8; --muted: #9a94ad; --accent: #7b5bf5; }\n  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }\n  html, body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.4 system-ui, -apple-system, \"Segoe UI\", Roboto, \"Noto Sans Arabic\", sans-serif; }\n  body { min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom)); }\n  header { width: 100%; max-width: 420px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }\n  .brand { font-size: 20px; } .brand b { color: #9d85ff; }\n  .status { font-size: 13px; color: var(--muted); }\n  .status.ok { color: #8fe3aa; } .status.bad { color: #ff8f8f; }\n  main { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 22px; }\n  button { font: inherit; color: var(--text); background: var(--key); border: 0; border-radius: 18px; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; }\n  button:active { transform: scale(0.96); background: #332d47; }\n  .pad { position: relative; width: min(300px, 78vw); height: min(300px, 78vw); margin: 4px auto 0; border-radius: 50%; background: var(--card); }\n  .pad button { position: absolute; width: 33%; height: 33%; border-radius: 50%; background: transparent; font-size: 30px; color: #d8d2ea; }\n  .pad button:active { background: rgba(255,255,255,0.08); }\n  .pad .up { top: 2%; left: 33.5%; } .pad .down { bottom: 2%; left: 33.5%; }\n  .pad .left { left: 2%; top: 33.5%; } .pad .right { right: 2%; top: 33.5%; }\n  .pad .ok { left: 31%; top: 31%; width: 38%; height: 38%; background: var(--accent); color: #fff; font-size: 20px; font-weight: 700; }\n  .pad .ok:active { background: #6847e8; }\n  .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }\n  .row.two { grid-template-columns: 1fr 1fr; }\n  .row button { height: 58px; font-size: 22px; }\n  .row button small { display: block; font-size: 11px; color: var(--muted); margin-top: 2px; }\n  .type { display: flex; gap: 10px; }\n  .type input { flex: 1; min-width: 0; font: inherit; color: var(--text); background: var(--card); border: 2px solid #2d2840; border-radius: 16px; padding: 14px 16px; outline: none; }\n  .type input:focus { border-color: var(--accent); }\n  .type button { padding: 0 20px; background: var(--accent); font-weight: 700; }\n  .hint { color: var(--muted); font-size: 13px; text-align: center; margin: -10px 0 0; }\n  .tabs { width: 100%; max-width: 420px; display: flex; gap: 8px; margin-bottom: 18px; }\n  .tabs button { flex: 1; height: 42px; border-radius: 14px; font-weight: 600; }\n  .tabs button.on { background: var(--accent); }\n  body.locked .tabs { display: none; }\n  body.tab-browse main { display: none; }\n  .browse { width: 100%; max-width: 420px; }\n  .browse[hidden] { display: none; }\n  .browse h2 { font-size: 16px; margin: 6px 0 10px; }\n  .browse .strip { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 14px; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; }\n  .browse .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }\n  .browse .grid .item { max-width: none; }\n  .browse .item { flex: 0 0 31%; max-width: 31%; min-width: 0; overflow: hidden; scroll-snap-align: start; background: none; padding: 0; border-radius: 12px; text-align: left; color: var(--text); }\n  .browse .item img, .browse .item .ph { width: 100%; aspect-ratio: 2 / 3; object-fit: cover; border-radius: 12px; background: var(--card); display: block; }\n  .browse .item .t { font-size: 12px; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .browse .item .s { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .browse .item .bar { height: 3px; background: #2d2840; border-radius: 2px; margin-top: 4px; }\n  .browse .item .bar i { display: block; height: 100%; background: var(--accent); border-radius: 2px; }\n  .browse .empty { color: var(--muted); font-size: 14px; text-align: center; padding: 40px 0; }\n  .now { display: flex; gap: 14px; background: var(--card); border-radius: 18px; padding: 12px; }\n  .now[hidden] { display: none; }\n  .now img { width: 74px; height: 110px; object-fit: cover; border-radius: 10px; background: #2d2840; flex-shrink: 0; }\n  .np-info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; }\n  .np-title { font-weight: 700; font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .np-ep { color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 17px; }\n  .np-info input[type=range] { width: 100%; margin: 10px 0 4px; accent-color: var(--accent); }\n  .np-times { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }\n  .np-times button { width: 46px; height: 34px; border-radius: 12px; font-size: 16px; }\n  .type .mic { padding: 0 16px; background: var(--key); font-size: 22px; }\n  .type .mic.on { background: #e5484d; }\n  .pin { display: none; flex-direction: column; gap: 14px; align-items: center; text-align: center; padding-top: 30px; }\n  .pin input { width: 200px; text-align: center; font-size: 34px; letter-spacing: 12px; color: var(--text); background: var(--card); border: 2px solid #2d2840; border-radius: 16px; padding: 12px; outline: none; }\n  .pin button { padding: 14px 40px; background: var(--accent); font-weight: 700; }\n  body.locked main { display: none; } body.locked .pin { display: flex; }\n</style>\n</head>\n<body class=\"locked\">\n<header>\n  <div class=\"brand\">Stremio <b>Kai</b> remote</div>\n  <div class=\"status\" id=\"status\">…</div>\n</header>\n\n<section class=\"pin\">\n  <div>Enter the PIN shown on the TV<br><small style=\"color:var(--muted)\">Settings → Phone remote</small></div>\n  <input id=\"pin\" inputmode=\"numeric\" maxlength=\"4\" autocomplete=\"off\" placeholder=\"····\">\n  <button id=\"pinGo\">Connect</button>\n</section>\n\n<nav class=\"tabs\" id=\"tabs\">\n  <button class=\"on\" data-tab=\"remote\">Remote</button>\n  <button data-tab=\"browse\">Browse</button>\n</nav>\n\n<section class=\"browse\" id=\"browse\" hidden></section>\n\n<main>\n  <section class=\"now\" id=\"now\" hidden>\n    <img id=\"npPoster\" alt=\"\">\n    <div class=\"np-info\">\n      <div class=\"np-title\" id=\"npTitle\"></div>\n      <div class=\"np-ep\" id=\"npEp\"></div>\n      <input type=\"range\" id=\"npSeek\" min=\"0\" max=\"100\" value=\"0\">\n      <div class=\"np-times\"><span id=\"npPos\">0:00</span><button id=\"npPlay\" data-key=\"10252\">⏯</button><span id=\"npDur\">0:00</span></div>\n    </div>\n  </section>\n  <div class=\"pad\">\n    <button class=\"up\" data-key=\"38\" aria-label=\"Up\">▲</button>\n    <button class=\"left\" data-key=\"37\" aria-label=\"Left\">◀</button>\n    <button class=\"ok\" data-key=\"13\">OK</button>\n    <button class=\"right\" data-key=\"39\" aria-label=\"Right\">▶</button>\n    <button class=\"down\" data-key=\"40\" aria-label=\"Down\">▼</button>\n  </div>\n  <div class=\"row\">\n    <button data-key=\"10009\">↩<small>Back</small></button>\n    <button data-key=\"10252\">⏯<small>Play / pause</small></button>\n    <button data-key=\"413\">⏹<small>Stop</small></button>\n  </div>\n  <div class=\"row two\">\n    <button data-key=\"412\">⏪<small>Rewind</small></button>\n    <button data-key=\"417\">⏩<small>Forward</small></button>\n  </div>\n  <div class=\"row\">\n    <button data-vol=\"down\">🔉<small>Volume −</small></button>\n    <button data-vol=\"mute\">🔇<small>Mute</small></button>\n    <button data-vol=\"up\">🔊<small>Volume +</small></button>\n  </div>\n  <div class=\"row two\">\n    <button data-key=\"428\">⏪ Aa<small>Subtitles earlier</small></button>\n    <button data-key=\"427\">Aa ⏩<small>Subtitles later</small></button>\n  </div>\n  <form class=\"type\" id=\"searchForm\">\n    <input id=\"query\" type=\"search\" placeholder=\"Search on the TV…\" autocomplete=\"off\" enterkeyhint=\"search\">\n    <button type=\"button\" id=\"mic\" class=\"mic\" aria-label=\"Voice search\" hidden>🎤</button>\n    <button type=\"submit\">Search</button>\n  </form>\n  <p class=\"hint\" id=\"voiceHint\">Speak your search: tap 🎤 on your phone's keyboard, or the mic button.</p>\n  <form class=\"type\" id=\"typeForm\">\n    <input id=\"text\" placeholder=\"Type on the TV…\" autocomplete=\"off\" enterkeyhint=\"send\">\n    <button type=\"submit\">Send</button>\n  </form>\n  <p class=\"hint\">Typing fills the selected text box on the TV (search, sign-in…).</p>\n</main>\n\n<script>\n(function () {\n  var pin = '';\n  var statusEl = document.getElementById('status');\n  function status(text, cls) { statusEl.textContent = text; statusEl.className = 'status ' + (cls || ''); }\n\n  // The QR code on the TV opens this page with #pin=1234, so scanning connects straight away.\n  var m = location.hash.match(/pin=(\\d{4})/);\n  try { pin = (m && m[1]) || localStorage.getItem('kaiRemotePin') || ''; } catch (e) { pin = (m && m[1]) || ''; }\n  if (m) history.replaceState(null, '', location.pathname);\n\n  function check(p) {\n    return fetch('/api/check?pin=' + encodeURIComponent(p)).then(function (r) { return r.ok; }).catch(function () { return false; });\n  }\n  function unlock(p) {\n    return check(p).then(function (ok) {\n      if (!ok) { status('Wrong PIN', 'bad'); document.body.classList.add('locked'); return false; }\n      pin = p;\n      try { localStorage.setItem('kaiRemotePin', p); } catch (e) {}\n      document.body.classList.remove('locked');\n      status('Connected', 'ok');\n      refreshNow();\n      return true;\n    });\n  }\n  document.getElementById('pinGo').onclick = function () { unlock(document.getElementById('pin').value.trim()); };\n  document.getElementById('pin').onkeydown = function (e) { if (e.key === 'Enter') unlock(this.value.trim()); };\n\n  function post(url, body) {\n    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'pin=' + encodeURIComponent(pin), { method: 'POST', body: body || '' })\n      .then(function (r) {\n        if (r.status === 401) { status('PIN changed: enter it again', 'bad'); document.body.classList.add('locked'); }\n        else status('Connected', 'ok');\n      })\n      .catch(function () { status('TV not reachable', 'bad'); });\n  }\n\n  // Holding an arrow repeats it, like the real remote.\n  Array.prototype.forEach.call(document.querySelectorAll('[data-key]'), function (b) {\n    var code = b.getAttribute('data-key');\n    var repeat = null, delay = null;\n    var arrow = /^3[7-9]$|^40$/.test(code);\n    function stop() { clearTimeout(delay); clearInterval(repeat); delay = repeat = null; }\n    b.addEventListener('pointerdown', function (e) {\n      e.preventDefault();\n      if (navigator.vibrate) navigator.vibrate(10);\n      post('/api/key?code=' + code);\n      if (arrow) delay = setTimeout(function () { repeat = setInterval(function () { post('/api/key?code=' + code); }, 140); }, 400);\n    });\n    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stop); });\n  });\n\n  document.getElementById('typeForm').onsubmit = function (e) {\n    e.preventDefault();\n    var input = document.getElementById('text');\n    if (!input.value) return;\n    post('/api/text?submit=1', input.value).then(function () { input.value = ''; });\n  };\n\n  // ---- Browse: Continue watching, New episodes and Library from the TV; tap to open on the TV ----\n  var browseEl = document.getElementById('browse');\n  Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {\n    b.onclick = function () {\n      var browse = b.getAttribute('data-tab') === 'browse';\n      document.body.classList.toggle('tab-browse', browse);\n      browseEl.hidden = !browse;\n      Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (x) { x.classList.toggle('on', x === b); });\n      if (browse) loadBrowse();\n    };\n  });\n  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }\n  function item(it) {\n    var b = el('button', 'item');\n    if (it.poster) { var im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = it.poster; b.appendChild(im); } else b.appendChild(el('div', 'ph'));\n    b.appendChild(el('div', 't', it.name));\n    if (it.sub) b.appendChild(el('div', 's', it.sub));\n    if (it.progress) { var bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.round(it.progress * 100) + '%'; bar.appendChild(fill); b.appendChild(bar); }\n    b.onclick = function () {\n      if (navigator.vibrate) navigator.vibrate(15);\n      post('/api/open?type=' + encodeURIComponent(it.type) + '&id=' + encodeURIComponent(it.id) + (it.video ? '&video=' + encodeURIComponent(it.video) : ''))\n        .then(function () { status('Opening on the TV…', 'ok'); });\n    };\n    return b;\n  }\n  function loadBrowse() {\n    fetch('/api/browse?pin=' + encodeURIComponent(pin)).then(function (r) { return r.json(); }).then(function (d) {\n      browseEl.innerHTML = '';\n      var labels = d.labels || {};\n      var any = false;\n      [['continueWatching', 'strip'], ['newEpisodes', 'strip'], ['library', 'grid']].forEach(function (sec) {\n        var list = d[sec[0]] || [];\n        if (!list.length) return;\n        any = true;\n        browseEl.appendChild(el('h2', '', labels[sec[0]] || sec[0]));\n        var box = el('div', sec[1]);\n        list.forEach(function (it) { box.appendChild(item(it)); });\n        browseEl.appendChild(box);\n      });\n      if (!any) browseEl.appendChild(el('div', 'empty', 'Nothing yet: open the app on the TV and sign in to your Stremio account.'));\n    }).catch(function () { status('TV not reachable', 'bad'); });\n  }\n\n  // Volume: the TV's own volume, through the TV.\n  Array.prototype.forEach.call(document.querySelectorAll('[data-vol]'), function (b) {\n    b.addEventListener('click', function () {\n      if (navigator.vibrate) navigator.vibrate(10);\n      fetch('/api/volume?dir=' + b.getAttribute('data-vol') + '&pin=' + encodeURIComponent(pin), { method: 'POST' })\n        .then(function (r) { return r.json(); })\n        .then(function (r) { if (r.ok) status('Connected', 'ok'); else status(/allow/.test(r.error || '') ? 'Allow the remote on the TV' : 'Volume not available', 'bad'); })\n        .catch(function () { status('TV not reachable', 'bad'); });\n    });\n  });\n\n  // Now playing: poster, title and a progress bar you can drag to jump.\n  var nowEl = document.getElementById('now'), seek = document.getElementById('npSeek'), dragging = false, lastPoster = '';\n  function fmt(sec) {\n    sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;\n    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;\n  }\n  function refreshNow() {\n    if (!pin || document.body.classList.contains('locked') || document.hidden) return;\n    fetch('/api/state?pin=' + encodeURIComponent(pin)).then(function (r) { return r.json(); }).then(function (r) {\n      var p = r.playing;\n      nowEl.hidden = !p;\n      if (!p) return;\n      document.getElementById('npTitle').textContent = p.title;\n      document.getElementById('npEp').textContent = p.episode || '';\n      if (p.poster && p.poster !== lastPoster) { document.getElementById('npPoster').src = lastPoster = p.poster; }\n      document.getElementById('npDur').textContent = fmt(p.duration);\n      document.getElementById('npPlay').textContent = p.paused ? '▶' : '⏸';\n      if (!dragging && p.duration) {\n        // The TV reports every few seconds; move the bar along in between.\n        var pos = p.paused ? p.position : p.position + (Date.now() - r.at) / 1000;\n        seek.max = p.duration; seek.value = Math.min(pos, p.duration);\n        document.getElementById('npPos').textContent = fmt(pos);\n      }\n    }).catch(function () {});\n  }\n  seek.addEventListener('input', function () { dragging = true; document.getElementById('npPos').textContent = fmt(seek.value); });\n  seek.addEventListener('change', function () {\n    dragging = false;\n    post('/api/seek?to=' + Math.floor(seek.value));\n  });\n  setInterval(refreshNow, 2000);\n\n  // Search on the TV from anywhere in the app (typed, keyboard dictation, or the mic button).\n  var query = document.getElementById('query');\n  function search(q) {\n    q = (q || '').trim();\n    if (q.length < 2) return;\n    post('/api/search', q).then(function () { query.value = ''; status('Searching on the TV…', 'ok'); });\n  }\n  document.getElementById('searchForm').onsubmit = function (e) { e.preventDefault(); search(query.value); };\n\n  // The browser's speech recognition only runs on secure (https) pages; on the TV's local\n  // address the keyboard's own dictation button does the same job, so the hint stays.\n  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;\n  if (!(Rec && window.isSecureContext)) document.getElementById('voiceHint').textContent = \"Speak your search: tap 🎤 on your phone's keyboard, then Search.\";\n  if (Rec && window.isSecureContext) {\n    var mic = document.getElementById('mic');\n    mic.hidden = false;\n    mic.onclick = function () {\n      var r = new Rec();\n      r.lang = navigator.language || 'en-US';\n      r.interimResults = false;\n      mic.classList.add('on');\n      r.onresult = function (e) { var q = e.results[0][0].transcript; query.value = q; search(q); };\n      r.onend = function () { mic.classList.remove('on'); };\n      r.onerror = function () { mic.classList.remove('on'); status('Mic not available: use the keyboard 🎤', 'bad'); };\n      r.start();\n    };\n  }\n\n  if (pin) unlock(pin); else status('Locked');\n})();\n</script>\n</body>\n</html>\n";
var FILETRACKS = (function () {
var module = { exports: {} };
(function (module) {
// Audio tracks of a film, for the TV helper (remote-service.js; the build puts both in one file).
//
// Samsung's web player lists a file's audio tracks and accepts a change of track, but on many files
// it goes on playing the first one (Plex and Jellyfin met the same thing). So the TV is given a file
// whose only audio track is the wanted one: this reads the file's header, and passes the file on with
// the other audio tracks labelled as something a player skips. The new label takes the same room as
// the old one (two bytes per track in an MKV, four in an MP4), so nothing in the file moves: sizes,
// the seek index and every other byte stay as they are. Nothing is converted, the PC is not needed.
//
// Runs on the TV's old Node.js, so plain ES5.
'use strict';

var http = require('http');
var https = require('https');
var urls = require('url');

var CHUNK = 256 * 1024; // read from the file at a time while looking for the tracks
var MAX_READ = 24 * 1024 * 1024; // gives up on a header bigger than this
var MAX_TRACKS_ELEMENT = 8 * 1024 * 1024;

// ---------- Reading the header ----------
// read(offset, length, cb(err, buffer)): the buffer is shorter at the end of the file.
// cb(err, { kind, audio: [{ lang, title, codec, channels, isDefault, hide, keep }] }), where hide and
// keep are the changes ([{ at, bytes }]) that hide the track, or make sure it is played.
function readTracks(read, cb) {
  read(0, 64, function (err, head) {
    if (err) return cb(err);
    if (head.length >= 4 && head.readUInt32BE(0) === 0x1a45dfa3) return readMkv(read, cb);
    if (head.length >= 8 && /^(ftyp|moov|free|skip|wide|mdat)$/.test(head.toString('binary', 4, 8))) return readMp4(read, cb);
    cb(new Error('not an MKV or MP4'));
  });
}

// ---- MKV / WebM ----
// An element: { id, size (-1 = unknown), data: where its content starts, at }, or null when `buf`
// (which starts at `base` in the file) ends before the element's header does.
function element(buf, pos, base) {
  var first = buf[pos];
  if (pos >= buf.length) return null;
  var idLen = first & 0x80 ? 1 : first & 0x40 ? 2 : first & 0x20 ? 3 : first & 0x10 ? 4 : 0;
  if (!idLen) throw new Error('damaged MKV header');
  if (pos + idLen >= buf.length) return null;
  var id = 0;
  var i;
  for (i = 0; i < idLen; i++) id = id * 256 + buf[pos + i];
  var p = pos + idLen;
  var len = 1;
  var mask = 0x80;
  while (len <= 8 && !(buf[p] & mask)) {
    len++;
    mask >>= 1;
  }
  if (len > 8) throw new Error('damaged MKV header');
  if (p + len > buf.length) return null;
  var size = buf[p] & (mask - 1);
  var unknown = size === mask - 1;
  for (i = 1; i < len; i++) {
    size = size * 256 + buf[p + i];
    if (buf[p + i] !== 0xff) unknown = false;
  }
  return { id: id, size: unknown ? -1 : size, at: base + pos, data: base + p + len };
}

function uint(buf) {
  var v = 0;
  for (var i = 0; i < buf.length; i++) v = v * 256 + buf[i];
  return v;
}

function text(buf) {
  return buf.toString('utf8').replace(/\0+$/, '');
}

// Calls fn(element, content) for each child in a buffer that starts at `base` in the file.
function children(buf, base, fn) {
  var pos = 0;
  while (pos < buf.length) {
    var e = element(buf, pos, base);
    if (!e || e.size < 0) return;
    fn(e, buf.slice(e.data - base, e.data - base + e.size));
    pos = e.data - base + e.size;
  }
}

function readMkv(read, cb) {
  var segment = 0; // where the Segment's content starts: the index counts from there
  var tracksAt = -1; // from the index
  var steps = 0;

  function at(pos) {
    if (++steps > 200) return cb(new Error('no track list in the MKV'));
    read(pos, 16, function (err, buf) {
      if (err) return cb(err);
      var e;
      try {
        e = element(buf, 0, pos);
      } catch (x) {
        return cb(x);
      }
      if (!e) return elsewhere();
      if (e.id === 0x18538067) {
        segment = e.data;
        return at(e.data);
      }
      if (e.id === 0x1654ae6b) return tracks(e);
      if (e.id === 0x114d9b74 && e.size > 0 && e.size < 65536) return index(e);
      if (e.id === 0x1f43b675 || e.size < 0) return elsewhere(); // the film itself begins
      at(e.data + e.size);
    });
  }

  // The track list was not before the film: the index says where it is.
  function elsewhere() {
    var pos = tracksAt;
    tracksAt = -1;
    if (pos < 0) return cb(new Error('no track list in the MKV'));
    at(pos);
  }

  function index(e) {
    read(e.data, e.size, function (err, buf) {
      if (err) return cb(err);
      try {
        children(buf, e.data, function (seek, body) {
          if (seek.id !== 0x4dbb) return;
          var id = 0;
          var where = -1;
          children(body, seek.data, function (x, v) {
            if (x.id === 0x53ab) id = uint(v);
            if (x.id === 0x53ac) where = uint(v);
          });
          if (id === 0x1654ae6b && where >= 0) tracksAt = segment + where;
        });
      } catch (x) {
        /* the walk goes on without it */
      }
      at(e.data + e.size);
    });
  }

  function tracks(e) {
    if (e.size <= 0 || e.size > MAX_TRACKS_ELEMENT) return cb(new Error('unusual MKV track list'));
    read(e.data, e.size, function (err, buf) {
      if (err) return cb(err);
      if (buf.length < e.size) return cb(new Error('the MKV track list is cut short'));
      var out = { kind: 'mkv', audio: [], always: [] };
      try {
        children(buf, e.data, function (entry, body) {
          // The list's checksum would no longer be right: it becomes padding too.
          if (entry.id === 0xbf) out.always.push({ at: entry.at, bytes: [0xec] });
          if (entry.id !== 0xae) return;
          var tr = mkvTrack(entry, body);
          if (tr) out.audio.push(tr);
        });
      } catch (x) {
        return cb(x);
      }
      cb(null, out);
    });
  }

  at(0);
}

// To hide a track its entry stays, with another type ("control") and its sound settings turned into
// padding. Tried on FFmpeg and GStreamer, the two readers TVs are built on: with the whole entry
// gone FFmpeg stumbles over the track's data and loses the rest with it, and with only the type
// changed GStreamer still plays the track because of its sound settings.
function mkvTrack(entry, body) {
  var type = 0;
  var lang = 'eng'; // the format's default, left out of the file
  var tag = ''; // the newer, more exact code ("pt-BR")
  var tr = { lang: '', title: '', codec: '', channels: 1, isDefault: true, hide: [], keep: [] };
  children(body, entry.data, function (e, v) {
    if (e.id === 0x83) {
      type = uint(v);
      tr.hide.push({ at: e.data + e.size - 1, bytes: [0x20] });
    } else if (e.id === 0xbf) tr.hide.push({ at: e.at, bytes: [0xec] }); // the entry's own checksum
    else if (e.id === 0x22b59c) lang = text(v);
    else if (e.id === 0x22b59d) tag = text(v);
    else if (e.id === 0x536e) tr.title = text(v);
    else if (e.id === 0x86) tr.codec = text(v);
    else if (e.id === 0x88) tr.isDefault = uint(v) !== 0;
    else if (e.id === 0xb9 && e.size > 0 && uint(v) === 0) tr.keep.push({ at: e.data + e.size - 1, bytes: [1] }); // marked "disabled"
    else if (e.id === 0xe1) {
      tr.hide.push({ at: e.at, bytes: [0xec] });
      children(v, e.data, function (a, n) {
        if (a.id === 0x9f) tr.channels = uint(n);
      });
    }
  });
  tr.lang = tag || lang;
  return type === 2 ? tr : null;
}

// ---- MP4 / MOV ----
// Goes through the boxes between two places in the file: each(box, next) and done(err) at the end.
// A box: { type, at, data: where its content starts, end }.
function boxes(read, from, end, each, done) {
  var steps = 0;
  function at(pos) {
    if (!isFinite(pos) || pos + 8 > end) return done(null);
    if (++steps > 400) return done(new Error('unusual MP4 header'));
    read(pos, 16, function (err, buf) {
      if (err) return done(err);
      if (buf.length < 8) return done(null);
      var size = buf.readUInt32BE(0);
      var head = 8;
      if (size === 1 && buf.length >= 16) {
        size = buf.readUInt32BE(8) * 4294967296 + buf.readUInt32BE(12);
        head = 16;
      } else if (size === 0) size = end - pos; // up to the end
      if (size < head) return done(new Error('damaged MP4 header'));
      var box = { type: buf.toString('binary', 4, 8), at: pos, data: pos + head, end: pos + size };
      each(box, function () {
        at(box.end);
      });
    });
  }
  at(from);
}

function readMp4(read, cb) {
  var out = { kind: 'mp4', audio: [], always: [] };
  var found = false;
  boxes(
    read,
    0,
    Infinity,
    function (box, next) {
      if (box.type !== 'moov') return next();
      found = true;
      if (!isFinite(box.end)) return cb(new Error('unusual MP4 header'));
      boxes(
        read,
        box.data,
        box.end,
        function (b, more) {
          if (b.type === 'mvex') return cb(new Error('MP4 in fragments'));
          if (b.type !== 'trak') return more();
          mp4Track(read, b, function (err, tr) {
            if (err) return cb(err);
            if (tr) out.audio.push(tr);
            more();
          });
        },
        function (err) {
          cb(err, err ? undefined : out);
        }
      );
    },
    function (err) {
      if (!found) cb(err || new Error('no track list in the MP4'));
    }
  );
}

function mp4Track(read, trak, cb) {
  var type = '';
  var tag = '';
  var tr = { lang: '', title: '', codec: '', channels: 0, isDefault: false, hide: [{ at: trak.at + 4, bytes: [0x66, 0x72, 0x65, 0x65] }], keep: [] }; // "free"
  function content(box, most, fn) {
    read(box.data, Math.min(most, box.end - box.data), function (err, buf) {
      if (err) return cb(err);
      fn(buf);
    });
  }
  function walk(parent, next) {
    boxes(
      read,
      parent.data,
      parent.end,
      function (b, more) {
        if (b.type === 'mdia' || b.type === 'minf' || b.type === 'stbl') return walk(b, more);
        if (b.type === 'tkhd') {
          return content(b, 4, function (v) {
            // Extra audio tracks are often marked "disabled": the one left has to play.
            tr.isDefault = v.length === 4 && (v[3] & 1) === 1;
            if (v.length === 4 && !tr.isDefault) tr.keep.push({ at: b.data + 3, bytes: [v[3] | 1] });
            more();
          });
        }
        if (b.type === 'mdhd') {
          return content(b, 36, function (v) {
            var p = v[0] === 1 ? 32 : 20;
            var code = v.length >= p + 2 ? v.readUInt16BE(p) : 0;
            // Three letters in five bits each; QuickTime's numbers (below 0x400) are left as unknown.
            if (code >= 0x400 && code !== 0x7fff) tr.lang = String.fromCharCode(((code >> 10) & 31) + 96, ((code >> 5) & 31) + 96, (code & 31) + 96);
            more();
          });
        }
        if (b.type === 'elng') {
          return content(b, 64, function (v) {
            tag = text(v.slice(4));
            more();
          });
        }
        if (b.type === 'hdlr') {
          return content(b, 256, function (v) {
            if (type) return more(); // a second one belongs to the metadata
            type = v.toString('binary', 8, 12);
            var name = v.slice(24);
            if (name.length && name[0] === name.length - 1) name = name.slice(1); // QuickTime: length first
            name = text(name).split('\0')[0];
            if (!/handler|^(sound|audio|stereo|mono)$|^\W*$|gpac|mainconcept/i.test(name)) tr.title = name;
            more();
          });
        }
        if (b.type === 'stsd') {
          return content(b, 64, function (v) {
            if (v.length >= 16) tr.codec = v.toString('binary', 12, 16);
            if (v.length >= 34) tr.channels = v.readUInt16BE(32);
            more();
          });
        }
        more();
      },
      function (err) {
        if (err) return cb(err);
        next();
      }
    );
  }
  walk(trak, function () {
    tr.lang = tag || tr.lang || 'und';
    cb(null, type === 'soun' ? tr : null);
  });
}

// ---------- The changes ----------
// What has to change in the file for `keep` (a position in file.audio) to be its only audio track.
function patchesFor(file, keep) {
  var out = file.always.concat(file.audio[keep].keep);
  file.audio.forEach(function (tr, i) {
    if (i !== keep) out = out.concat(tr.hide);
  });
  return out;
}

// Applies them to a piece of the file that starts at `offset`. Changes `buf` itself.
function applyPatches(buf, offset, patches) {
  for (var i = 0; i < patches.length; i++) {
    for (var j = 0; j < patches[i].bytes.length; j++) {
      var p = patches[i].at + j - offset;
      if (p >= 0 && p < buf.length) buf[p] = patches[i].bytes[j];
    }
  }
  return buf;
}

// Where the last change ends: from here on the file is exactly the original.
function patchesEnd(patches) {
  return patches.reduce(function (most, p) {
    return Math.max(most, p.at + p.bytes.length);
  }, 0);
}

// ---------- Fetching the file ----------
// Never this TV itself: its own services listen there.
function allowed(target) {
  var host = String(target.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return false;
  return !!host && !/^(localhost|127\.|0\.|169\.254\.|::|fe80:)/.test(host);
}

// GET with redirects followed. cb(err, response, finalUrl) once; returns { abort }.
function open(url, headers, cb) {
  var current = null;
  var over = false;
  var done = function (err, res, finalUrl) {
    if (over) {
      if (res) res.resume();
      return;
    }
    over = true;
    cb(err, res, finalUrl);
  };
  var go = function (address, hops) {
    var target = urls.parse(address);
    if (!allowed(target)) return done(new Error('address not allowed'));
    var opts = { hostname: target.hostname.replace(/^\[|\]$/g, ''), port: target.port || undefined, path: target.path, auth: target.auth || undefined, headers: headers };
    var req = (target.protocol === 'https:' ? https : http).get(opts, function (res) {
      req.setTimeout(0); // from here on a pause is the viewer's
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (over) return;
        if (hops <= 0) return done(new Error('too many redirects'));
        return go(urls.resolve(address, res.headers.location), hops - 1);
      }
      done(null, res, address);
    });
    current = req;
    req.setTimeout(20000, function () {
      req.abort();
    });
    req.on('error', function (e) {
      done(new Error('no answer from the file host (' + (e.code || e.message) + ')'));
    });
  };
  go(url, 6);
  return {
    abort: function () {
      over = true;
      if (current) current.abort();
    }
  };
}

// A reader for readTracks() over HTTP, keeping what it fetched.
function httpReader(url, agent, onFinalUrl) {
  var kept = []; // [{ from, buf, last }]
  var total = 0;
  var address = url;
  function read(offset, length, cb) {
    for (var i = 0; i < kept.length; i++) {
      var k = kept[i];
      if (offset >= k.from && (offset + length <= k.from + k.buf.length || (k.last && offset <= k.from + k.buf.length))) {
        return cb(null, k.buf.slice(offset - k.from, offset - k.from + length));
      }
    }
    var want = Math.max(length, CHUNK);
    if (total + want > MAX_READ) return cb(new Error('header too big'));
    var headers = { Accept: '*/*', Range: 'bytes=' + offset + '-' + (offset + want - 1) };
    if (agent) headers['User-Agent'] = agent;
    var call = open(address, headers, function (err, res, finalUrl) {
      if (err) return cb(err);
      if (res.statusCode === 416) {
        res.resume();
        return cb(null, Buffer.concat([])); // past the end
      }
      if (res.statusCode !== 206 && !(res.statusCode === 200 && offset === 0)) {
        res.resume();
        return cb(new Error('the file host answered ' + res.statusCode));
      }
      address = finalUrl;
      if (onFinalUrl) onFinalUrl(finalUrl);
      var parts = [];
      var got = 0;
      var answered = false;
      var finish = function (failed) {
        if (answered) return;
        answered = true;
        if (failed) return cb(new Error('the file host cut the connection'));
        var buf = Buffer.concat(parts).slice(0, want);
        total += buf.length;
        kept.push({ from: offset, buf: buf, last: buf.length < want });
        cb(null, buf.slice(0, length));
      };
      res.on('data', function (d) {
        parts.push(d);
        got += d.length;
        if (got >= want) {
          finish(false);
          if (res.statusCode === 200) call.abort(); // it would send the whole file
        }
      });
      res.on('end', function () { finish(false); });
      res.on('aborted', function () { finish(true); });
      res.on('error', function () { finish(true); });
    });
  }
  return read;
}

// ---------- For the helper's server ----------
var KEEP_FILES = 12;
var RESOLVED_MS = 10 * 60 * 1000; // a link that redirects is asked again after this long
var files = []; // the last ones asked for: { id, url, final, finalAt, tracks }

function newId() {
  return require('crypto').randomBytes(12).toString('hex');
}

// Reads the file's audio tracks: cb(err, { id, kind, audio: [{ lang, title, codec, channels, isDefault }] })
function list(url, agent, cb) {
  var answer = function (file) {
    cb(null, {
      id: file.id,
      kind: file.tracks.kind,
      audio: file.tracks.audio.map(function (tr) {
        return { lang: tr.lang, title: tr.title, codec: tr.codec, channels: tr.channels, isDefault: tr.isDefault };
      })
    });
  };
  for (var i = 0; i < files.length; i++) if (files[i].url === url) return answer(files[i]);
  if (!allowed(urls.parse(url))) return cb(new Error('address not allowed'));
  var file = { id: newId(), url: url, final: '', finalAt: 0, tracks: null };
  var over = false;
  readTracks(
    httpReader(url, agent, function (finalUrl) {
      file.final = finalUrl;
      file.finalAt = Date.now();
    }),
    function (err, tracks) {
      if (over) return;
      over = true;
      if (err) return cb(err);
      file.tracks = tracks;
      files.push(file);
      if (files.length > KEEP_FILES) files.shift();
      answer(file);
    }
  );
}

// The file with one audio track: /api/play/<id>/<track>/<any name>. For the TV's own player.
// All of it comes through here, also the parts after the last change: Chromium refuses a video whose
// parts come from two hosts, so a player can't be sent on to the file's own host after a seek.
function play(req, res, pathname) {
  var m = /^\/api\/play\/([0-9a-f]+)\/(\d+)\//.exec(pathname) || [];
  var file = files.filter(function (f) { return f.id === m[1]; })[0];
  var keep = parseInt(m[2], 10);
  var refuse = function (status) {
    res.writeHead(status, { 'Content-Length': 0 });
    res.end();
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
  if (!file || !file.tracks.audio[keep]) return refuse(404);
  var patches = patchesFor(file.tracks, keep);
  var headers = { Accept: '*/*' };
  if (req.headers.range) headers.Range = req.headers.range;
  if (req.headers['user-agent']) headers['User-Agent'] = req.headers['user-agent'];
  var call = null;
  var gone = false;
  var finished = false;
  res.on('close', function () {
    gone = true;
    if (!finished && call) call.abort();
  });

  var start = function (address, again) {
    call = open(address, headers, function (err, up, finalUrl) {
      if (gone) return;
      if (err || (up.statusCode >= 400 && up.statusCode !== 416)) {
        if (up) up.resume();
        file.final = '';
        if (again) return start(file.url, false);
        return refuse(err ? 502 : up.statusCode);
      }
      file.final = finalUrl;
      if (!again) file.finalAt = Date.now();
      pass(up);
    });
  };

  var pass = function (up) {
    var head = { 'Content-Type': up.headers['content-type'] || (file.tracks.kind === 'mp4' ? 'video/mp4' : 'video/x-matroska') };
    ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'].forEach(function (h) {
      if (up.headers[h]) head[h] = up.headers[h];
    });
    res.writeHead(up.statusCode, head);
    if (req.method === 'HEAD') {
      finished = true;
      call.abort();
      return res.end();
    }
    var range = /^bytes (\d+)-/.exec(up.headers['content-range'] || '');
    var offset = up.statusCode === 206 && range ? parseInt(range[1], 10) : 0;
    var end = patchesEnd(patches);
    up.on('data', function (d) {
      if (offset < end) applyPatches(d, offset, patches);
      offset += d.length;
      // The player takes the file at its own pace: the host waits for it.
      if (!res.write(d)) up.pause();
    });
    res.on('drain', function () { up.resume(); });
    up.on('end', function () {
      finished = true;
      res.end();
    });
    // Cut short by the host: the player has to see a broken connection, not the end of the film.
    var broken = function () {
      if (finished) return;
      finished = true;
      req.socket.destroy();
    };
    up.on('aborted', broken);
    up.on('error', broken);
  };

  var fresh = file.final && Date.now() - file.finalAt < RESOLVED_MS;
  start(fresh ? file.final : file.url, fresh);
}

module.exports = { readTracks: readTracks, patchesFor: patchesFor, applyPatches: applyPatches, patchesEnd: patchesEnd, allowed: allowed, list: list, play: play };

})(module);
return module.exports;
})();
// Phone remote: a TizenBrew service (Node.js 4 on the TV, so plain ES5).
// - Serves the remote page to phones on the same Wi-Fi at http://<TV IP>:8095
// - Phones send key presses and text, guarded by a 4-digit PIN shown in the app's Settings.
// - The app on the TV long-polls /api/events from 127.0.0.1 and replays them as remote keys.
// - It also fetches from the PC's Stremio server for the app (/api/relay), see relay() below.
// - It lists a film's audio tracks (/api/tracks) and gives the TV's player the film with only the
//   chosen one (/api/play), see filetracks.cjs.
'use strict';

var http = require('http');
var os = require('os');
// In dist/ the build puts filetracks.cjs into this file: TizenBrew loads a single service file.
var filetracks = typeof FILETRACKS === 'object' ? FILETRACKS : require('./filetracks.cjs');

var PORT = 8095;
var HOLD_MS = 25000; // long-poll hold time
var KEEP = 50; // events kept for late pollers
var PIN = String(1000 + Math.floor(Math.random() * 9000));

var events = [];
var browseData = null;
var nowPlaying = null;
var nowPlayingAt = 0;
var nextId = 1;
var waiting = [];

// The address phones reach the TV on: a home-network (private) IPv4 first, any other IPv4 after.
function tvIp() {
  var nets = os.networkInterfaces();
  var names = Object.keys(nets);
  var other = '';
  for (var i = 0; i < names.length; i++) {
    var list = nets[names[i]];
    for (var j = 0; j < list.length; j++) {
      var a = list[j];
      if (a.family !== 'IPv4' || a.internal) continue;
      if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return a.address;
      if (!other) other = a.address;
    }
  }
  return other;
}

function isLocal(req) {
  var a = req.socket.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

function send(res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function push(ev) {
  ev.id = nextId++;
  events.push(ev);
  if (events.length > KEEP) events.shift();
  var w = waiting;
  waiting = [];
  w.forEach(function (fn) { fn(); });
}

function since(id) {
  return events.filter(function (e) { return e.id > id; });
}

function readBody(req, cb, limit) {
  var data = '';
  req.on('data', function (c) {
    data += c;
    if (data.length > (limit || 4096)) req.destroy();
  });
  req.on('end', function () { cb(data); });
}

var page = null;
function remotePage() {
  if (page === null) {
    // Served from the module on jsDelivr next to this file, or inlined by the build.
    page = typeof REMOTE_PAGE === 'string' ? REMOTE_PAGE : '';
  }
  return page;
}

// Volume: the app can't change it itself, so it presses the TV's own volume keys through
// Samsung's remote-control API (the one phone remote apps use), on this TV only. The first time,
// the TV may ask to allow "Stremio Kai Remote".
var tvWs = null;
var tvQueue = [];
function tvKey(keyName, cb) {
  var WebSocket;
  try {
    WebSocket = require('ws');
  } catch (e) {
    return cb('no websocket module');
  }
  var msg = JSON.stringify({
    method: 'ms.remote.control',
    params: { Cmd: 'Click', DataOfCmd: keyName, Option: 'false', TypeOfRemote: 'SendRemoteKey' }
  });
  if (tvWs && tvWs.readyState === 1) {
    tvWs.send(msg);
    return cb(null);
  }
  tvQueue.push({ msg: msg, cb: cb });
  if (tvWs) return;
  var name = new Buffer('Stremio Kai Remote').toString('base64');
  tvWs = new WebSocket('ws://127.0.0.1:8001/api/v2/channels/samsung.remote.control?name=' + name);
  var flush = function (err) {
    var q = tvQueue;
    tvQueue = [];
    q.forEach(function (item) {
      if (!err && tvWs && tvWs.readyState === 1) tvWs.send(item.msg);
      item.cb(err);
    });
  };
  tvWs.on('message', function (data) {
    // The TV answers ms.channel.connect once the connection is allowed.
    if (String(data).indexOf('ms.channel.connect') >= 0) flush(null);
    else if (String(data).indexOf('ms.channel.unauthorized') >= 0) flush('not allowed on the TV');
  });
  tvWs.on('error', function () {
    tvWs = null;
    flush('TV remote API unreachable');
  });
  tvWs.on('close', function () {
    tvWs = null;
  });
  setTimeout(function () {
    if (tvQueue.length) flush('waiting for the TV to allow the remote');
  }, 15000);
}

// The PC's Stremio server only answers web pages on its own list (strem.io sites, itself), and the
// app's page under TizenBrew (http://127.0.0.1:8081) is not on it, so the TV's browser hides the
// answers from the app. This service is not a web page: it asks the server and hands the answer on.
// Kept narrow on purpose, so it can't be used as a way into the home network:
//   - only the TV itself may call it, and only from a page the TV serves (TizenBrew's);
//   - only plain GETs, only to an http address on the home network (never this TV, never the internet).
function isHomeAddress(host) {
  return /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host || '');
}

// A page the TV itself serves (TizenBrew's), not one from the internet open in its browser.
function isTvPage(origin) {
  return !origin || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
}

function relay(req, res, q) {
  var origin = req.headers.origin || '';
  var fromTvPage = isTvPage(origin);
  var head = { 'Cache-Control': 'no-store' };
  if (origin && fromTvPage) {
    head['Access-Control-Allow-Origin'] = origin;
    head.Vary = 'Origin';
  }
  var answered = false;
  var fail = function (status, message) {
    if (answered) return;
    answered = true;
    head['Content-Type'] = 'application/json; charset=utf-8';
    res.writeHead(status, head);
    res.end(JSON.stringify({ error: message }));
  };
  if (!isLocal(req) || !fromTvPage) return fail(403, 'local only');
  if (req.method !== 'GET') return fail(405, 'GET only');
  var target = require('url').parse(String(q.u || ''));
  if (target.protocol !== 'http:' || !isHomeAddress(target.hostname)) return fail(400, 'home-network http addresses only');

  var finished = false;
  var out = http.get({ hostname: target.hostname, port: target.port || 80, path: target.path, headers: { Accept: '*/*' } }, function (up) {
    if (answered) return;
    answered = true;
    head['Content-Type'] = up.headers['content-type'] || 'application/octet-stream';
    res.writeHead(up.statusCode, head);
    up.on('end', function () { finished = true; });
    up.pipe(res);
  });
  // The app says how long it will wait (t, in ms): a network scan must not leave hundreds of calls hanging.
  out.setTimeout(Math.max(500, Math.min(60000, parseInt(q.t, 10) || 20000)), function () { out.abort(); });
  out.on('error', function () { fail(502, 'no answer'); });
  // The app stopped waiting. (Newer Node also fires 'close' after a normal answer: hence `finished`.)
  res.on('close', function () { if (!finished) out.abort(); });
}

// The audio tracks of the film at `u`. Unlike relay() this may ask the internet (that is where the
// films are), so only the list of tracks comes back, never what the address answered, and the film
// itself (/api/play) is reached only with the random id given here, from this TV.
function listTracks(req, res, q) {
  var origin = req.headers.origin || '';
  var answer = function (status, body) {
    var head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
    if (origin && isTvPage(origin)) {
      head['Access-Control-Allow-Origin'] = origin;
      head.Vary = 'Origin';
    }
    res.writeHead(status, head);
    res.end(JSON.stringify(body));
  };
  if (!isLocal(req) || !isTvPage(origin)) return answer(403, { error: 'local only' });
  if (req.method !== 'GET') return answer(405, { error: 'GET only' });
  filetracks.list(String(q.u || ''), req.headers['user-agent'] || '', function (err, file) {
    // An error is an answer too (a file it can't read): the app shows it in its diagnostics.
    answer(200, err ? { error: String(err.message) } : file);
  });
}

var server = http.createServer(function (req, res) {
  try {
    handle(req, res);
  } catch (e) {
    try { send(res, 500, { error: String(e && e.message) }); } catch (e2) { /* already answered */ }
  }
});

function handle(req, res) {
  var url = require('url').parse(req.url, true);
  var q = url.query;

  if (url.pathname === '/api/relay') return relay(req, res, q);
  if (url.pathname === '/api/tracks') return listTracks(req, res, q);
  if (url.pathname.indexOf('/api/play/') === 0) {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return filetracks.play(req, res, url.pathname);
  }
  if (req.method === 'OPTIONS') return send(res, 204, '');

  // ---- TV side (app on the same TV only) ----
  if (url.pathname === '/api/info') {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return send(res, 200, { ip: tvIp(), port: PORT, pin: PIN, last: nextId - 1, version: 3, relay: true, audio: true });
  }
  if (url.pathname === '/api/events') {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    var after = parseInt(q.since, 10) || 0;
    if (after > nextId) after = 0; // the service restarted
    var ready = since(after);
    if (ready.length) return send(res, 200, { events: ready, last: nextId - 1 });
    var done = false;
    var finish = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      send(res, 200, { events: since(after), last: nextId - 1 });
    };
    var timer = setTimeout(finish, HOLD_MS);
    waiting.push(finish);
    req.on('close', function () { done = true; clearTimeout(timer); });
    return;
  }

  if (url.pathname === '/api/state' && req.method === 'POST') {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return readBody(req, function (body) {
      try {
        nowPlaying = JSON.parse(body);
      } catch (e) {
        nowPlaying = null;
      }
      nowPlayingAt = Date.now();
      send(res, 200, { ok: true });
    });
  }

  if (url.pathname === '/api/browse' && req.method === 'POST') {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return readBody(req, function (body) {
      try {
        browseData = JSON.parse(body);
      } catch (e) {
        /* keep the last good lists */
      }
      send(res, 200, { ok: true });
    }, 500000);
  }

  // ---- Phone side ----
  if (url.pathname === '/' || url.pathname === '/index.html') {
    return send(res, 200, remotePage(), 'text/html; charset=utf-8');
  }
  if (url.pathname === '/api/check') {
    return send(res, q.pin === PIN ? 200 : 401, { ok: q.pin === PIN });
  }
  if (url.pathname === '/api/key' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    var code = parseInt(q.code, 10);
    if (!(code > 0 && code < 70000)) return send(res, 400, { ok: false });
    push({ type: 'key', code: code });
    return send(res, 200, { ok: true });
  }
  if (url.pathname === '/api/search' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    return readBody(req, function (text) {
      push({ type: 'search', text: String(text).slice(0, 200) });
      send(res, 200, { ok: true });
    });
  }
  if (url.pathname === '/api/browse') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    return send(res, 200, browseData || { continueWatching: [], newEpisodes: [], library: [] });
  }
  if (url.pathname === '/api/open' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    if (!q.id || (q.type !== 'movie' && q.type !== 'series')) return send(res, 400, { ok: false });
    push({ type: 'open', kind: q.type, item: String(q.id).slice(0, 200), video: q.video ? String(q.video).slice(0, 200) : '' });
    return send(res, 200, { ok: true });
  }
  if (url.pathname === '/api/state') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    // The player reports every few seconds; a stale report means it's no longer playing.
    var fresh = nowPlaying && Date.now() - nowPlayingAt < 45000;
    return send(res, 200, { playing: fresh ? nowPlaying : null, at: nowPlayingAt });
  }
  if (url.pathname === '/api/seek' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    var to = parseInt(q.to, 10);
    if (!(to >= 0)) return send(res, 400, { ok: false });
    push({ type: 'seek', to: to });
    return send(res, 200, { ok: true });
  }
  if (url.pathname === '/api/volume' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    var keyName = { up: 'KEY_VOLUP', down: 'KEY_VOLDOWN', mute: 'KEY_MUTE' }[q.dir];
    if (!keyName) return send(res, 400, { ok: false });
    return tvKey(keyName, function (err) {
      send(res, err ? 502 : 200, { ok: !err, error: err || undefined });
    });
  }
  if (url.pathname === '/api/text' && req.method === 'POST') {
    if (q.pin !== PIN) return send(res, 401, { ok: false });
    return readBody(req, function (text) {
      push({ type: 'text', text: String(text).slice(0, 500), submit: q.submit === '1' });
      send(res, 200, { ok: true });
    });
  }
  send(res, 404, { error: 'not found' });
}

// Port busy: an older copy may still be letting go of it; try again for a minute.
var tries = 0;
server.on('error', function () {
  if (++tries < 12) setTimeout(function () { server.listen(PORT, '0.0.0.0'); }, 5000);
});
server.listen(PORT, '0.0.0.0');
