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
