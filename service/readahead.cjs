// Read-ahead for the TV helper (remote-service.js; the build puts it all in one file): fetches the
// film for the TV's player, so that a bad connection to the file host is replaced before the
// picture stops.
//
// The TV's player reads a film through one connection for hours, holding about 10 seconds of it.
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
// Memory: blocks of 1 MB, taken once and used again and again, so a long film leaves no garbage.
// How many depends on what the TV has free. Nothing is written to storage, and the answers say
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
  maxWindow: 48 * MB, // close to a minute of a 6 GB film
  memoryShare: 0.25, // of the memory the TV has free...
  reserve: 96 * MB, // ...after what Node.js itself lets pile up in used network buffers (measured: up to ~100 MB)
  firstPiece: 2 * MB, // small to begin with, so that several connections work on what is needed next
  minPiece: 4 * MB,
  maxPiece: 16 * MB,
  lanes: 3, // connections at once while filling up
  topLanes: 8, // ...on a host that gives each one too little
  moreEveryMs: 2000, // more are added at most this often
  plenty: 1.5, // enough of them to bring this many times what the film needs
  provenAfter: MB, // one connection until the player has taken this much: it may only be looking at the header
  requestsPerMinute: 200, // below the ~300 of TorBox; with the smallest pieces still ~130 Mbit/s
  noAnswerMs: 8000, // a connection without a first byte
  lookupMs: 15000, // ...when the link is being looked up as well
  silentMs: 6000, // ...or that stopped bringing any
  judgeMs: 4000, // how long a connection runs before its speed is judged
  measureMs: 1000,
  swapsPerPiece: 3,
  idleMs: 20000, // what was read is kept this long after the player hangs up (it may be reopening)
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
  return Math.max(LIMITS.minWindow, Math.min(LIMITS.maxWindow, Math.floor((free + ours - LIMITS.reserve) * LIMITS.memoryShare)));
}

function windowBytes() {
  return windowFor(freeMemory(), (taken + pool.length) * LIMITS.block);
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

// ---------- One stream ----------
// A feed is what the player reads from one place in the file on:
//   from ......... pos ............. (window)
//   kept behind    next to be sent   being read
// spans: the pieces, in order and without gaps: { from, to, at }, at being how far it has come.
var feeds = [];
var timer = null;
var openUrl = null; // open(url, headers, cb) of filetracks.cjs: follows links, returns { abort }

function newStats() {
  return { asked: 0, taken: 0, requests: 0, bytes: 0, swaps: 0, splits: 0, errors: 0, links: 0, dry: 0, dryMs: 0, slowest: 0, fastest: 0, last: '' };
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
  if (file.head && start < file.head.length) {
    var s = { from: start, to: file.head.length, at: start, call: null, retryAt: 0, tries: 0, swaps: 0 };
    this.spans.push(s);
    fill(this, s, file.head.slice(start));
  }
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
  if (!feeds.length) {
    pool = []; // the film is over: the TV gets its memory back
    clearInterval(timer);
    timer = null;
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
  span.askedAt = now;
  span.gotAt = 0;
  span.firstAt = 0;
  span.markAt = 0;
  span.rate = 0;
  span.startedFrom = span.at;
  var mine = function () { return span.token === token; };
  var call = openUrl(file.final || file.url, headers, function (err, res, finalUrl) {
    if (!mine()) {
      if (res) call ? call.abort() : res.resume();
      return;
    }
    if (file.lookup === span) file.lookup = null;
    if (err) return failed(feed, span, 'no answer', 0, 0);
    var range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers['content-range'] || '');
    if (res.statusCode !== 206 || !range) return failed(feed, span, 'answered ' + res.statusCode, res.statusCode, parseInt(res.headers['retry-after'], 10) || 0);
    if (Number(range[1]) !== span.at || Number(range[3]) !== file.size) return failed(feed, span, 'gave another file', 404, 0);
    file.final = finalUrl;
    res.on('data', function (d) {
      if (!mine()) return;
      var t = Date.now();
      if (!span.firstAt) {
        span.firstAt = span.markAt = t;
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
  } else if (status || span.tries >= 2) otherAddress(file);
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
  if (dead) otherAddress(file);
}

// Bytes a second the film needs.
function need(file) {
  return file.size / (file.seconds > 0 ? file.seconds : LIMITS.defaultSeconds);
}

// Is each connection bringing its piece in time?
function judge(feed, now) {
  var file = feed.file;
  var count = running(feed);
  var typical = usual(feed, now);
  feed.spans.slice().forEach(function (s) {
    if (!s.call) return;
    if (!s.firstAt) {
      if (now - s.askedAt > (file.lookup === s ? LIMITS.lookupMs : LIMITS.noAnswerMs)) swap(feed, s, 'no answer', true);
      return;
    }
    if (now - s.gotAt > LIMITS.silentMs) return swap(feed, s, 'went silent', true);
    if (now - s.markAt >= LIMITS.measureMs) {
      var speed = ((s.at - s.markBytes) / (now - s.markAt)) * 1000;
      s.rate = s.rate ? s.rate * 0.5 + speed * 0.5 : speed;
      s.markAt = now;
      s.markBytes = s.at;
    }
    if (now - s.firstAt < LIMITS.judgeMs || !s.rate) return;
    // Late: the piece would not be whole in half the time the player takes to reach its end.
    var left = s.to - s.at;
    if (left / s.rate <= (s.to - feed.pos) / need(file) / 2) return;
    // Not even its share, and this host has done better: draw again.
    if (s.rate < need(file) / count && s.rate < (typical ? typical / 2 : Infinity) && s.swaps < LIMITS.swapsPerPiece) return swap(feed, s, 'too slow');
    // As fast as they get here, but one is not enough: another connection takes the second half.
    if (count <= lanes(file, now) && lanes(file, now) > 1 && left >= LIMITS.minPiece && mayAsk(file, now)) {
      var half = s.at + Math.floor(left / 2);
      var other = { from: half, to: s.to, at: half, call: null, retryAt: 0, tries: 0, swaps: 0 };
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
  if (most >= LIMITS.topLanes || now < (file.capUntil || 0) || feed.sent < LIMITS.provenAfter) return;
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
  var most = feed.sent >= LIMITS.provenAfter ? lanes(file, now) : 1;
  var count = running(feed);
  for (var i = 0; i < feed.spans.length; i++) {
    var s = feed.spans[i];
    if (s.call || s.at >= s.to || now < s.retryAt) continue;
    if (count >= Math.max(most, 1) && s.to > feed.pos + LIMITS.minPiece) continue; // the one being waited for goes anyway
    if (!mayAsk(file, now)) return;
    ask(feed, s);
    if (s.call) count++;
  }
  var active = feeds.filter(function (f) { return f.res; }).length || 1;
  var room = Math.max(LIMITS.minPiece, Math.floor(windowBytes() / active));
  // Small enough for every connection to have one in the window.
  var piece = Math.max(LIMITS.minPiece, Math.min(LIMITS.maxPiece, Math.floor(room / Math.max(3, most))));
  while (count < most && mayAsk(file, now)) {
    var last = feed.spans.length ? Math.max(feed.spans[feed.spans.length - 1].to, feed.pos) : feed.pos;
    if (last >= file.size) return;
    var to = Math.min(last + Math.min(piece, Math.max(LIMITS.firstPiece, Math.floor((last - feed.start) / 2))), file.size);
    if (file.size - to < LIMITS.block) to = file.size; // no crumbs at the end
    if (last > feed.pos && to - feed.pos > room) return;
    var next = { from: last, to: to, at: last, call: null, retryAt: 0, tries: 0, swaps: 0 };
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
    var n = Math.min(ready(feed), feed.end + 1 - feed.pos, PIECE_OUT);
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

function tick() {
  var now = Date.now();
  feeds.slice().forEach(function (feed) {
    if (!feed.res) {
      if (now - feed.idleSince > LIMITS.stopMs) feed.spans.forEach(stopCall);
      if (now - feed.idleSince > LIMITS.idleMs) drop(feed);
      return;
    }
    // The player has settled here: what an earlier place held is given back.
    if (feed.sent >= LIMITS.provenAfter) feeds.filter(function (f) { return !f.res; }).forEach(drop);
    judge(feed, now);
    more(feed, now);
    plan(feed);
    if (feed.waitingSince && now - feed.waitingSince > LIMITS.giveUpMs) {
      var res = feed.res;
      feed.file.stats.last = 'gave up: ' + feed.file.stats.last;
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

// Moves a feed nobody reads to `start`, a place it covers.
function rewind(feed, start) {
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
}

// Answers the player's request for `file` ({ url, final, size, type, head, agent }).
// change: { patches, end, apply } to alter the first bytes on the way (filetracks.cjs), or null.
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
    feed.res = null;
    feed.flushed = feed.pos;
    feed.waitingSince = 0;
    feed.idleSince = Date.now();
  };
  res.on('finish', leave);
  res.on('close', leave);
  res.on('error', leave);

  var begin = function () {
    if (gone) return;
    var idle = feeds.filter(function (f) { return !f.res; });
    feed = idle.filter(function (f) { return f.file === file && covers(f, from); })[0] || null;
    // One stream that nobody reads is kept, in case the player comes back to it.
    idle.filter(function (f) { return f !== feed; }).forEach(function (f, i, list) {
      if (i < list.length - 1 || feed) drop(f);
      else f.spans.forEach(stopCall);
    });
    if (feed) rewind(feed, from);
    else {
      feed = new Feed(file, from);
      feeds.push(feed);
    }
    feed.res = res;
    feed.end = to;
    feed.sent = 0;
    feed.blocked = false;
    feed.ended = false;
    feed.waitingSince = 0;
    feed.patches = change ? change.patches : [];
    feed.patchesEnd = change ? change.end : 0;
    feed.patch = change ? change.apply : null;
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
  var feed = null;
  feeds.forEach(function (f) {
    if (f.file === file && f.res && (!feed || f.sent > feed.sent)) feed = f;
  });
  var s = file.stats || newStats();
  return {
    active: !!feed,
    ahead: feed ? ready(feed) : 0,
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
