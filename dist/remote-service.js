var REMOTE_PAGE = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#0d0b14\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<title>Stremio Kai remote</title>\n<style>\n  :root { --bg: #0d0b14; --card: #1b1826; --key: #262236; --text: #f2f0f8; --muted: #9a94ad; --accent: #7b5bf5; }\n  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }\n  html, body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.4 system-ui, -apple-system, \"Segoe UI\", Roboto, \"Noto Sans Arabic\", sans-serif; }\n  body { min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom)); }\n  header { width: 100%; max-width: 420px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }\n  .brand { font-size: 20px; } .brand b { color: #9d85ff; }\n  .status { font-size: 13px; color: var(--muted); }\n  .status.ok { color: #8fe3aa; } .status.bad { color: #ff8f8f; }\n  main { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 22px; }\n  button { font: inherit; color: var(--text); background: var(--key); border: 0; border-radius: 18px; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; }\n  button:active { transform: scale(0.96); background: #332d47; }\n  .pad { position: relative; width: min(300px, 78vw); height: min(300px, 78vw); margin: 4px auto 0; border-radius: 50%; background: var(--card); }\n  .pad button { position: absolute; width: 33%; height: 33%; border-radius: 50%; background: transparent; font-size: 30px; color: #d8d2ea; }\n  .pad button:active { background: rgba(255,255,255,0.08); }\n  .pad .up { top: 2%; left: 33.5%; } .pad .down { bottom: 2%; left: 33.5%; }\n  .pad .left { left: 2%; top: 33.5%; } .pad .right { right: 2%; top: 33.5%; }\n  .pad .ok { left: 31%; top: 31%; width: 38%; height: 38%; background: var(--accent); color: #fff; font-size: 20px; font-weight: 700; }\n  .pad .ok:active { background: #6847e8; }\n  .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }\n  .row.two { grid-template-columns: 1fr 1fr; }\n  .row button { height: 58px; font-size: 22px; }\n  .row button small { display: block; font-size: 11px; color: var(--muted); margin-top: 2px; }\n  .type { display: flex; gap: 10px; }\n  .type input { flex: 1; min-width: 0; font: inherit; color: var(--text); background: var(--card); border: 2px solid #2d2840; border-radius: 16px; padding: 14px 16px; outline: none; }\n  .type input:focus { border-color: var(--accent); }\n  .type button { padding: 0 20px; background: var(--accent); font-weight: 700; }\n  .hint { color: var(--muted); font-size: 13px; text-align: center; margin: -10px 0 0; }\n  .tabs { width: 100%; max-width: 420px; display: flex; gap: 8px; margin-bottom: 18px; }\n  .tabs button { flex: 1; height: 42px; border-radius: 14px; font-weight: 600; }\n  .tabs button.on { background: var(--accent); }\n  body.locked .tabs { display: none; }\n  body.tab-browse main { display: none; }\n  .browse { width: 100%; max-width: 420px; }\n  .browse[hidden] { display: none; }\n  .browse h2 { font-size: 16px; margin: 6px 0 10px; }\n  .browse .strip { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 14px; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; }\n  .browse .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }\n  .browse .grid .item { max-width: none; }\n  .browse .item { flex: 0 0 31%; max-width: 31%; min-width: 0; overflow: hidden; scroll-snap-align: start; background: none; padding: 0; border-radius: 12px; text-align: left; color: var(--text); }\n  .browse .item img, .browse .item .ph { width: 100%; aspect-ratio: 2 / 3; object-fit: cover; border-radius: 12px; background: var(--card); display: block; }\n  .browse .item .t { font-size: 12px; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .browse .item .s { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .browse .item .bar { height: 3px; background: #2d2840; border-radius: 2px; margin-top: 4px; }\n  .browse .item .bar i { display: block; height: 100%; background: var(--accent); border-radius: 2px; }\n  .browse .empty { color: var(--muted); font-size: 14px; text-align: center; padding: 40px 0; }\n  .now { display: flex; gap: 14px; background: var(--card); border-radius: 18px; padding: 12px; }\n  .now[hidden] { display: none; }\n  .now img { width: 74px; height: 110px; object-fit: cover; border-radius: 10px; background: #2d2840; flex-shrink: 0; }\n  .np-info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; }\n  .np-title { font-weight: 700; font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .np-ep { color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 17px; }\n  .np-info input[type=range] { width: 100%; margin: 10px 0 4px; accent-color: var(--accent); }\n  .np-times { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }\n  .np-times button { width: 46px; height: 34px; border-radius: 12px; font-size: 16px; }\n  .type .mic { padding: 0 16px; background: var(--key); font-size: 22px; }\n  .type .mic.on { background: #e5484d; }\n  .pin { display: none; flex-direction: column; gap: 14px; align-items: center; text-align: center; padding-top: 30px; }\n  .pin input { width: 200px; text-align: center; font-size: 34px; letter-spacing: 12px; color: var(--text); background: var(--card); border: 2px solid #2d2840; border-radius: 16px; padding: 12px; outline: none; }\n  .pin button { padding: 14px 40px; background: var(--accent); font-weight: 700; }\n  body.locked main { display: none; } body.locked .pin { display: flex; }\n</style>\n</head>\n<body class=\"locked\">\n<header>\n  <div class=\"brand\">Stremio <b>Kai</b> remote</div>\n  <div class=\"status\" id=\"status\">…</div>\n</header>\n\n<section class=\"pin\">\n  <div>Enter the PIN shown on the TV<br><small style=\"color:var(--muted)\">Settings → Phone remote</small></div>\n  <input id=\"pin\" inputmode=\"numeric\" maxlength=\"4\" autocomplete=\"off\" placeholder=\"····\">\n  <button id=\"pinGo\">Connect</button>\n</section>\n\n<nav class=\"tabs\" id=\"tabs\">\n  <button class=\"on\" data-tab=\"remote\">Remote</button>\n  <button data-tab=\"browse\">Browse</button>\n</nav>\n\n<section class=\"browse\" id=\"browse\" hidden></section>\n\n<main>\n  <section class=\"now\" id=\"now\" hidden>\n    <img id=\"npPoster\" alt=\"\">\n    <div class=\"np-info\">\n      <div class=\"np-title\" id=\"npTitle\"></div>\n      <div class=\"np-ep\" id=\"npEp\"></div>\n      <input type=\"range\" id=\"npSeek\" min=\"0\" max=\"100\" value=\"0\">\n      <div class=\"np-times\"><span id=\"npPos\">0:00</span><button id=\"npPlay\" data-key=\"10252\">⏯</button><span id=\"npDur\">0:00</span></div>\n    </div>\n  </section>\n  <div class=\"pad\">\n    <button class=\"up\" data-key=\"38\" aria-label=\"Up\">▲</button>\n    <button class=\"left\" data-key=\"37\" aria-label=\"Left\">◀</button>\n    <button class=\"ok\" data-key=\"13\">OK</button>\n    <button class=\"right\" data-key=\"39\" aria-label=\"Right\">▶</button>\n    <button class=\"down\" data-key=\"40\" aria-label=\"Down\">▼</button>\n  </div>\n  <div class=\"row\">\n    <button data-key=\"10009\">↩<small>Back</small></button>\n    <button data-key=\"10252\">⏯<small>Play / pause</small></button>\n    <button data-key=\"413\">⏹<small>Stop</small></button>\n  </div>\n  <div class=\"row two\">\n    <button data-key=\"412\">⏪<small>Rewind</small></button>\n    <button data-key=\"417\">⏩<small>Forward</small></button>\n  </div>\n  <div class=\"row\">\n    <button data-vol=\"down\">🔉<small>Volume −</small></button>\n    <button data-vol=\"mute\">🔇<small>Mute</small></button>\n    <button data-vol=\"up\">🔊<small>Volume +</small></button>\n  </div>\n  <div class=\"row two\">\n    <button data-key=\"428\">⏪ Aa<small>Subtitles earlier</small></button>\n    <button data-key=\"427\">Aa ⏩<small>Subtitles later</small></button>\n  </div>\n  <form class=\"type\" id=\"searchForm\">\n    <input id=\"query\" type=\"search\" placeholder=\"Search on the TV…\" autocomplete=\"off\" enterkeyhint=\"search\">\n    <button type=\"button\" id=\"mic\" class=\"mic\" aria-label=\"Voice search\" hidden>🎤</button>\n    <button type=\"submit\">Search</button>\n  </form>\n  <p class=\"hint\" id=\"voiceHint\">Speak your search: tap 🎤 on your phone's keyboard, or the mic button.</p>\n  <form class=\"type\" id=\"typeForm\">\n    <input id=\"text\" placeholder=\"Type on the TV…\" autocomplete=\"off\" enterkeyhint=\"send\">\n    <button type=\"submit\">Send</button>\n  </form>\n  <p class=\"hint\">Typing fills the selected text box on the TV (search, sign-in…).</p>\n</main>\n\n<script>\n(function () {\n  var pin = '';\n  var statusEl = document.getElementById('status');\n  function status(text, cls) { statusEl.textContent = text; statusEl.className = 'status ' + (cls || ''); }\n\n  // The QR code on the TV opens this page with #pin=1234, so scanning connects straight away.\n  var m = location.hash.match(/pin=(\\d{4})/);\n  try { pin = (m && m[1]) || localStorage.getItem('kaiRemotePin') || ''; } catch (e) { pin = (m && m[1]) || ''; }\n  if (m) history.replaceState(null, '', location.pathname);\n\n  function check(p) {\n    return fetch('/api/check?pin=' + encodeURIComponent(p)).then(function (r) { return r.ok; }).catch(function () { return false; });\n  }\n  function unlock(p) {\n    return check(p).then(function (ok) {\n      if (!ok) { status('Wrong PIN', 'bad'); document.body.classList.add('locked'); return false; }\n      pin = p;\n      try { localStorage.setItem('kaiRemotePin', p); } catch (e) {}\n      document.body.classList.remove('locked');\n      status('Connected', 'ok');\n      refreshNow();\n      return true;\n    });\n  }\n  document.getElementById('pinGo').onclick = function () { unlock(document.getElementById('pin').value.trim()); };\n  document.getElementById('pin').onkeydown = function (e) { if (e.key === 'Enter') unlock(this.value.trim()); };\n\n  function post(url, body) {\n    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'pin=' + encodeURIComponent(pin), { method: 'POST', body: body || '' })\n      .then(function (r) {\n        if (r.status === 401) { status('PIN changed: enter it again', 'bad'); document.body.classList.add('locked'); }\n        else status('Connected', 'ok');\n      })\n      .catch(function () { status('TV not reachable', 'bad'); });\n  }\n\n  // Holding an arrow repeats it, like the real remote.\n  Array.prototype.forEach.call(document.querySelectorAll('[data-key]'), function (b) {\n    var code = b.getAttribute('data-key');\n    var repeat = null, delay = null;\n    var arrow = /^3[7-9]$|^40$/.test(code);\n    function stop() { clearTimeout(delay); clearInterval(repeat); delay = repeat = null; }\n    b.addEventListener('pointerdown', function (e) {\n      e.preventDefault();\n      if (navigator.vibrate) navigator.vibrate(10);\n      post('/api/key?code=' + code);\n      if (arrow) delay = setTimeout(function () { repeat = setInterval(function () { post('/api/key?code=' + code); }, 140); }, 400);\n    });\n    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stop); });\n  });\n\n  document.getElementById('typeForm').onsubmit = function (e) {\n    e.preventDefault();\n    var input = document.getElementById('text');\n    if (!input.value) return;\n    post('/api/text?submit=1', input.value).then(function () { input.value = ''; });\n  };\n\n  // ---- Browse: Continue watching, New episodes and Library from the TV; tap to open on the TV ----\n  var browseEl = document.getElementById('browse');\n  Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {\n    b.onclick = function () {\n      var browse = b.getAttribute('data-tab') === 'browse';\n      document.body.classList.toggle('tab-browse', browse);\n      browseEl.hidden = !browse;\n      Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (x) { x.classList.toggle('on', x === b); });\n      if (browse) loadBrowse();\n    };\n  });\n  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }\n  function item(it) {\n    var b = el('button', 'item');\n    if (it.poster) { var im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = it.poster; b.appendChild(im); } else b.appendChild(el('div', 'ph'));\n    b.appendChild(el('div', 't', it.name));\n    if (it.sub) b.appendChild(el('div', 's', it.sub));\n    if (it.progress) { var bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.round(it.progress * 100) + '%'; bar.appendChild(fill); b.appendChild(bar); }\n    b.onclick = function () {\n      if (navigator.vibrate) navigator.vibrate(15);\n      post('/api/open?type=' + encodeURIComponent(it.type) + '&id=' + encodeURIComponent(it.id) + (it.video ? '&video=' + encodeURIComponent(it.video) : ''))\n        .then(function () { status('Opening on the TV…', 'ok'); });\n    };\n    return b;\n  }\n  function loadBrowse() {\n    fetch('/api/browse?pin=' + encodeURIComponent(pin)).then(function (r) { return r.json(); }).then(function (d) {\n      browseEl.innerHTML = '';\n      var labels = d.labels || {};\n      var any = false;\n      [['continueWatching', 'strip'], ['newEpisodes', 'strip'], ['library', 'grid']].forEach(function (sec) {\n        var list = d[sec[0]] || [];\n        if (!list.length) return;\n        any = true;\n        browseEl.appendChild(el('h2', '', labels[sec[0]] || sec[0]));\n        var box = el('div', sec[1]);\n        list.forEach(function (it) { box.appendChild(item(it)); });\n        browseEl.appendChild(box);\n      });\n      if (!any) browseEl.appendChild(el('div', 'empty', 'Nothing yet: open the app on the TV and sign in to your Stremio account.'));\n    }).catch(function () { status('TV not reachable', 'bad'); });\n  }\n\n  // Volume: the TV's own volume, through the TV.\n  Array.prototype.forEach.call(document.querySelectorAll('[data-vol]'), function (b) {\n    b.addEventListener('click', function () {\n      if (navigator.vibrate) navigator.vibrate(10);\n      fetch('/api/volume?dir=' + b.getAttribute('data-vol') + '&pin=' + encodeURIComponent(pin), { method: 'POST' })\n        .then(function (r) { return r.json(); })\n        .then(function (r) { if (r.ok) status('Connected', 'ok'); else status(/allow/.test(r.error || '') ? 'Allow the remote on the TV' : 'Volume not available', 'bad'); })\n        .catch(function () { status('TV not reachable', 'bad'); });\n    });\n  });\n\n  // Now playing: poster, title and a progress bar you can drag to jump.\n  var nowEl = document.getElementById('now'), seek = document.getElementById('npSeek'), dragging = false, lastPoster = '';\n  function fmt(sec) {\n    sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;\n    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;\n  }\n  function refreshNow() {\n    if (!pin || document.body.classList.contains('locked') || document.hidden) return;\n    fetch('/api/state?pin=' + encodeURIComponent(pin)).then(function (r) { return r.json(); }).then(function (r) {\n      var p = r.playing;\n      nowEl.hidden = !p;\n      if (!p) return;\n      document.getElementById('npTitle').textContent = p.title;\n      document.getElementById('npEp').textContent = p.episode || '';\n      if (p.poster && p.poster !== lastPoster) { document.getElementById('npPoster').src = lastPoster = p.poster; }\n      document.getElementById('npDur').textContent = fmt(p.duration);\n      document.getElementById('npPlay').textContent = p.paused ? '▶' : '⏸';\n      if (!dragging && p.duration) {\n        // The TV reports every few seconds; move the bar along in between.\n        var pos = p.paused ? p.position : p.position + (Date.now() - r.at) / 1000;\n        seek.max = p.duration; seek.value = Math.min(pos, p.duration);\n        document.getElementById('npPos').textContent = fmt(pos);\n      }\n    }).catch(function () {});\n  }\n  seek.addEventListener('input', function () { dragging = true; document.getElementById('npPos').textContent = fmt(seek.value); });\n  seek.addEventListener('change', function () {\n    dragging = false;\n    post('/api/seek?to=' + Math.floor(seek.value));\n  });\n  setInterval(refreshNow, 2000);\n\n  // Search on the TV from anywhere in the app (typed, keyboard dictation, or the mic button).\n  var query = document.getElementById('query');\n  function search(q) {\n    q = (q || '').trim();\n    if (q.length < 2) return;\n    post('/api/search', q).then(function () { query.value = ''; status('Searching on the TV…', 'ok'); });\n  }\n  document.getElementById('searchForm').onsubmit = function (e) { e.preventDefault(); search(query.value); };\n\n  // The browser's speech recognition only runs on secure (https) pages; on the TV's local\n  // address the keyboard's own dictation button does the same job, so the hint stays.\n  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;\n  if (!(Rec && window.isSecureContext)) document.getElementById('voiceHint').textContent = \"Speak your search: tap 🎤 on your phone's keyboard, then Search.\";\n  if (Rec && window.isSecureContext) {\n    var mic = document.getElementById('mic');\n    mic.hidden = false;\n    mic.onclick = function () {\n      var r = new Rec();\n      r.lang = navigator.language || 'en-US';\n      r.interimResults = false;\n      mic.classList.add('on');\n      r.onresult = function (e) { var q = e.results[0][0].transcript; query.value = q; search(q); };\n      r.onend = function () { mic.classList.remove('on'); };\n      r.onerror = function () { mic.classList.remove('on'); status('Mic not available: use the keyboard 🎤', 'bad'); };\n      r.start();\n    };\n  }\n\n  if (pin) unlock(pin); else status('Locked');\n})();\n</script>\n</body>\n</html>\n";
var READAHEAD = (function () {
var module = { exports: {} };
(function (module) {
// Read-ahead for the TV helper (remote-service.js; the build puts it all in one file): fetches the
// film for the TV's player, so that a bad connection to the file host is replaced before the
// picture stops.
//
// The TV's player reads a film through one connection for hours, holding 10 to 15 seconds of it.
// File hosts don't take that well, by other projects' measurements (December 2026):
//   - Real-Debrid gives each connection a speed of its own, 70 KB/s to 9 MB/s on the same file
//     minutes apart, while several at once add up (NuvioMedia/NuvioDesktop#1398). A new connection
//     is a new draw: why reopening the video used to cure the stutter;
//   - a TorBox host can stop answering an hour into a film while a fresh link works at once
//     (braedonsaunders/ether#396);
//   - nginx drops a reader that takes nothing for a minute, as a paused player does
//     (blog.cloudflare.com/the-curious-case-of-slow-downloads).
// So here the film is fetched in pieces, each on a connection of its own that ends with the piece,
// into a fixed amount of memory. A connection that is silent or too slow is given up and its
// piece goes on from the same byte on a new one; the player only sees one steady stream from this TV.
//
// Hosts far away cap every connection at much the same speed, whatever is drawn (one TCP window per
// round trip). There a new connection is no better than the last, so slow ones are only replaced when
// others from this host do clearly better; what helps is more of them at once: as many as their
// measured speed calls for, while the film isn't getting ahead.
//
// Pieces are large on purpose: TorBox locks an address out for an hour above ~300 requests a minute
// (ether#1610), and Real-Debrid takes ~1.2 s to start each one (ether#1178).
//
// A piece that lags holds up everything after it, however much of that is in: when the player is about
// to need it, the connections that have nothing left to do share out the rest of it.
//
// A video that is opened again starts with the file's header and its index, then goes back to a place
// 40 to 60 MB before the end of what it had read (its own reserve is gone). What was read ahead here is
// kept through all that, and only the stretch before it is fetched again.
//
// Memory: blocks of 1 MB, taken once and used again and again, so a long film leaves no garbage.
// How many depends on what the TV has free, all along the film. Nothing is written to storage, and the answers say
// "no-store": the TV's browser would otherwise save the whole film in its disk cache as it plays.
//
// Runs on the TV's old Node.js, so plain ES5.
'use strict';

var fs = require('fs');
var os = require('os');

var MB = 1024 * 1024;

// In one object so the tests can shorten the waits.
var LIMITS = {
  block: MB,
  behind: 8 * MB, // kept after it was sent: a player that reconnects asks again for what was still in the TV's socket buffers
  minWindow: 16 * MB, // read ahead of the player, all streams together
  leastWindow: 32 * MB, // ...unless the TV is really short of memory: with 16 MB a film of 20 Mbit/s stops now and then on a good host, with 32 MB it doesn't (simulated)
  maxWindow: 96 * MB, // 40 seconds of such a film
  memoryShare: 0.5, // of the memory the TV has free...
  reserve: 96 * MB, // ...after what Node.js itself lets pile up in used network buffers (measured: up to ~100 MB)
  low: 64 * MB, // the TV has less than this left: the far end of what was read is given back at once
  firstPiece: 2 * MB, // small to begin with, so that several connections work on what is needed next
  minPiece: 4 * MB,
  maxPiece: 16 * MB,
  lanes: 3, // connections at once while filling up
  topLanes: 8, // ...on a host that gives each one too little
  moreEveryMs: 2000, // more are added at most this often
  plenty: 2, // enough of them to bring this many times what the film needs
  provenAfter: MB, // one connection until the player has taken this much: it may only be looking at the header
  requestsPerMinute: 200, // below the ~300 of TorBox; with the smallest pieces still ~130 Mbit/s
  noAnswerMs: 8000, // a connection without a first byte
  quickMs: 3000, // ...on a host that usually answers at once: single requests get lost there now and then
  lookupMs: 15000, // ...when the link is being looked up as well
  aloneMs: 3000, // ...which the film waits for only this long, when there is an address that worked
  silentMs: 6000, // ...or that stopped bringing any
  judgeMs: 4000, // how long a connection runs before its speed is judged
  measureMs: 1000,
  swapsPerPiece: 3,
  urgentSeconds: 5, // less film than this in hand: the piece being waited for can't take its time
  urgentShare: 0.35, // ...nor may a connection of its own: this share of the usual waits
  urgentPiece: MB, // ...and it is shared out down to this size
  rejoin: 96 * MB, // a reopened player comes back this far before what is held, at most (Chrome: 63 MB, its own buffer and the sockets on the way to it)
  lookMs: 8000, // it may look at the header and the index for this long first...
  looking: 16 * MB, // ...with no more than this read ahead there
  idleMs: 20000, // what was read is kept this long after the player hangs up (it may be reopening)
  pollMs: 15000, // ...or for as long as the app asks how it goes: a player that is full may hang up and come back a minute later
  stopMs: 3000, // ...and the connections this long
  giveUpMs: 60000, // the player got nothing for this long: it is told the stream broke
  calmMs: 10 * 60 * 1000, // one connection at a time for this long after a host said "too many"
  tickMs: 250,
  defaultSeconds: 7200 // a film's length until the app says
};

// ---------- Memory ----------
var pool = []; // blocks not in use
var taken = 0; // blocks in use
var memoryAt = 0;
var memoryFree = 0;

// What the TV could still give, in bytes. "Available" counts the caches the system would drop;
// Node's own number doesn't on older versions.
function freeMemory() {
  var now = Date.now();
  if (now - memoryAt < 5000 && memoryAt) return memoryFree;
  memoryAt = now;
  memoryFree = 0;
  try {
    var m = /MemAvailable:\s+(\d+) kB/.exec(fs.readFileSync('/proc/meminfo', 'utf8'));
    if (m) memoryFree = parseInt(m[1], 10) * 1024;
  } catch (e) {
    /* not readable on this TV */
  }
  if (!memoryFree) memoryFree = os.freemem();
  return memoryFree;
}

// How far to read ahead, with `free` bytes left on the TV and `ours` already in blocks.
function windowFor(free, ours) {
  var least = free + ours >= LIMITS.leastWindow + LIMITS.behind + LIMITS.low ? LIMITS.leastWindow : LIMITS.minWindow;
  return Math.max(least, Math.min(LIMITS.maxWindow, Math.floor((free + ours - LIMITS.reserve) * LIMITS.memoryShare)));
}

function windowBytes() {
  return windowFor(freeMemory(), (taken + pool.length) * LIMITS.block);
}

// What may be held for a while when the player comes back to a place before what is there: more than the
// window where the TV has the memory for it.
function budget() {
  var ours = (taken + pool.length) * LIMITS.block;
  return Math.max(windowBytes(), Math.floor((freeMemory() + ours - LIMITS.reserve) * LIMITS.memoryShare));
}

function takeBlock() {
  taken++;
  if (pool.length) return pool.pop();
  return Buffer.allocUnsafe ? Buffer.allocUnsafe(LIMITS.block) : new Buffer(LIMITS.block);
}

function giveBlock(b) {
  taken--;
  if ((taken + pool.length) * LIMITS.block < windowBytes() + LIMITS.behind) pool.push(b);
}

// The TV is running out of memory: the far end of what was read goes, all but the least there has to be.
function shed(feed) {
  if (freeMemory() >= LIMITS.low) return;
  cutBack(feed, LIMITS.minWindow);
  pool = [];
}

// Lets go of whole pieces that begin more than `room` bytes past the player.
function cutBack(feed, room) {
  var last = feed.spans[feed.spans.length - 1];
  while (last && last.from >= feed.pos + room) {
    stopCall(last);
    feed.spans.pop();
    last = feed.spans[feed.spans.length - 1];
  }
  var end = last ? Math.max(last.to, feed.pos) : feed.pos;
  Object.keys(feed.blocks).forEach(function (n) {
    if (Number(n) * LIMITS.block < end) return;
    giveBlock(feed.blocks[n]);
    delete feed.blocks[n];
  });
}

// ---------- One stream ----------
// A feed is what the player reads from one place in the file on:
//   from ......... pos ............. (window)
//   kept behind    next to be sent   being read
// spans: the pieces, in order and without gaps: { from, to, at }, at being how far it has come.
var feeds = [];
var timer = null;
var openUrl = null; // open(url, headers, cb) of filetracks.cjs: follows links, returns { abort }

function newStats() {
  return { asked: 0, taken: 0, requests: 0, bytes: 0, swaps: 0, splits: 0, errors: 0, links: 0, dry: 0, dryMs: 0, short: 0, kept: 0, leastFree: 0, leastWindow: 0, slowest: 0, fastest: 0, last: '' };
}

function Feed(file, start) {
  this.file = file;
  this.from = start;
  this.start = start;
  this.pos = start;
  this.flushed = start; // sent and gone from here: only then a block may be used again
  this.end = file.size - 1;
  this.spans = [];
  this.blocks = {};
  this.res = null;
  this.patches = [];
  this.patchesEnd = 0;
  this.sent = 0; // to this player connection
  this.blocked = false;
  this.ended = false;
  this.waitingSince = 0;
  this.idleSince = Date.now();
  this.moreAt = 0; // when a connection was last added
  this.since = 0; // when this player connection began
  this.second = null; // what this second brought, for the record
  this.scan = null; // how far the subtitle tracks are out (filetracks.cjs blank())
  this.proven = false; // the player reads the film from here, it isn't only looking at the header
  if (file.head && start < file.head.length) {
    var s = piece(start, file.head.length);
    this.spans.push(s);
    fill(this, s, file.head.slice(start));
  }
}

function piece(from, to) {
  return { from: from, to: to, at: from, call: null, retryAt: 0, tries: 0, swaps: 0, mute: 0, address: '' };
}

function fill(feed, span, data) {
  var off = 0;
  while (off < data.length) {
    var n = Math.floor(span.at / LIMITS.block);
    var inBlock = span.at - n * LIMITS.block;
    var len = Math.min(data.length - off, LIMITS.block - inBlock);
    if (!feed.blocks[n]) feed.blocks[n] = takeBlock();
    data.copy(feed.blocks[n], inBlock, off, off + len);
    off += len;
    span.at += len;
  }
}

// How much can be sent from `pos` on, over all the pieces that follow each other without a hole.
function ready(feed) {
  var at = feed.pos;
  for (var i = 0; i < feed.spans.length; i++) {
    var s = feed.spans[i];
    if (s.to <= at) continue;
    if (s.at > at) at = s.at;
    if (s.at < s.to) break;
  }
  return at - feed.pos;
}

function stopCall(span) {
  var call = span.call;
  span.call = null;
  span.token = null;
  if (call) call.abort();
}

// Forgets what is more than `behind` back, and gives its blocks away.
function trim(feed) {
  var keep = Math.min(feed.flushed, feed.pos) - LIMITS.behind;
  if (keep <= feed.from) return;
  var sameBlock = Math.floor(keep / LIMITS.block) === Math.floor(feed.from / LIMITS.block);
  feed.from = keep;
  if (sameBlock) return;
  while (feed.spans.length && feed.spans[0].to <= keep) stopCall(feed.spans.shift());
  Object.keys(feed.blocks).forEach(function (n) {
    if ((Number(n) + 1) * LIMITS.block <= keep) {
      giveBlock(feed.blocks[n]);
      delete feed.blocks[n];
    }
  });
}

function drop(feed) {
  feed.spans.forEach(stopCall);
  feed.spans = [];
  Object.keys(feed.blocks).forEach(function (n) { giveBlock(feed.blocks[n]); });
  feed.blocks = {};
  feeds = feeds.filter(function (f) { return f !== feed; });
  if (!feeds.some(function (f) { return f.file === feed.file; })) stopFinding(feed.file);
  if (!feeds.length) {
    pool = []; // the film is over: the TV gets its memory back
    clearInterval(timer);
    timer = null;
    tickedAt = 0;
  }
}

// ---------- Fetching ----------
function mayAsk(file, now) {
  file.asked = (file.asked || []).filter(function (t) { return now - t < 60000; });
  return file.asked.length < LIMITS.requestsPerMinute && now >= (file.calmUntil || 0);
}

// The next connection asks the original link again (a debrid link then usually leads to another
// host), and if that didn't work either, the address that was in use before.
function otherAddress(file) {
  if (file.final) {
    file.lastFinal = file.final;
    file.final = '';
  } else if (file.lastFinal) file.final = file.lastFinal;
}

// The address this piece was asked at didn't work. bad: it said so, it wasn't only silent.
function leave(file, span, bad) {
  if (file.finding || span.address !== file.final) return; // another one is coming, or is here already
  if (bad) file.bad = true;
  otherAddress(file);
}

// The link's look-up takes long: it goes on by itself, only for the address, and the film goes on from
// the one that worked until then.
function apart(file, span) {
  file.finding = { call: span.call, token: span.token, askedAt: span.askedAt };
  file.lookup = null;
  file.final = file.lastFinal;
  span.call = null;
  span.token = null;
  span.retryAt = 0;
}

function stopFinding(file) {
  var finding = file.finding;
  file.finding = null;
  if (finding && finding.call) finding.call.abort();
}

// How long a connection may take to its first byte: this host's usual time, with room to spare.
function patience(file) {
  var seen = (file.firsts || []).slice().sort(function (a, b) { return a - b; });
  if (seen.length < 3) return LIMITS.noAnswerMs;
  return Math.min(LIMITS.noAnswerMs, Math.max(LIMITS.quickMs, seen[Math.floor(seen.length / 2)] * 4));
}

// How many connections at once: what this film turned out to need, but no more than the host took
// before it said "too many".
function lanes(file, now) {
  var most = file.lanes || LIMITS.lanes;
  return now < (file.capUntil || 0) ? Math.min(file.cap, most) : most;
}

// The speed connections to this film's host usually have (bytes a second): of the last ones and of
// those running long enough to tell. 0 while too few were seen.
function usual(feed, now) {
  var seen = (feed.file.speeds || []).concat(settled(feed, now));
  if (seen.length < 3) return 0;
  return seen.sort(function (a, b) { return a - b; })[Math.floor(seen.length / 2)];
}

function settled(feed, now) {
  return feed.spans.filter(function (s) {
    return s.call && s.rate && now - s.firstAt >= LIMITS.judgeMs / 2;
  }).map(function (s) { return s.rate; });
}

function running(feed) {
  return feed.spans.filter(function (s) { return s.call; }).length;
}

function ask(feed, span) {
  var file = feed.file;
  var now = Date.now();
  // The link is being looked up again by another piece: this one waits for it.
  if (!file.final && file.lookup && file.lookup !== span && file.lookup.call) {
    span.retryAt = now + LIMITS.tickMs;
    return;
  }
  file.asked.push(now);
  file.stats.requests++;
  if (!file.final) {
    file.lookup = span;
    file.stats.links++;
  }
  var token = {};
  var headers = { Accept: '*/*', 'Accept-Encoding': 'identity', Range: 'bytes=' + span.at + '-' + (span.to - 1) };
  if (file.agent) headers['User-Agent'] = file.agent;
  span.token = token;
  span.address = file.final;
  span.askedAt = now;
  span.gotAt = 0;
  span.firstAt = 0;
  span.markAt = 0;
  span.rate = 0;
  span.startedFrom = span.at;
  var mine = function () { return span.token === token; };
  var call = openUrl(file.final || file.url, headers, function (err, res, finalUrl) {
    if (!mine()) {
      if (file.finding && file.finding.token === token) {
        file.finding = null;
        if (res && res.statusCode === 206 && sizeOf(res) === file.size) file.final = finalUrl;
      }
      if (res) call ? call.abort() : res.resume();
      return;
    }
    if (file.lookup === span) file.lookup = null;
    if (err) return failed(feed, span, 'no answer', 0, 0);
    var range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers['content-range'] || '');
    if (res.statusCode !== 206 || !range) return failed(feed, span, 'answered ' + res.statusCode, res.statusCode, parseInt(res.headers['retry-after'], 10) || 0);
    if (Number(range[1]) !== span.at || Number(range[3]) !== file.size) return failed(feed, span, 'gave another file', 404, 0);
    // (Not when a newer address came in while this one was being asked.)
    if (!span.address || !file.final || span.address === file.final) file.final = finalUrl;
    file.bad = false;
    if (span.address) file.firsts = (file.firsts || []).concat(Date.now() - now).slice(-9);
    else span.askedAt = Date.now(); // the look-up's own time isn't the host's
    span.address = finalUrl;
    res.on('data', function (d) {
      if (!mine()) return;
      var t = Date.now();
      if (!span.firstAt) {
        span.firstAt = span.markAt = t;
        span.mute = 0;
        span.markBytes = span.at;
      }
      span.gotAt = t;
      if (span.at - span.startedFrom > LIMITS.minPiece / 8) span.tries = 0;
      // The piece may have been shared out since it was asked for.
      if (span.at + d.length > span.to) d = d.slice(0, span.to - span.at);
      file.stats.bytes += d.length;
      fill(feed, span, d);
      if (span.at >= span.to) done(feed, span);
      pump(feed);
    });
    var cut = function () { if (mine()) failed(feed, span, 'cut the connection', 0, 0); };
    res.on('end', cut);
    res.on('aborted', cut);
    res.on('close', cut);
    res.on('error', cut);
  });
  if (mine()) span.call = call;
}

function sizeOf(res) {
  var m = /\/(\d+)$/.exec(res.headers['content-range'] || '');
  return m ? Number(m[1]) : 0;
}

// The average speed a connection had, for the diagnostics. Short ones say little.
function noteSpeed(file, span) {
  var ms = span.gotAt - span.firstAt;
  var bytes = span.at - span.startedFrom;
  if (!span.firstAt || ms < 1000 || bytes < 256 * 1024) return;
  var speed = Math.round((bytes / ms) * 1000);
  if (!file.stats.slowest || speed < file.stats.slowest) file.stats.slowest = speed;
  if (speed > file.stats.fastest) file.stats.fastest = speed;
  file.speeds = (file.speeds || []).concat(speed).slice(-9);
}

function done(feed, span) {
  noteSpeed(feed.file, span);
  stopCall(span);
  plan(feed);
}

function failed(feed, span, why, status, retryAfter) {
  var file = feed.file;
  var now = Date.now();
  stopCall(span);
  span.tries++;
  file.stats.errors++;
  file.stats.last = why;
  if (status === 429 || status === 503 || status === 509 || status === 204) {
    file.calmUntil = now + Math.min(60, retryAfter || 10) * 1000;
    // "Too many": those it still serves are what it allows.
    file.cap = Math.max(1, running(feed));
    file.capUntil = now + LIMITS.calmMs;
  } else if (status || span.tries >= 2) leave(file, span, true);
  span.retryAt = Math.max(now + Math.min(8000, 250 * Math.pow(2, span.tries - 1)), file.calmUntil || 0);
}

// Gives a connection up for a new one, from the byte it had reached. dead: the host may be gone.
function swap(feed, span, why, dead) {
  var file = feed.file;
  noteSpeed(file, span);
  stopCall(span);
  file.stats.swaps++;
  file.stats.last = why;
  span.swaps++;
  span.retryAt = 0;
  if (dead) leave(file, span, false);
}

// Bytes a second the film needs.
function need(file) {
  return file.size / (file.seconds > 0 ? file.seconds : LIMITS.defaultSeconds);
}

// The piece the player gets to next, when it will get there soon.
function urgent(feed) {
  if (!settledIn(feed) || ready(feed) >= need(feed.file) * LIMITS.urgentSeconds) return null;
  for (var i = 0; i < feed.spans.length; i++) {
    var s = feed.spans[i];
    if (s.at < s.to && s.to > feed.pos) return s;
  }
  return null;
}

// The player reads the film here (and not only the header).
function settledIn(feed) {
  return feed.proven || feed.sent >= LIMITS.provenAfter;
}

// The piece being waited for takes too long: its connection keeps what it can bring while others start,
// and those that are free share the rest. false: that can't be done.
function shareOut(feed, s, now) {
  var file = feed.file;
  var most = now < (file.capUntil || 0) ? file.cap : LIMITS.topLanes;
  var left = s.to - s.at;
  var free = Math.min(3, most - running(feed), Math.floor(left / LIMITS.urgentPiece));
  if (free < 1 || !mayAsk(file, now)) return false;
  if (left / s.rate < 1.5) return true; // it is as good as in
  var at = s.at + Math.floor(Math.min(left / (free + 1), s.rate));
  var end = s.to;
  var size = Math.ceil((end - at) / free);
  var place = feed.spans.indexOf(s) + 1;
  s.to = at;
  for (var i = 0; i < free; i++) {
    var other = piece(at, Math.min(at + size, end));
    feed.spans.splice(place + i, 0, other);
    at = other.to;
    file.stats.splits++;
    if (mayAsk(file, now)) ask(feed, other);
  }
  return true;
}

// Is each connection bringing its piece in time?
function judge(feed, now) {
  var file = feed.file;
  var count = running(feed);
  var typical = usual(feed, now);
  var first = urgent(feed);
  if (file.finding && now - file.finding.askedAt > LIMITS.lookupMs) stopFinding(file);
  feed.spans.slice().forEach(function (s) {
    if (!s.call) return;
    // (Looking the link up again takes the time it takes: cut short, it would have to start over.)
    var waits = s === first && file.lookup !== s ? LIMITS.urgentShare : 1;
    var waited = now - s.askedAt;
    if (!s.firstAt && file.lookup === s) {
      if (waited > LIMITS.lookupMs) swap(feed, s, 'no answer', true);
      else if (waited > LIMITS.aloneMs && file.lastFinal && !file.bad && now >= (file.capUntil || 0)) apart(file, s);
      return;
    }
    if (!s.firstAt) {
      // One request may just have got lost: the same address first, another one when that is silent too.
      if (waited > Math.min(patience(file), LIMITS.noAnswerMs * waits)) swap(feed, s, 'no answer', ++s.mute > 1);
      return;
    }
    if (now - s.gotAt > LIMITS.silentMs * waits) return swap(feed, s, 'went silent', true);
    if (now - s.markAt >= LIMITS.measureMs) {
      var speed = ((s.at - s.markBytes) / (now - s.markAt)) * 1000;
      s.rate = s.rate ? s.rate * 0.5 + speed * 0.5 : speed;
      s.markAt = now;
      s.markBytes = s.at;
    }
    if (now - s.firstAt < LIMITS.judgeMs * waits || !s.rate) return;
    // Late: the piece would not be whole in half the time the player takes to reach its end.
    var left = s.to - s.at;
    if (left / s.rate <= (s.to - feed.pos) / need(file) / 2) return;
    if (s === first && shareOut(feed, s, now)) return;
    // Not even its share, and this host has done better: draw again.
    if (s.rate < need(file) / count && s.rate < (typical ? typical / 2 : Infinity) && s.swaps < LIMITS.swapsPerPiece) return swap(feed, s, 'too slow');
    // As fast as they get here, but one is not enough: another connection takes the second half.
    var most = now < (file.capUntil || 0) ? file.cap : Math.min(lanes(file, now) + 1, LIMITS.topLanes);
    if (count < most && left >= LIMITS.minPiece && mayAsk(file, now)) {
      var half = s.at + Math.floor(left / 2);
      var other = piece(half, s.to);
      s.to = half;
      feed.spans.splice(feed.spans.indexOf(s) + 1, 0, other);
      file.stats.splits++;
      count++;
      ask(feed, other);
    }
  });
}

// All the connections there may be are running, and still the film doesn't get ahead: as many as it
// takes at the speed they turn out to have here.
function more(feed, now) {
  var file = feed.file;
  var most = file.lanes || LIMITS.lanes;
  if (most >= LIMITS.topLanes || now < (file.capUntil || 0) || !settledIn(feed)) return;
  if (now - feed.moreAt < LIMITS.moreEveryMs || running(feed) < most) return;
  if (ready(feed) >= windowBytes() / 2) return;
  var rates = settled(feed, now);
  if (rates.length < 2) return;
  var each = rates.reduce(function (a, b) { return a + b; }, 0) / rates.length;
  var wanted = Math.ceil((need(file) * LIMITS.plenty) / each);
  if (wanted <= most) return;
  file.lanes = Math.min(wanted, LIMITS.topLanes);
  feed.moreAt = now;
}

// Starts what can be started: pieces that lost their connection first, then new ones while a whole
// piece fits in the memory for this stream.
function plan(feed) {
  if (!feed.res) return;
  var file = feed.file;
  var now = Date.now();
  var most = settledIn(feed) ? lanes(file, now) : 1;
  var count = running(feed);
  for (var i = 0; i < feed.spans.length; i++) {
    var s = feed.spans[i];
    if (s.call || s.at >= s.to || now < s.retryAt) continue;
    // The one being waited for goes anyway, but not past what the host said it takes.
    if (count >= Math.max(most, 1) && (s.to > feed.pos + LIMITS.minPiece || now < (file.capUntil || 0))) continue;
    if (!mayAsk(file, now)) return;
    ask(feed, s);
    if (s.call) count++;
  }
  var active = feeds.filter(function (f) { return f.res; }).length || 1;
  var room = Math.max(LIMITS.minPiece, Math.floor(windowBytes() / active));
  // The player may still go back to where it was: there isn't memory for two.
  if (feeds.some(function (f) { return !f.res; })) room = Math.min(room, LIMITS.looking);
  // Small enough for every connection to have one in the window.
  var least = room < LIMITS.minPiece * 6 ? LIMITS.minPiece / 2 : LIMITS.minPiece;
  var size = Math.max(least, Math.min(LIMITS.maxPiece, Math.floor(room / Math.max(3, most))));
  while (count < most && mayAsk(file, now)) {
    var last = feed.spans.length ? Math.max(feed.spans[feed.spans.length - 1].to, feed.pos) : feed.pos;
    if (last >= file.size) return;
    var to = Math.min(last + Math.min(size, Math.max(LIMITS.firstPiece, Math.floor((last - feed.start) / 2))), file.size);
    if (file.size - to < LIMITS.block) to = file.size; // no crumbs at the end
    if (last > feed.pos && to - feed.pos > room) return;
    var next = piece(last, to);
    feed.spans.push(next);
    ask(feed, next);
    if (!next.call) return;
    count++;
  }
}

// ---------- To the player ----------
var PIECE_OUT = 256 * 1024;

function pump(feed) {
  var res = feed.res;
  while (res && feed.res === res && !feed.blocked) {
    if (feed.pos > feed.end) {
      if (!feed.ended) {
        feed.ended = true;
        res.end(); // its "finish" says when the last blocks are out of use
      }
      break;
    }
    var there = ready(feed);
    if (feed.scan && there > 0) there = Math.min(there, clean(feed, feed.pos + there) - feed.pos);
    var n = Math.min(there, feed.end + 1 - feed.pos, PIECE_OUT);
    if (n <= 0) {
      if (!feed.waitingSince) feed.waitingSince = Date.now();
      break;
    }
    if (feed.waitingSince) {
      noteDry(feed, Date.now());
      feed.waitingSince = 0;
    }
    var b = Math.floor(feed.pos / LIMITS.block);
    var inBlock = feed.pos - b * LIMITS.block;
    n = Math.min(n, LIMITS.block - inBlock);
    var out = feed.blocks[b].slice(inBlock, inBlock + n);
    if (feed.pos < feed.patchesEnd) out = feed.patch(Buffer.concat([out]), feed.pos, feed.patches); // on a copy: the block stays as the file is
    feed.pos += n;
    feed.sent += n;
    feed.file.stats.taken += n;
    if (!res.write(out, null, flushedTo(feed, res, feed.pos))) feed.blocked = true;
  }
  trim(feed);
}

// ---- The film without its subtitle tracks ----
// The places of the headers gone past, so that a player that goes on from the middle of an element is
// given a clean film again: file.runs, the newest first, each in the film's order.
var RUNS = 4;
var STEPS = 20000; // of one run: well over a hundred megabytes

function clean(feed, end) {
  var scan = feed.scan;
  var steps = scan.run;
  var upTo = feed.hide.blank(scan, feed.hide.hidden, scan.view, feed.pos, end, feed.file.size, steps);
  if (steps.length > STEPS * 1.5) steps.splice(0, steps.length - STEPS);
  return upTo;
}

function startScan(feed, from) {
  var file = feed.file;
  file.runs = file.runs || [];
  var at = from === 0 ? 0 : -1;
  file.runs.forEach(function (run) {
    if (at >= 0 || !run.length || run[0] > from || run[run.length - 1] < from) return;
    var lo = 0;
    var hi = run.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (run[mid] < from) lo = mid + 1;
      else hi = mid;
    }
    at = run[lo];
  });
  var run = [];
  file.runs = [run].concat(file.runs.filter(function (r) { return r.length; })).slice(0, RUNS);
  feed.scan = { at: at, seek: from, run: run, view: viewOf(feed) };
}

// The blocks of a feed as one stretch of the file.
function viewOf(feed) {
  var size = LIMITS.block;
  return {
    read: function (at, length) {
      var n = Math.floor(at / size);
      var off = at - n * size;
      if (off + length <= size) return feed.blocks[n].slice(off, off + length);
      return Buffer.concat([feed.blocks[n].slice(off), feed.blocks[n + 1].slice(0, off + length - size)]);
    },
    write: function (at, byte) {
      var n = Math.floor(at / size);
      feed.blocks[n][at - n * size] = byte;
    },
    // Where `what` begins, between from and to; -1: nowhere there.
    find: function (what, from, to) {
      for (var at = from; at + what.length <= to;) {
        var n = Math.floor(at / size);
        var start = n * size;
        var stop = Math.min(to, start + size);
        var hit = feed.blocks[n].slice(0, stop - start).indexOf(what, at - start);
        if (hit >= 0) return start + hit;
        // It may lie across two blocks.
        for (at = Math.max(at, stop - what.length + 1); at < stop && at + what.length <= to; at++) {
          var piece = this.read(at, what.length);
          var same = true;
          for (var i = 0; i < what.length && same; i++) same = piece[i] === what[i];
          if (same) return at;
        }
        at = Math.max(at, stop);
        if (stop === to) return -1;
      }
      return -1;
    }
  };
}

function flushedTo(feed, res, pos) {
  return function () {
    if (feed.res === res && pos > feed.flushed) feed.flushed = pos;
  };
}

// The player had to wait. The start, and the wait after a seek, are not counted.
function noteDry(feed, now) {
  var ms = now - feed.waitingSince;
  if (ms < 1000 || feed.sent < LIMITS.provenAfter) return;
  feed.file.stats.dry++;
  feed.file.stats.dryMs += ms;
}

// The last minute, second by second, so that a stop can be explained afterwards:
// [in hand (MB), came in (KB), given to the player (KB), quarters of the second it had to wait,
//  connections, free on the TV (MB), quarters of the second the player took nothing more (it was full),
//  how late this process was (ms): the TV's processor was busy].
var TRACE = 60;
var lateBy = 0; // the last tick, against when it was due
var tickedAt = 0;

function note(feed, now) {
  var file = feed.file;
  var s = file.stats;
  var sec = feed.second;
  if (!sec) sec = feed.second = { at: now, bytes: s.bytes, taken: s.taken, waits: 0, full: 0, late: 0 };
  if (feed.waitingSince) sec.waits++;
  if (feed.blocked) sec.full++;
  sec.late = Math.max(sec.late, lateBy);
  if (now - sec.at < 1000) return;
  var free = Math.round(freeMemory() / MB);
  var room = Math.round(windowBytes() / MB);
  if (settledIn(feed)) {
    s.leastFree = s.leastFree ? Math.min(s.leastFree, free) : free;
    s.leastWindow = s.leastWindow ? Math.min(s.leastWindow, room) : room;
  }
  var given = s.taken - sec.taken;
  file.trace = (file.trace || []).concat([[Math.round(ready(feed) / MB), Math.round((s.bytes - sec.bytes) / 1024), Math.round(given / 1024), sec.waits, running(feed), free, sec.full, sec.late]]).slice(-TRACE);
  // Waiting most of the time, and given less than the film needs: it lives on its own reserve.
  if (settledIn(feed) && now - feed.since > 5000 && sec.waits >= 2 && given < need(file)) s.short++;
  feed.second = null;
}

function tick() {
  var now = Date.now();
  lateBy = tickedAt ? Math.max(0, now - tickedAt - LIMITS.tickMs) : 0;
  tickedAt = now;
  feeds.slice().forEach(function (feed) {
    if (!feed.res) {
      if (now - feed.idleSince > LIMITS.stopMs) feed.spans.forEach(stopCall);
      var wanted = now - (feed.file.polledAt || 0) < LIMITS.pollMs && freeMemory() >= LIMITS.low;
      if (now - feed.idleSince > LIMITS.idleMs && !wanted) drop(feed);
      return;
    }
    // The player has settled here: what an earlier place held is given back.
    if (feed.sent >= LIMITS.provenAfter && now - feed.since > LIMITS.lookMs) feeds.filter(function (f) { return !f.res; }).forEach(drop);
    note(feed, now);
    shed(feed);
    judge(feed, now);
    more(feed, now);
    plan(feed);
    if (feed.waitingSince && now - feed.waitingSince > LIMITS.giveUpMs) {
      var res = feed.res;
      feed.file.stats.last = 'gave up: ' + feed.file.stats.last;
      feed.file.content = false;
      feed.res = null;
      feed.idleSince = now;
      if (res.socket) res.socket.destroy(); // a broken stream, not a short film
      drop(feed);
    }
  });
}

// ---------- Requests from the player ----------
// "bytes=a-b", "bytes=a-", "bytes=-n": { from, to }; null: all of it; false: outside the file.
function parseRange(header, size) {
  var m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  var from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  var to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from >= size || to < from ? false : { from: from, to: to };
}

// Does this feed hold, or is it about to read, the byte at `start`?
function covers(feed, start) {
  var last = feed.spans.length ? feed.spans[feed.spans.length - 1].to : feed.pos;
  return start >= feed.from && start < last;
}

// Or does it hold what comes soon after `start`? A reopened player comes back to the picture it showed,
// and what it had read past that is gone with it.
function follows(feed, start) {
  return feed.proven && start < feed.from && feed.from - start <= LIMITS.rejoin;
}

// The stretch from `start` to what a feed holds is fetched again.
function prepend(feed, start) {
  feed.spans = feed.spans.filter(function (s) { return s.to > feed.from; });
  if (feed.spans.length) {
    if (feed.spans[0].from < feed.from) feed.spans[0].from = feed.from;
    feed.from = feed.spans[0].from;
  }
  var gap = [];
  for (var at = start; at < feed.from; at = gap[gap.length - 1].to) gap.push(piece(at, Math.min(at + (gap.length ? LIMITS.minPiece : LIMITS.firstPiece), feed.from)));
  feed.spans = gap.concat(feed.spans);
  feed.from = start;
}

// Moves a feed nobody reads to `start`, a place it covers, or that it follows.
function rewind(feed, start) {
  if (start < feed.from) prepend(feed, start);
  feed.spans = feed.spans.filter(function (s) {
    if (s.to > start || s.at >= s.to) return true;
    stopCall(s); // a hole behind the new place
    feed.from = Math.max(feed.from, s.to);
    return false;
  });
  feed.spans.forEach(function (s) {
    if (s.from < start && s.at < start && s.to > start) {
      stopCall(s);
      s.from = s.at = start;
      s.retryAt = 0;
      feed.from = start;
    }
  });
  feed.pos = feed.flushed = start;
  cutBack(feed, budget());
}

// Answers the player's request for `file` ({ url, final, size, type, head, agent }).
// change: { patches, end, apply } to alter the first bytes on the way (filetracks.cjs), or null; with
// { hidden, blank } to take tracks out of the whole film.
function serve(file, req, res, change) {
  if (!file.stats) file.stats = newStats();
  if (!file.asked) file.asked = [];
  file.stats.asked++;
  var range = parseRange(req.headers.range, file.size);
  var head = { 'Content-Type': file.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
  if (range === false) {
    head['Content-Range'] = 'bytes */' + file.size;
    head['Content-Length'] = 0;
    res.writeHead(416, head);
    return res.end();
  }
  var from = range ? range.from : 0;
  var to = range ? range.to : file.size - 1;
  head['Content-Length'] = to - from + 1;
  if (range) head['Content-Range'] = 'bytes ' + from + '-' + to + '/' + file.size;
  res.writeHead(range ? 206 : 200, head);
  if (req.method === 'HEAD') return res.end();
  req.socket.setTimeout(0); // older Node.js hangs up after 2 quiet minutes: a paused film

  var gone = false;
  var feed = null;
  var leave = function () {
    gone = true;
    if (!feed || feed.res !== res) return;
    file.content = !feed.waitingSince; // it hung up by itself, with nothing owed to it
    feed.res = null;
    feed.flushed = feed.pos;
    feed.waitingSince = 0;
    feed.idleSince = Date.now();
    feed.proven = settledIn(feed);
  };
  res.on('finish', leave);
  res.on('close', leave);
  res.on('error', leave);

  var begin = function () {
    if (gone) return;
    // Streams that nobody reads, the one that holds most first.
    var idle = feeds.filter(function (f) { return !f.res; }).sort(function (a, b) { return ready(b) - ready(a); });
    var here = idle.filter(function (f) { return f.file === file; });
    feed = here.filter(function (f) { return covers(f, from); })[0] || here.filter(function (f) { return follows(f, from); })[0] || null;
    // The one that holds most is kept, in case the player comes back to it: a reopened one first looks
    // at the header and the index.
    idle.forEach(function (f, i) {
      if (f === feed) return;
      if (i > 0 || f.file !== file) drop(f);
      else f.spans.forEach(stopCall);
    });
    if (feed) {
      if (from !== feed.pos && ready(feed) > LIMITS.minPiece) file.stats.kept++;
      rewind(feed, from);
    } else {
      feed = new Feed(file, from);
      feeds.push(feed);
    }
    feed.res = res;
    feed.since = Date.now();
    file.content = false;
    feed.end = to;
    feed.sent = 0;
    feed.blocked = false;
    feed.ended = false;
    feed.waitingSince = 0;
    feed.patches = change ? change.patches : [];
    feed.patchesEnd = change ? change.end : 0;
    feed.patch = change ? change.apply : null;
    feed.hide = change && change.hidden ? change : null;
    feed.scan = null;
    if (feed.hide) startScan(feed, from);
    res.on('drain', function () {
      if (feed.res !== res) return;
      feed.blocked = false;
      pump(feed);
      plan(feed);
    });
    if (!timer) timer = setInterval(tick, LIMITS.tickMs);
    pump(feed);
    plan(feed);
  };
  // After a seek the new request can arrive a moment before the old one hangs up: waiting for that
  // lets the new one go on with what the old one had read.
  if (feeds.some(function (f) { return f.res && f.file === file && covers(f, from); })) setTimeout(begin, 120);
  else begin();
}

// For the app: how the stream is doing. seconds: the film's length, once the app knows it.
function status(file, seconds) {
  if (seconds > 0) file.seconds = seconds;
  file.polledAt = Date.now();
  var feed = null;
  feeds.forEach(function (f) {
    if (f.file === file && f.res && (!feed || f.sent > feed.sent)) feed = f;
  });
  var s = file.stats || newStats();
  return {
    active: !!feed,
    content: !feed && !!file.content, // the player isn't asking for anything: it has all it wants for now
    ahead: feed ? ready(feed) : 0,
    given: feed ? feed.sent : 0, // to the player, on the connection it has now
    window: windowBytes(),
    memory: (taken + pool.length) * LIMITS.block,
    free: freeMemory(),
    need: Math.round(need(file)),
    connections: feed ? running(feed) : 0,
    lanes: lanes(file, Date.now()),
    asked: s.asked, // by the player: how often, and how much it was given
    taken: s.taken,
    waiting: !!(feed && feed.waitingSince && Date.now() - feed.waitingSince > 500),
    requests: s.requests,
    bytes: s.bytes,
    swaps: s.swaps,
    splits: s.splits,
    errors: s.errors,
    links: s.links,
    dry: s.dry,
    dryMs: s.dryMs,
    short: s.short, // seconds the player got less than the film needs
    kept: s.kept, // how often a reopened player found what was read ahead still there
    leastFree: s.leastFree, // MB, over the film so far
    leastWindow: s.leastWindow,
    trace: file.trace || [],
    slowest: s.slowest,
    fastest: s.fastest,
    last: s.last
  };
}

module.exports = {
  LIMITS: LIMITS,
  use: function (open) { openUrl = open; },
  serve: serve,
  status: status,
  parseRange: parseRange,
  windowFor: windowFor,
  // For the tests: streams open, blocks in use and at rest.
  held: function () { return { feeds: feeds.length, taken: taken, pool: pool.length }; }
};

})(module);
return module.exports;
})();
var FILETRACKS = (function () {
var module = { exports: {} };
(function (module) {
// Audio tracks of a film, for the TV helper (remote-service.js; the build puts both in one file).
//
// Samsung's web player lists a file's audio tracks and accepts a change of track, but on many files
// it goes on playing the first one (Plex and Jellyfin met the same thing). So the TV is given a file
// whose first audio track is the wanted one: this reads the file's header, and passes the file on
// with a header changed in place. Nothing else moves: sizes, the seek index and the film itself stay
// as they are. Nothing is converted, the PC is not needed.
//   MKV: the audio tracks' entries in the track list change places, the wanted one in front. The file
//   stays an ordinary one, as if it had been made in that order (what people do by hand with
//   MKVToolNix for Samsung TVs). Until fork.11 the other tracks were given a type players skip
//   instead: the user's TV (2023, Tizen 7) refused those files, though FFmpeg and GStreamer take them.
//   MP4: the other audio tracks are labelled as free space.
//
// Subtitle tracks (MKV) are taken out on the way too: Samsung's players are reported to stutter on files
// with some 20 to 30 of them (Emby topic 109844, jellyfin-tizen#289, Plex forum 821426), and remuxing the
// film without them cured it. The app never shows them through the TV's player. Each entry, in the track
// list and in the film, becomes padding by its first byte; players skip that, and nothing moves. The list
// alone won't do: FFmpeg, and so Chrome, drops most of a film that has data of tracks it doesn't list.
//
// Runs on the TV's old Node.js, so plain ES5.
'use strict';

var http = require('http');
var https = require('https');
var urls = require('url');
// In dist/ the build puts readahead.cjs into the same file.
var readahead = typeof READAHEAD === 'object' ? READAHEAD : require('./readahead.cjs');

var CHUNK = 256 * 1024; // read from the file at a time while looking for the tracks
var MAX_READ = 24 * 1024 * 1024; // gives up on a header bigger than this
var MAX_TRACKS_ELEMENT = 8 * 1024 * 1024;

// ---------- Reading the header ----------
// read(offset, length, cb(err, buffer)): the buffer is shorter at the end of the file.
// cb(err, { kind, audio: [{ lang, title, codec, channels, isDefault, ... }], ... }); the rest is what
// patchesFor() needs.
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
      // always: the list's checksum would no longer be right: it becomes padding.
      // entries: the list, piece by piece: { audio: position in out.audio or -1, at, bytes }.
      // subs: the subtitle tracks, { at, number }.
      var out = { kind: 'mkv', audio: [], always: [], entries: [], subs: [] };
      try {
        children(buf, e.data, function (entry, body) {
          if (entry.id === 0xbf) out.always.push({ at: entry.at, bytes: [0xec] });
          var tr = entry.id === 0xae ? mkvTrack(entry, body) : null;
          var sub = entry.id === 0xae && !tr ? subtitleNumber(entry, body) : 0;
          if (sub) out.subs.push({ at: entry.at, number: sub });
          out.entries.push({ sub: !!sub, audio: tr ? out.audio.length : -1, at: entry.at, bytes: buf.slice(entry.at - e.data, entry.data - e.data + entry.size) });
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

// The number a subtitle track's data goes by, 0 for another kind of track.
function subtitleNumber(entry, body) {
  var type = 0;
  var number = 0;
  children(body, entry.data, function (e, v) {
    if (e.id === 0x83) type = uint(v);
    else if (e.id === 0xd7) number = uint(v);
  });
  return type === 17 ? number : 0;
}

// first, later: what to change in the entry itself when its track is put first or comes later,
// [{ off: from the start of the entry, byte }]. The file's main track is the first one then.
function mkvTrack(entry, body) {
  var type = 0;
  var lang = 'eng'; // the format's default, left out of the file
  var tag = ''; // the newer, more exact code ("pt-BR")
  var tr = { lang: '', title: '', codec: '', channels: 1, isDefault: true, first: [], later: [] };
  var change = function (list, at, byte) { list.push({ off: at - entry.at, byte: byte }); };
  children(body, entry.data, function (e, v) {
    if (e.id === 0x83) type = uint(v);
    else if (e.id === 0xbf) {
      change(tr.first, e.at, 0xec); // the entry's own checksum
      change(tr.later, e.at, 0xec);
    } else if (e.id === 0x22b59c) lang = text(v);
    else if (e.id === 0x22b59d) tag = text(v);
    else if (e.id === 0x536e) tr.title = text(v);
    else if (e.id === 0x86) tr.codec = text(v);
    else if (e.id === 0x88) {
      tr.isDefault = uint(v) !== 0;
      if (e.size > 0) {
        change(tr.first, e.data + e.size - 1, 1);
        change(tr.later, e.data + e.size - 1, 0);
      }
    } else if (e.id === 0xb9 && e.size > 0 && uint(v) === 0) change(tr.first, e.data + e.size - 1, 1); // marked "disabled"
    else if (e.id === 0xe1) {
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
// What has to change in the file for a player that takes the first audio track to play `keep` (a
// position in file.audio, -1: as they are): [{ at, bytes }]. bare: without the subtitle tracks (MKV).
function patchesFor(file, keep, bare) {
  if (file.kind === 'mkv') {
    var order = keep >= 0 ? reordered(file, keep, bare) : null;
    var subs = !bare ? [] : file.subs.filter(function (s) {
      return !order || s.at < order.at || s.at >= order.at + order.bytes.length;
    }).map(function (s) { return { at: s.at, bytes: [0xec] }; });
    return file.always.concat(order || [], subs);
  }
  if (keep < 0) return [];
  var out = file.always.concat(file.audio[keep].keep);
  file.audio.forEach(function (tr, i) {
    if (i !== keep) out = out.concat(tr.hide);
  });
  return out;
}

// The part of an MKV's track list from its first audio entry to its last, with `keep` in front of the
// other audio tracks. Whatever stands between them stays in its place in the order.
function reordered(file, keep, bare) {
  var order = [keep];
  var from = -1;
  var to = 0;
  file.audio.forEach(function (tr, i) { if (i !== keep) order.push(i); });
  file.entries.forEach(function (e, i) {
    if (e.audio < 0) return;
    if (from < 0) from = i;
    to = i;
  });
  var parts = file.entries.slice(from, to + 1).map(function (e) {
    if (e.audio < 0) {
      if (!bare || !e.sub) return e.bytes;
      var gone = Buffer.concat([e.bytes]); // a copy
      gone[0] = 0xec;
      return gone;
    }
    var i = order.shift();
    var bytes = Buffer.concat([file.entries.filter(function (x) { return x.audio === i; })[0].bytes]); // a copy
    file.audio[i][i === keep ? 'first' : 'later'].forEach(function (c) { bytes[c.off] = c.byte; });
    return bytes;
  });
  return { at: file.entries[from].at, bytes: Buffer.concat(parts) };
}

// Applies them to a piece of the file that starts at `offset`. Changes `buf` itself.
function applyPatches(buf, offset, patches) {
  for (var i = 0; i < patches.length; i++) {
    var at = patches[i].at;
    var end = Math.min(at + patches[i].bytes.length, offset + buf.length);
    for (var p = Math.max(at, offset); p < end; p++) buf[p - offset] = patches[i].bytes[p - at];
  }
  return buf;
}

// Where the last change ends: from here on the file is exactly the original.
function patchesEnd(patches) {
  return patches.reduce(function (most, p) {
    return Math.max(most, p.at + p.bytes.length);
  }, 0);
}

// ---------- The film without its subtitle tracks ----------
// Walks through the film in the order it is sent, from one element's header to the next, and turns the
// data of the tracks in `hidden` ({ number: true }) into padding.
//   view: { read(at, length) -> Buffer, write(at, byte), find(bytes, from, to) -> place or -1 }: what is held
//   scan: { at: the next element's header, or -1 while that isn't known, seek: where to look for it from }
//   from, end: what is held and still to be sent; size: the file's; steps: gets the places of the headers
// Returns up to where the film may be sent.
var HEADER = 48; // enough for a block group's header, and its block's
var AHEAD = 4 * 1024 * 1024; // done this far ahead of the player at a time
var CLUSTER = bytesOf([0x1f, 0x43, 0xb6, 0x75]);
// The other elements that stand next to each other in a film, and are stepped over.
var STEP_OVER = [0x1a45dfa3, 0xe7, 0xa7, 0xab, 0xec, 0x5854, 0xaf, 0x1c53bb6b, 0x1254c367, 0x1941a469, 0x1043a770, 0x114d9b74, 0x1549a966, 0x1654ae6b];

function bytesOf(list) {
  return Buffer.allocUnsafe ? Buffer.from(list) : new Buffer(list);
}

function blank(scan, hidden, view, from, end, size, steps) {
  while (scan.at < from + AHEAD) {
    if (scan.at < 0) {
      // A player that starts somewhere else: the next cluster is where the headers are again.
      var hit = view.find(CLUSTER, scan.seek, end);
      if (hit < 0) {
        scan.seek = Math.max(scan.seek, end - CLUSTER.length + 1);
        return end >= size ? size : Math.max(from, scan.seek);
      }
      if (hit + HEADER > end && end < size) {
        scan.seek = hit;
        return hit;
      }
      if (!isCluster(view.read(hit, Math.min(HEADER, size - hit)), hit)) {
        scan.seek = hit + 1;
        continue;
      }
      scan.at = hit;
    }
    if (scan.at >= size) return end;
    if (scan.at + HEADER > end && end < size) return Math.min(scan.at, end); // the rest of it is still to come
    var buf = view.read(scan.at, Math.min(HEADER, size - scan.at));
    var next = stepOver(buf, scan.at, hidden, view);
    if (next < 0) {
      scan.seek = scan.at + 1; // not a header after all
      scan.at = -1;
      continue;
    }
    steps.push(scan.at);
    scan.at = next;
  }
  return Math.min(scan.at, end);
}

// Where the element after the one at `at` begins; -1: that is no element of a film.
function stepOver(buf, at, hidden, view) {
  try {
    var e = element(buf, 0, at);
    if (!e) return -1;
    if (e.id === 0x18538067 || e.id === 0x1f43b675) return e.data; // the film, a cluster: into it
    if (e.size < 0) return -1;
    if (e.id === 0xa3) {
      if (hidden[trackOf(buf, e.data - at)]) view.write(at, 0xec);
    } else if (e.id === 0xa0) {
      var block = element(buf, e.data - at, at);
      if (block && block.id === 0xa1 && hidden[trackOf(buf, block.data - at)]) view.write(at, 0xec);
    } else if (e.id === 0xbf) view.write(at, 0xec); // a cluster's checksum: no longer right
    else if (STEP_OVER.indexOf(e.id) < 0) return -1;
    return e.data + e.size;
  } catch (x) {
    return -1;
  }
}

// The track number a block starts with.
function trackOf(buf, pos) {
  var len = 1;
  var mask = 0x80;
  while (mask && !(buf[pos] & mask)) {
    len++;
    mask >>= 1;
  }
  var n = buf[pos] & (mask - 1);
  for (var i = 1; i < len; i++) n = n * 256 + buf[pos + i];
  return n;
}

// Those four bytes can stand anywhere in a picture's data: a cluster goes on with its time.
function isCluster(buf, at) {
  try {
    var e = element(buf, 0, at);
    var first = e && element(buf, e.data - at, at);
    return !!first && (first.id === 0xe7 || first.id === 0xbf || first.id === 0xec) && first.size >= 0 && first.size < 64;
  } catch (x) {
    return false;
  }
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
    var opts = { hostname: target.hostname.replace(/^\[|\]$/g, ''), port: target.port || undefined, path: target.path, auth: target.auth || undefined, headers: headers, agent: false }; // agent: a connection of its own, never one gone stale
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

// A reader for readTracks() over HTTP, keeping what it fetched. onAnswer(finalUrl, response, offset, piece).
function httpReader(url, agent, onAnswer) {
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
        if (onAnswer) onAnswer(finalUrl, res, offset, buf);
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
var MIN_STREAM = 32 * 1024 * 1024; // smaller files (and playlists) gain nothing from reading ahead
// The last ones asked for: { id, url, final, finalAt, tracks (null: not an MKV or MP4), why,
// size (0: the host doesn't serve parts), type, head (the first piece of the file), agent }
var files = [];

function newId() {
  return require('crypto').randomBytes(12).toString('hex');
}

function streams(file) {
  return file.size >= module.exports.minStream;
}

// Reads the file's audio tracks:
// cb(err, { id, kind, audio: [{ lang, title, codec, channels, isDefault }], subs, stream, error }).
// subs: how many subtitle tracks play() can leave out.
// stream: play() can read it ahead for the player. A file it can do that with but whose tracks it
// can't read has an empty kind, and error says why.
function list(url, agent, cb) {
  var answer = function (file) {
    cb(null, {
      id: file.id,
      kind: file.tracks ? file.tracks.kind : '',
      audio: (file.tracks ? file.tracks.audio : []).map(function (tr) {
        return { lang: tr.lang, title: tr.title, codec: tr.codec, channels: tr.channels, isDefault: tr.isDefault };
      }),
      subs: file.tracks && file.tracks.subs ? file.tracks.subs.length : 0,
      stream: streams(file),
      error: file.why || undefined
    });
  };
  for (var i = 0; i < files.length; i++) if (files[i].url === url) return answer(files[i]);
  if (!allowed(urls.parse(url))) return cb(new Error('address not allowed'));
  var file = { id: newId(), url: url, final: '', finalAt: 0, tracks: null, why: '', size: 0, type: '', head: null, agent: agent };
  var over = false;
  readTracks(
    httpReader(url, agent, function (finalUrl, res, offset, piece) {
      file.final = finalUrl;
      file.finalAt = Date.now();
      if (offset > 0 || file.head) return;
      file.head = piece;
      file.type = res.headers['content-type'] || '';
      var total = /^bytes 0-\d+\/(\d+)$/.exec(res.headers['content-range'] || '');
      file.size = total ? Number(total[1]) : 0;
    }),
    function (err, tracks) {
      if (over) return;
      over = true;
      if (err && !streams(file)) return cb(err);
      if (err) file.why = String(err.message);
      else file.tracks = tracks;
      files.push(file);
      if (files.length > KEEP_FILES) files.shift();
      answer(file);
    }
  );
}

// The file read ahead (readahead.cjs), for the TV's own player: /api/stream/<id>/<track>/<any name>.
// track: the audio track the player should play (put first, see above), or "all" for the file as it is;
// with "-bare" after it, without the subtitle tracks.
function stream(req, res, pathname) {
  var m = /^\/api\/stream\/([0-9a-f]+)\/(\d+|all)(-bare)?\//.exec(pathname) || [];
  var file = byId(m[1]);
  var keep = m[2] === 'all' ? -1 : parseInt(m[2], 10);
  var refuse = function (status) {
    res.writeHead(status, { 'Content-Length': 0 });
    res.end();
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
  if (!file || !streams(file) || (keep >= 0 && !(file.tracks && file.tracks.audio[keep]))) return refuse(404);
  if (!file.type || /^(application\/(octet-stream|force-download|x-download)|text\/)/i.test(file.type)) file.type = file.tracks && file.tracks.kind === 'mp4' ? 'video/mp4' : 'video/x-matroska';
  var bare = !!m[3] && !!file.tracks && !!file.tracks.subs && file.tracks.subs.length > 0;
  var patches = keep >= 0 || bare ? patchesFor(file.tracks, keep, bare) : [];
  var hidden = null;
  if (bare) {
    hidden = {};
    file.tracks.subs.forEach(function (s) { hidden[s.number] = true; });
  }
  readahead.serve(file, req, res, patches.length ? { patches: patches, end: patchesEnd(patches), apply: applyPatches, hidden: hidden, blank: blank } : null);
}

// How the reading ahead of a film goes, for the app. seconds: the film's length, when it knows it.
function streamStatus(id, seconds) {
  var file = byId(id);
  return file ? readahead.status(file, seconds) : null;
}

function byId(id) {
  return files.filter(function (f) { return f.id === id; })[0];
}

// The file with that audio track put first: /api/play/<id>/<track>/<any name>. For the TV's own player, when
// the film comes from the home network (a torrent on the PC), where reading ahead gains nothing.
// All of it comes through here, also the parts after the last change: Chromium refuses a video whose
// parts come from two hosts, so a player can't be sent on to the file's own host after a seek.
function play(req, res, pathname) {
  var m = /^\/api\/play\/([0-9a-f]+)\/(\d+)\//.exec(pathname) || [];
  var file = byId(m[1]);
  var keep = parseInt(m[2], 10);
  var refuse = function (status) {
    res.writeHead(status, { 'Content-Length': 0 });
    res.end();
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
  if (!file || !file.tracks || !file.tracks.audio[keep]) return refuse(404);
  req.socket.setTimeout(0); // older Node.js hangs up after 2 quiet minutes: a paused film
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
    // no-store: or the TV's browser saves the film in its disk cache as it plays.
    var head = { 'Content-Type': up.headers['content-type'] || (file.tracks.kind === 'mp4' ? 'video/mp4' : 'video/x-matroska'), 'Cache-Control': 'no-store' };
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

readahead.use(open);

module.exports = { minStream: MIN_STREAM, blank: blank, readTracks: readTracks, patchesFor: patchesFor, applyPatches: applyPatches, patchesEnd: patchesEnd, allowed: allowed, list: list, play: play, stream: stream, streamStatus: streamStatus };

})(module);
return module.exports;
})();
// Phone remote: a TizenBrew service (Node.js 4 on the TV, so plain ES5).
// - Serves the remote page to phones on the same Wi-Fi at http://<TV IP>:8095
// - Phones send key presses and text, guarded by a 4-digit PIN shown in the app's Settings.
// - The app on the TV long-polls /api/events from 127.0.0.1 and replays them as remote keys.
// - It also fetches from the PC's Stremio server for the app (/api/relay), see relay() below.
// - It lists a film's audio tracks (/api/tracks) and gives the TV's player the film with the chosen
//   one in front (/api/play), see filetracks.cjs.
// - It reads the film ahead for the TV's player (/api/stream), see readahead.cjs.
'use strict';

var http = require('http');
var os = require('os');
// In dist/ the build puts filetracks.cjs and readahead.cjs into this file: TizenBrew loads a single service file.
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

// Answers a question of the app's own page (never one from the internet open in the TV's browser).
function toApp(req, res, status, body) {
  var origin = req.headers.origin || '';
  var head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin && isTvPage(origin)) {
    head['Access-Control-Allow-Origin'] = origin;
    head.Vary = 'Origin';
  }
  res.writeHead(status, head);
  res.end(JSON.stringify(body));
}

// How the reading ahead of a film goes (id: from /api/tracks; secs: its length, when known).
function streamStatus(req, res, q) {
  if (!isLocal(req) || !isTvPage(req.headers.origin || '')) return toApp(req, res, 403, { error: 'local only' });
  var s = filetracks.streamStatus(String(q.id || ''), parseFloat(q.secs) || 0);
  toApp(req, res, s ? 200 : 404, s || { error: 'unknown film' });
}

// The audio tracks of the film at `u`. Unlike relay() this may ask the internet (that is where the
// films are), so only the list of tracks comes back, never what the address answered, and the film
// itself (/api/play) is reached only with the random id given here, from this TV.
function listTracks(req, res, q) {
  var answer = function (status, body) { toApp(req, res, status, body); };
  if (!isLocal(req) || !isTvPage(req.headers.origin || '')) return answer(403, { error: 'local only' });
  if (req.method !== 'GET') return answer(405, { error: 'GET only' });
  filetracks.list(String(q.u || ''), req.headers['user-agent'] || '', function (err, file) {
    // An error is an answer too (a file it can't read): the app shows it in its diagnostics.
    answer(200, err ? { error: String(err.message) } : file);
  });
}

// The films out on streaming, for rent or on disc lately (the app's "In Theaters" mark leaves them
// out). MDBList's site doesn't answer web pages, so it is asked from here. One fixed address, and
// only the ids come back: this is no way out to the internet for whoever calls.
var DIGITAL = { hostname: 'mdblist.com', path: '/lists/snoak/latest-movies-digital-release/json' };
var DIGITAL_KEEP_MS = 6 * 3600000;
var DIGITAL_MAX = 2000000; // bytes
var digital = null;
var digitalAt = 0;

function digitalList(req, res) {
  if (!isLocal(req) || !isTvPage(req.headers.origin || '')) return toApp(req, res, 403, { error: 'local only' });
  if (digital && Date.now() - digitalAt < DIGITAL_KEEP_MS) return toApp(req, res, 200, digital);
  var done = false;
  var end = function (status, body) {
    if (done) return;
    done = true;
    toApp(req, res, status, body);
  };
  var out = require('https').get({ hostname: DIGITAL.hostname, path: DIGITAL.path, headers: { Accept: 'application/json' }, agent: false }, function (up) {
    var text = '';
    up.setEncoding('utf8');
    up.on('data', function (d) {
      text += d;
      if (text.length > DIGITAL_MAX) out.abort();
    });
    up.on('aborted', function () { end(502, { error: 'no answer' }); });
    up.on('end', function () {
      try {
        digital = JSON.parse(text).map(function (x) { return { id: x.id, imdb_id: x.imdb_id }; });
        digitalAt = Date.now();
        end(200, digital);
      } catch (e) {
        end(502, { error: 'unreadable answer (' + up.statusCode + ')' });
      }
    });
  });
  out.setTimeout(12000, function () { out.abort(); });
  out.on('error', function () { end(502, { error: 'no answer' }); });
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
  if (url.pathname === '/api/digital') return digitalList(req, res);
  if (url.pathname.indexOf('/api/play/') === 0) {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return filetracks.play(req, res, url.pathname);
  }
  if (url.pathname === '/api/stream') return streamStatus(req, res, q);
  if (url.pathname.indexOf('/api/stream/') === 0) {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return filetracks.stream(req, res, url.pathname);
  }
  if (req.method === 'OPTIONS') return send(res, 204, '');

  // ---- TV side (app on the same TV only) ----
  if (url.pathname === '/api/info') {
    if (!isLocal(req)) return send(res, 403, { error: 'local only' });
    return send(res, 200, { ip: tvIp(), port: PORT, pin: PIN, last: nextId - 1, version: 9, relay: true, audio: true, stream: true, order: true });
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
