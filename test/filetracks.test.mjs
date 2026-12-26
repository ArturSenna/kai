import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import { createRequire } from 'node:module';

const filetracks = createRequire(import.meta.url)('../service/filetracks.cjs');

// ---- Small files, built by hand ----
const bytes = (...parts) => Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : typeof p === 'string' ? Buffer.from(p) : Buffer.from([].concat(p)))));
// An MKV element: id as hex, size written in 8 bytes (or 1 when it fits and `short`).
const el = (id, ...content) => {
  const body = bytes(...content);
  const size = Buffer.alloc(8);
  size.writeUInt32BE(0x01000000, 0);
  size.writeUInt32BE(body.length, 4);
  return bytes(Buffer.from(id, 'hex'), body.length < 100 ? [0x80 | body.length] : size, body);
};
const track = (n, type, ...more) => el('ae', el('d7', [n]), el('83', [type]), ...more);
const TRACKS = el(
  '1654ae6b',
  el('bf', [1, 2, 3, 4]),
  track(1, 1, el('86', 'V_MPEG4/ISO/AVC')),
  track(2, 2, el('86', 'A_TRUEHD'), el('536e', 'Original'), el('e1', el('9f', [8]))), // no language: English
  track(3, 2, el('86', 'A_EAC3'), el('22b59c', 'por'), el('22b59d', 'pt-BR'), el('88', [0]), el('b9', [0]), el('e1', el('9f', [6]))),
  track(4, 17, el('86', 'S_TEXT/UTF8'), el('22b59c', 'por')),
  track(5, 2, el('86', 'A_AAC'), el('22b59c', 'jpn'), el('88', [0]), el('e1', el('9f', [2])))
);
const EBML = el('1a45dfa3', el('4282', 'matroska'));
const CLUSTER = el('1f43b675', el('e7', [0]), Buffer.alloc(3000, 0x5a));
const mkv = (...parts) => {
  const body = bytes(...parts);
  return bytes(EBML, Buffer.from('18538067', 'hex'), Buffer.from('01ffffffffffffff', 'hex'), body); // size unknown, as in a live recording
};
const MKV = mkv(el('ec', Buffer.alloc(200)), TRACKS, CLUSTER);

const box = (type, ...content) => {
  const body = bytes(...content);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(type, 4, 'latin1');
  return bytes(head, body);
};
const packed = (code) => {
  const v = (code.charCodeAt(0) - 96) * 1024 + (code.charCodeAt(1) - 96) * 32 + (code.charCodeAt(2) - 96);
  return [v >> 8, v & 255];
};
const trak = (handler, code, enabled, name, codec, channels) =>
  box(
    'trak',
    box('tkhd', [0, 0, 0, enabled ? 3 : 2], Buffer.alloc(80)),
    box(
      'mdia',
      box('mdhd', Buffer.alloc(20), packed(code), [0, 0]),
      box('hdlr', Buffer.alloc(8), handler, Buffer.alloc(12), name + '\0'),
      box('minf', box('stbl', box('stsd', [0, 0, 0, 0, 0, 0, 0, 1], box(codec, Buffer.alloc(16), [0, channels], Buffer.alloc(10)))))
    )
  );
const MOOV = box('moov', box('mvhd', Buffer.alloc(100)), trak('vide', 'und', true, 'VideoHandler', 'avc1', 0), trak('soun', 'eng', true, 'SoundHandler', 'ac-3', 6), trak('soun', 'por', false, 'Dublado', 'mp4a', 2));
const MP4 = bytes(box('ftyp', 'isom'), box('mdat', Buffer.alloc(5000, 7)), MOOV);

const reader = (file) => (offset, length, cb) => cb(null, Buffer.from(file.subarray(offset, offset + length)));
const read = (file) => new Promise((resolve, reject) => filetracks.readTracks(reader(file), (err, r) => (err ? reject(err) : resolve(r))));
const facts = (r) => r.audio.map((a) => [a.lang, a.title, a.codec, a.channels, a.isDefault]);
const differing = (a, b) => [...a.keys()].filter((i) => a[i] !== b[i]);
const only = (file, r, keep) => filetracks.applyPatches(Buffer.from(file), 0, filetracks.patchesFor(r, keep));

test('MKV: the audio tracks, with their languages as the file gives them', async () => {
  const r = await read(MKV);
  assert.equal(r.kind, 'mkv');
  assert.deepEqual(facts(r), [
    ['eng', 'Original', 'A_TRUEHD', 8, true],
    ['pt-BR', '', 'A_EAC3', 6, false],
    ['jpn', '', 'A_AAC', 2, false],
  ]);
});

test('MKV: the wanted audio track comes first, as the main one; the film itself is untouched', async () => {
  const r = await read(MKV);
  const first = {
    0: [['eng', 'Original', 'A_TRUEHD', 8, true], ['pt-BR', '', 'A_EAC3', 6, false], ['jpn', '', 'A_AAC', 2, false]],
    1: [['pt-BR', '', 'A_EAC3', 6, true], ['eng', 'Original', 'A_TRUEHD', 8, true], ['jpn', '', 'A_AAC', 2, false]], // (the 2nd has no mark to change: "main" is the format's default)
    2: [['jpn', '', 'A_AAC', 2, true], ['eng', 'Original', 'A_TRUEHD', 8, true], ['pt-BR', '', 'A_EAC3', 6, false]],
  };
  for (const keep of [0, 1, 2]) {
    const out = only(MKV, r, keep);
    assert.equal(out.length, MKV.length);
    const again = await read(out);
    assert.deepEqual(facts(again), first[keep]);
    // Video, subtitles and everything outside the list stay where they were in the order; the track
    // numbers go with their entries (the film's data refers to them).
    const numbers = again.entries.filter((e) => e.bytes[0] === 0xae).map((e) => e.bytes[e.bytes.indexOf(0xd7) + 2]);
    assert.deepEqual(numbers, { 0: [1, 2, 3, 4, 5], 1: [1, 3, 2, 4, 5], 2: [1, 5, 2, 4, 3] }[keep]);
    const at = MKV.indexOf(TRACKS);
    assert.ok(differing(MKV, out).every((i) => i > at && i < at + TRACKS.length));
  }
  // The "disabled" mark goes when the track is wanted.
  assert.equal((await read(only(MKV, r, 1))).audio[0].first.length, 1);
});

test('MKV: a track list after the film is found through the index', async () => {
  const seek = (at) => el('114d9b74', el('4dbb', el('53ab', Buffer.from('1654ae6b', 'hex')), el('53ac', [at >> 8, at & 255])));
  const at = seek(0).length + CLUSTER.length;
  const r = await read(mkv(seek(at), CLUSTER, TRACKS));
  assert.equal(r.audio.length, 3);
  await assert.rejects(read(mkv(CLUSTER, TRACKS)), /no track list/);
});

test('MP4: tracks at the end of the file; the one kept is switched on', async () => {
  const r = await read(MP4);
  assert.deepEqual(facts(r), [
    ['eng', '', 'ac-3', 6, true],
    ['por', 'Dublado', 'mp4a', 2, false],
  ]);
  const out = only(MP4, r, 1);
  assert.equal(out.length, MP4.length);
  assert.deepEqual(facts(await read(out)), [['por', 'Dublado', 'mp4a', 2, true]]);
});

test('other files, and cut or damaged ones, are an error and never hang', async () => {
  await assert.rejects(read(Buffer.from('#EXTM3U\n#EXT-X-VERSION:3\n')), /not an MKV or MP4/);
  await assert.rejects(read(Buffer.alloc(0)), /not an MKV or MP4/);
  for (let n = 5; n < MKV.indexOf(CLUSTER); n += 7) await assert.rejects(read(MKV.subarray(0, n)));
  for (let n = 9; n < MP4.length - MOOV.length; n += 97) await assert.rejects(read(MP4.subarray(0, n)));
  await assert.rejects(read(bytes(EBML, Buffer.alloc(300))), /damaged/);
});

test('applyPatches: the same result however the file is cut into pieces', async () => {
  const r = await read(MKV);
  const whole = only(MKV, r, 2);
  for (const step of [1, 3, 64]) {
    const parts = [];
    for (let i = 0; i < MKV.length; i += step) parts.push(filetracks.applyPatches(Buffer.from(MKV.subarray(i, i + step)), i, filetracks.patchesFor(r, 2)));
    assert.ok(Buffer.concat(parts).equals(whole));
  }
});

test('allowed: the internet and the home network, never the TV itself', () => {
  const ok = (u) => filetracks.allowed(new URL(u));
  assert.equal(ok('https://host.example/film.mkv'), true);
  assert.equal(ok('http://192.168.1.5:11470/abc/0'), true);
  for (const u of ['http://127.0.0.1:8001/x', 'http://localhost/x', 'http://[::1]/x', 'http://0.0.0.0/x', 'ftp://host.example/x']) assert.equal(ok(u), false, u);
});

// Over HTTP, on this machine's own network address (loopback is refused on purpose).
const lan = Object.values(os.networkInterfaces()).flat().find((a) => a && a.family === 'IPv4' && !a.internal);
test('list and play: ranges, links that redirect, a host that drops the connection', { skip: !lan && 'no network address' }, async (t) => {
  const asked = [];
  const host = http.createServer((req, res) => {
    asked.push([req.url, req.headers.range]);
    if (req.url === '/link') return res.writeHead(302, { Location: '/film.mkv' }).end();
    if (req.url === '/cut' && !req.headers.range) {
      res.writeHead(200, { 'Content-Length': MKV.length });
      res.write(MKV.subarray(0, 900));
      return setTimeout(() => res.destroy(), 30);
    }
    if (req.url !== '/film.mkv' && req.url !== '/cut') return res.writeHead(404).end();
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const from = m ? Number(m[1]) : 0;
    const to = m && m[2] ? Math.min(Number(m[2]), MKV.length - 1) : MKV.length - 1;
    res.writeHead(m ? 206 : 200, Object.assign({ 'Content-Type': 'video/x-matroska', 'Content-Length': to - from + 1 }, m ? { 'Content-Range': `bytes ${from}-${to}/${MKV.length}` } : {}));
    res.end(MKV.subarray(from, to + 1));
  });
  await new Promise((r) => host.listen(0, r));
  const helper = http.createServer((req, res) => (req.url.startsWith('/api/stream/') ? filetracks.stream : filetracks.play)(req, res, req.url));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(() => [host, helper].forEach((s) => (s.closeAllConnections(), s.close())));
  const film = `http://${lan.address}:${host.address().port}`;
  const list = (u) => new Promise((resolve, reject) => filetracks.list(u, 'TV', (err, r) => (err ? reject(err) : resolve(r))));
  const get = (path, headers, method) => fetch(`http://127.0.0.1:${helper.address().port}${path}`, { headers, method, redirect: 'manual' });

  const file = await list(film + '/link');
  assert.deepEqual(file.audio.map((a) => a.lang), ['eng', 'pt-BR', 'jpn']);
  assert.equal(JSON.stringify(file).includes('/link'), false); // no address in the answer
  assert.equal((await list(film + '/link')).id, file.id);

  const want = only(MKV, await read(MKV), 1);
  const path = `/api/play/${file.id}/1/video.mkv`;
  const whole = await get(path);
  assert.equal(whole.status, 200);
  assert.ok(Buffer.from(await whole.arrayBuffer()).equals(want));
  const part = await get(path, { Range: 'bytes=100-' });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), `bytes 100-${MKV.length - 1}/${MKV.length}`);
  assert.ok(Buffer.from(await part.arrayBuffer()).equals(want.subarray(100)));
  // Read ahead, the player gets the very same bytes, one audio track or all of them.
  const minStream = filetracks.minStream;
  filetracks.minStream = 1;
  t.after(() => (filetracks.minStream = minStream));
  const ahead = (track, headers) => get(`/api/stream/${file.id}/${track}/video.mkv`, headers).then((r) => r.arrayBuffer()).then((b) => Buffer.from(b));
  assert.ok((await ahead(1)).equals(want));
  assert.ok((await ahead('all')).equals(MKV)); // the change was made on a copy
  assert.ok((await ahead(1, { Range: 'bytes=300-' })).equals(want.subarray(300)));
  assert.equal((await get(`/api/stream/${file.id}/9/video.mkv`)).status, 404);
  const head = await get(path, {}, 'HEAD');
  assert.equal(head.headers.get('content-length'), String(MKV.length));

  // A later part comes from here too (never a redirect: Chromium won't mix two hosts in one video),
  // and without following the link again.
  const links = () => asked.filter((a) => a[0] === '/link').length;
  const before = links();
  const later = await get(path, { Range: `bytes=${MKV.length - 500}-` });
  assert.equal(later.status, 206);
  assert.ok(Buffer.from(await later.arrayBuffer()).equals(MKV.subarray(-500)));
  assert.equal(links(), before);

  assert.equal((await get(`/api/play/${file.id}/9/video.mkv`)).status, 404);
  assert.equal((await get('/api/play/0123/0/video.mkv')).status, 404);
  await assert.rejects(list(film + '/none'), /answered 404/);
  await assert.rejects(list('http://127.0.0.1:1/x'), /not allowed/);

  // The host drops the connection: a broken stream for the player too, not a short film.
  const cut = await list(film + '/cut');
  await assert.rejects(get(`/api/play/${cut.id}/1/video.mkv`).then((r) => r.arrayBuffer()));
});
