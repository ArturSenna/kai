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
