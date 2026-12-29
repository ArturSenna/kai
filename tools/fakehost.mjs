// A file host that misbehaves on request, and a player, for the tests of service/readahead.cjs.
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const readahead = require('../service/readahead.cjs');
export const filetracks = require('../service/filetracks.cjs');

export const KB = 1024;
export const SIZE = 6 * 1024 * KB + 123;
// Small and quick: 64 KB blocks, a 1.5 MB window, pieces of up to 512 KB, waits of tenths of a second.
Object.assign(readahead.LIMITS, {
  block: 64 * KB, behind: 128 * KB, minWindow: 1536 * KB, maxWindow: 1536 * KB, firstPiece: 512 * KB, minPiece: 128 * KB, maxPiece: 512 * KB,
  provenAfter: 128 * KB, moreEveryMs: 100, requestsPerMinute: 1000, noAnswerMs: 400, quickMs: 120, lookupMs: 600, aloneMs: 120, silentMs: 300, judgeMs: 250, measureMs: 100,
  leastWindow: 1536 * KB, low: 1024 * KB, urgentSeconds: 0.5, urgentPiece: 64 * KB, rejoin: 2048 * KB, lookMs: 300, looking: 512 * KB,
  idleMs: 400, pollMs: 200, stopMs: 100, giveUpMs: 1500, tickMs: 20, defaultSeconds: 12,
});
filetracks.minStream = 1;

// Every byte depends on its place, so a piece from the wrong place shows.
export const FILM = Buffer.alloc(SIZE);
for (let i = 0; i < SIZE; i++) FILM[i] = (i * 31 + (i >> 8) * 7 + (i >> 16) * 13) & 255;
FILM.write('not a film header', 0);

export const lan = Object.values(os.networkInterfaces()).flat().find((a) => a && a.family === 'IPv4' && !a.internal);
export const opts = { skip: !lan && 'no network address' };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A player without a socket, so that what it was given is exactly what it asked for: takes `most` bytes from
// `from` on, then stands still. hangUp() is what closing the connection does.
export function reader(film, from) {
  const res = new EventEmitter();
  const parts = [];
  let budget = 0;
  let got = 0;
  res.writeHead = res.end = () => {};
  res.write = (d, enc, cb) => {
    parts.push(Buffer.from(d));
    got += d.length;
    setImmediate(cb);
    return got < budget;
  };
  readahead.serve(film, { method: 'GET', headers: { range: `bytes=${from}-` }, socket: { setTimeout() {} } }, res, null);
  return {
    body: () => Buffer.concat(parts),
    hangUp: () => res.emit('close'),
    take: async (most) => {
      budget = most;
      while (got < most) {
        const had = got;
        res.emit('drain');
        if (got === had) await sleep(5);
      }
    },
  };
}

// A file host. behave({ n, from, to, path }) says what connection number n does:
// { status, headers, rate (bytes/s, 0: as fast as it goes), silentAfter, cutAfter, never, refuse }.
export async function setup(t, behave) {
  const log = [];
  let open = 0;
  const host = http.createServer((req, res) => {
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const from = m ? Number(m[1]) : 0;
    const to = m && m[2] ? Math.min(Number(m[2]), SIZE - 1) : SIZE - 1;
    const entry = { n: log.length, path: req.url, from, to, at: Date.now(), sent: 0 };
    log.push(entry);
    open++;
    res.on('close', () => { open--; entry.closed = Date.now(); });
    const b = behave(entry) || {};
    if (b.never) return;
    if (b.refuse) return req.socket.destroy();
    if (b.status) return res.writeHead(b.status, b.headers || {}).end();
    res.writeHead(206, { 'Content-Type': 'video/x-matroska', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${SIZE}` });
    if (!b.rate && !b.silentAfter && !b.cutAfter) return res.end(FILM.subarray(from, to + 1));
    const step = b.rate ? Math.max(1, Math.round(b.rate / 50)) : 32 * KB;
    const timer = setInterval(() => {
      if (res.destroyed) return clearInterval(timer);
      if (b.silentAfter && entry.sent >= b.silentAfter) return;
      if (b.cutAfter && entry.sent >= b.cutAfter) return clearInterval(timer), res.destroy();
      const piece = FILM.subarray(from + entry.sent, Math.min(from + entry.sent + step, to + 1));
      entry.sent += piece.length;
      res.write(piece);
      if (from + entry.sent > to) clearInterval(timer), res.end();
    }, 20);
  });
  await new Promise((r) => host.listen(0, r));
  const helper = http.createServer((req, res) => filetracks.stream(req, res, req.url));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(async () => {
    [host, helper].forEach((s) => (s.closeAllConnections(), s.close()));
    await sleep(700); // everything is given back
    assert.deepEqual(readahead.held(), { feeds: 0, taken: 0, pool: 0 });
  });
  const url = `http://${lan.address}:${host.address().port}/film?${Math.random()}`;
  const file = await new Promise((resolve, reject) => filetracks.list(url, 'TV', (err, r) => (err ? reject(err) : resolve(r))));
  assert.equal(file.stream, true);
  assert.equal(file.kind, '');
  log.length = 0; // the header was read
  // A player: takes `rate` bytes a second (0: all it can get) from `from`, stops after `most`.
  const play = (from, { rate = 0, most = Infinity, range, pauseAt, pauseMs, method } = {}) =>
    new Promise((resolve, reject) => {
      const headers = range === null ? {} : { Range: range || `bytes=${from}-` };
      const req = http.request({ port: helper.address().port, path: `/api/stream/${file.id}/all/video.mkv`, headers, agent: false, method: method || 'GET' }, (res) => {
        const parts = [];
        let got = 0;
        let longest = 0;
        let last = Date.now();
        const finish = () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts), longest });
        res.on('data', (d) => {
          if (got > 200 * KB) longest = Math.max(longest, Date.now() - last);
          parts.push(d);
          got += d.length;
          if (got >= most) return req.destroy(), finish();
          let wait = rate ? (d.length / rate) * 1000 : 0;
          if (pauseAt && got >= pauseAt) (wait = pauseMs), (pauseAt = 0);
          if (wait) res.pause(), setTimeout(() => ((last = Date.now()), res.resume()), wait);
          else last = Date.now();
        });
        res.on('end', finish);
        res.on('error', reject);
      });
      req.on('error', reject);
      req.end();
    });
  return { log, play, file, url, connections: () => open, status: (secs) => filetracks.streamStatus(file.id, secs) };
}
