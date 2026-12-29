// The film without its subtitle tracks: what the player gets is, byte for byte, the file with every
// subtitle entry and all of its data turned into padding, from wherever the player starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { filetracks, KB, lan, opts, sleep } from '../tools/fakehost.mjs';

let seed = 7;
const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const size = (n, len) => {
  const b = Buffer.alloc(len);
  let v = n;
  for (let i = len - 1; i >= 0; i--) (b[i] = v & 255), (v = Math.floor(v / 256));
  b[0] |= 0x80 >> (len - 1);
  return b;
};
const el = (id, body, len = body.length < 100 ? 1 : 4) => Buffer.concat([Buffer.from(id, 'hex'), size(body.length, len), body]);
const num = (n) => Buffer.from([n]);
// Data that holds the bytes of a cluster's name here and there, and looks like headers.
const data = (n) => {
  const b = Buffer.alloc(n);
  for (let i = 0; i < n; i++) b[i] = rnd(256);
  for (let i = 0; i + 8 < n; i += 1 + rnd(3000)) Buffer.from('1f43b675', 'hex').copy(b, i);
  return b;
};
const track = (n, type, more = Buffer.alloc(0)) => el('ae', Buffer.concat([el('d7', num(n)), el('83', num(type)), more]), 2);

// Tracks: 1 video, 2 and 3 audio, 4 to 40 subtitles. Returns the file and what the player should get.
function film() {
  const parts = [];
  const gone = [];
  let at = 0;
  const add = (b, hide) => {
    if (hide) gone.push(at);
    parts.push(b);
    at += b.length;
  };
  const open = (id, len) => add(Buffer.concat([Buffer.from(id, 'hex'), size(len, 8)]));
  const list = [track(1, 1), track(2, 2, el('22b59c', Buffer.from('ita'))), track(3, 2, el('22b59c', Buffer.from('eng')))];
  for (let n = 4; n <= 40; n++) list.push(track(n, 17));
  const clusters = [];
  for (let c = 0; c < 40; c++) {
    const body = [[el('e7', num(c)), false]];
    for (let i = 0; i < 25; i++) {
      const v = data(1000 + rnd(9000));
      v[0] = 0x81;
      body.push([el('a3', v), false]);
      const a = data(300);
      a[0] = 0x80 | (2 + rnd(2));
      body.push([i % 5 ? el('a3', a) : el('a0', Buffer.concat([el('a1', a), el('9b', num(5))]), 2), false]);
      const s = data(20 + rnd(60));
      s[0] = 0x80 | (4 + rnd(37));
      if (rnd(2)) body.push([rnd(4) ? el('a0', Buffer.concat([el('a1', s), el('9b', num(9))]), 2) : el('a3', s), true]);
    }
    clusters.push(body);
  }
  const length = (x) => x.reduce((n, [b]) => n + b.length, 0);
  add(el('1a45dfa3', data(20)));
  const cues = el('1c53bb6b', data(5000));
  open('18538067', 4 + 8 + length(list.map((b) => [b])) + clusters.reduce((n, c) => n + 12 + length(c), 0) + cues.length);
  open('1654ae6b', length(list.map((b) => [b])));
  list.forEach((b, i) => add(b, i > 2));
  const starts = clusters.map((c) => {
    const start = at;
    open('1f43b675', length(c));
    c.forEach(([b, hide]) => add(b, hide));
    return start;
  });
  add(cues);
  const file = Buffer.concat(parts);
  const want = Buffer.from(file);
  gone.forEach((p) => (want[p] = 0xec));
  return { file, want, starts };
}

test('without the subtitle tracks, byte for byte, from anywhere', opts, async (t) => {
  const { file, want, starts } = film();
  const host = http.createServer((req, res) => {
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    const to = m[2] ? Math.min(Number(m[2]), file.length - 1) : file.length - 1;
    res.writeHead(206, { 'Content-Type': 'video/x-matroska', 'Content-Length': to - m[1] + 1, 'Content-Range': `bytes ${m[1]}-${to}/${file.length}` });
    res.end(file.subarray(Number(m[1]), to + 1));
  });
  const helper = http.createServer((req, res) => filetracks.stream(req, res, req.url));
  await new Promise((r) => host.listen(0, r));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(async () => [host, helper].forEach((s) => (s.closeAllConnections(), s.close())) || (await sleep(700)));
  const info = await new Promise((ok, no) => filetracks.list(`http://${lan.address}:${host.address().port}/film.mkv`, 'TV', (e, r) => (e ? no(e) : ok(r))));
  assert.equal(info.subs, 37);
  assert.equal(info.audio.length, 2);
  const get = (kind, from, most = Infinity) =>
    new Promise((resolve, reject) => {
      const req = http.get({ port: helper.address().port, path: `/api/stream/${info.id}/${kind}/video.mkv`, headers: { Range: `bytes=${from}-` }, agent: false }, (res) => {
        const parts = [];
        let got = 0;
        const end = () => resolve(Buffer.concat(parts));
        res.on('data', (d) => (parts.push(d), (got += d.length) >= most && (req.destroy(), end())));
        res.on('end', end);
      });
      req.on('error', reject);
    });

  assert.ok((await get('all', 0)).equals(file), 'the file as it is stays as it is');
  assert.ok((await get('all-bare', 0)).equals(want), 'the whole film');
  // With the second audio track first: only the audio entries differ from that.
  const second = await get('1-bare', 0);
  assert.ok(second.subarray(starts[0]).equals(want.subarray(starts[0])));
  assert.equal(second.length, want.length);

  // Places the player was given before, in the middle of an element too: clean from the first byte.
  for (let i = 0; i < 25; i++) {
    const from = rnd(file.length - 400 * KB);
    const part = await get('all-bare', from, 300 * KB);
    assert.ok(part.equals(want.subarray(from, from + part.length)), 'from ' + from);
  }
});

test('a player that starts in the middle: clean from the next cluster on', opts, async (t) => {
  const { file, want, starts } = film();
  const hidden = {};
  for (let n = 4; n <= 40; n++) hidden[n] = true;
  for (let i = 0; i < 40; i++) {
    const from = i % 3 ? rnd(file.length - 1000) : Math.max(0, starts[rnd(40)] - rnd(3));
    const held = Buffer.from(file);
    const view = { read: (at, n) => held.subarray(at, at + n), write: (at, b) => (held[at] = b), find: (what, a, b) => { const p = held.subarray(0, b).indexOf(what, a); return p; } };
    const scan = { at: from ? -1 : 0, seek: from };
    // It comes in bit by bit, and only what may be sent is taken.
    let sent = from;
    const out = [];
    for (let end = from; sent < file.length; ) {
      end = Math.min(file.length, end + 1 + rnd(20000));
      const upTo = filetracks.blank(scan, hidden, view, sent, end, file.length, []);
      assert.ok(upTo >= sent && upTo <= end, `${sent} <= ${upTo} <= ${end}`);
      out.push(Buffer.from(held.subarray(sent, upTo)));
      sent = upTo;
    }
    const got = Buffer.concat(out);
    const next = starts.find((s) => s >= from) ?? file.length;
    assert.ok(got.subarray(0, next - from).equals(file.subarray(from, next)), 'untouched before it');
    assert.ok(got.subarray(next - from).equals(want.subarray(next)), 'clean after it, from ' + from);
  }
});
