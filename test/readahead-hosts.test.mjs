import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { filetracks, KB, SIZE, FILM, lan, opts, setup } from '../tools/fakehost.mjs';

test('a host that goes silent, or drops the connection, mid-piece', opts, async (t) => {
  const s = await setup(t, (c) => (c.n % 4 === 1 ? { silentAfter: 100 * KB } : c.n % 4 === 3 ? { cutAfter: 100 * KB } : { rate: 4000 * KB }));
  const r = await s.play(0, { rate: 1500 * KB });
  assert.ok(r.body.equals(FILM));
  assert.ok(r.longest < 400, 'longest wait ' + r.longest + ' ms');
});

test('a host that says "too many": no more than it was serving then, after the wait it asks for', opts, async (t) => {
  const s = await setup(t, (c) => (c.n === 2 ? { status: 429, headers: { 'Retry-After': '1' } } : { rate: 4000 * KB }));
  const r = await s.play(0, {});
  assert.ok(r.body.equals(FILM));
  const refused = s.log[2];
  const after = s.log.filter((c) => c.at > refused.at + 5);
  assert.ok(after[0].at - refused.at >= 950, 'waited ' + (after[0].at - refused.at));
  const at = (time) => s.log.filter((c) => c !== refused && c.at <= time && (c.closed || Infinity) - 60 > time).length;
  const served = Math.max(1, at(refused.at));
  for (const c of after) assert.ok(at(c.at) <= served, `${at(c.at)} at once, it took ${served}`);
});

test('a host that takes two connections: refused once, not again and again', opts, async (t) => {
  let s = null;
  const busy = (e) => (s ? s.log : []).filter((c) => c !== e && !c.closed && !c.no && c.sent <= c.to - c.from).length;
  s = await setup(t, (e) => (busy(e) >= 2 ? ((e.no = true), { status: 429, headers: { 'Retry-After': '1' } }) : { rate: 420 * KB }));
  s.status(SIZE / (900 * KB)); // more than two of them bring: pieces are late all along
  await s.play(0, { rate: 900 * KB, most: 4500 * KB });
  const refused = s.log.filter((c) => c.no).length;
  assert.equal(refused, 1, refused + ' refusals');
});

test('a link that takes long to look up again is given the time, also when film runs short', opts, async (t) => {
  let dead = false;
  const slow = 450; // more than the urgent share of the wait, less than the wait
  const host = http.createServer((req, res) => {
    if (req.url === '/link') return setTimeout(() => res.writeHead(302, { Location: '/film' + (dead ? 2 : 1) }).end(), dead ? slow : 0);
    if (req.url === '/film1' && dead) return req.socket.destroy();
    const [, a, b] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    const to = b ? Math.min(Number(b), SIZE - 1) : SIZE - 1;
    if (Number(a) > 1500 * KB) dead = true;
    if (req.url === '/film1' && dead) return req.socket.destroy();
    res.writeHead(206, { 'Content-Type': 'video/x-matroska', 'Content-Length': to - a + 1, 'Content-Range': `bytes ${a}-${to}/${SIZE}` });
    res.end(FILM.subarray(Number(a), to + 1));
  });
  await new Promise((r) => host.listen(0, r));
  const helper = http.createServer((req, res) => filetracks.stream(req, res, req.url));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(() => [host, helper].forEach((x) => (x.closeAllConnections(), x.close())));
  const file = await new Promise((resolve, reject) => filetracks.list(`http://${lan.address}:${host.address().port}/link`, 'TV', (e, r) => (e ? reject(e) : resolve(r))));
  const res = await fetch(`http://127.0.0.1:${helper.address().port}/api/stream/${file.id}/all/video.mkv`);
  const parts = [];
  for await (const d of res.body) parts.push(Buffer.from(d));
  assert.ok(Buffer.concat(parts).equals(FILM));
  assert.ok(filetracks.streamStatus(file.id).links <= 3, filetracks.streamStatus(file.id).links + ' look-ups');
});

test('a host that is gone for good: a broken stream, not a short film', opts, async (t) => {
  const s = await setup(t, (c) => (c.n < 2 ? {} : { refuse: true }));
  await assert.rejects(s.play(0, {}));
  assert.match(s.status().last, /gave up/);
});

test('a dead host is left through a fresh link', opts, async (t) => {
  let dead = false;
  let pieces = 0;
  const hosts = [0, 1].map((h) =>
    http.createServer((req, res) => {
      if (req.url === '/link') return res.writeHead(302, { Location: `http://${lan.address}:${hosts[dead ? 1 : 0].address().port}/film` }).end();
      if (h === 0 && ++pieces > 4) dead = true;
      if (h === 0 && dead) return; // takes the connection, never answers
      const [, a, b] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      const to = b ? Math.min(Number(b), SIZE - 1) : SIZE - 1;
      res.writeHead(206, { 'Content-Type': 'application/octet-stream', 'Content-Length': to - a + 1, 'Content-Range': `bytes ${a}-${to}/${SIZE}` });
      res.end(FILM.subarray(Number(a), to + 1));
    })
  );
  await Promise.all(hosts.map((h) => new Promise((r) => h.listen(0, r))));
  const helper = http.createServer((req, res) => filetracks.stream(req, res, req.url));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(() => [...hosts, helper].forEach((s) => (s.closeAllConnections(), s.close())));
  const file = await new Promise((resolve, reject) => filetracks.list(`http://${lan.address}:${hosts[0].address().port}/link`, 'TV', (e, r) => (e ? reject(e) : resolve(r))));
  const res = await fetch(`http://127.0.0.1:${helper.address().port}/api/stream/${file.id}/all/video.mkv`);
  assert.equal(res.headers.get('content-type'), 'video/x-matroska'); // "octet-stream" says nothing to a player
  const parts = [];
  for await (const d of res.body) parts.push(Buffer.from(d));
  assert.ok(Buffer.concat(parts).equals(FILM));
  assert.ok(filetracks.streamStatus(file.id).links >= 1);
});

test('a request the host never answers is asked again at the same address, soon', opts, async (t) => {
  const lost = []; // every third piece, the first time it is asked for
  const pieces = new Set();
  const s = await setup(t, (c) => {
    const again = pieces.has(c.from);
    pieces.add(c.from);
    if (again || pieces.size < 5 || pieces.size % 3) return { rate: 6000 * KB };
    lost.push(c);
    return { never: true };
  });
  const r = await s.play(0, { rate: 3000 * KB });
  assert.ok(r.body.equals(FILM));
  assert.ok(lost.length >= 2, lost.length + ' not answered');
  for (const c of lost) {
    const again = s.log.find((x) => x.n > c.n && x.from === c.from);
    assert.ok(again && again.at - c.at < 300, `asked again after ${again && again.at - c.at} ms`);
  }
  assert.equal(s.status().links, 0, 'the link was looked up again');
});

// /link leads to /film1 at first and to /film2 later on. once: what /link does the second time (ms until
// it answers, 0: never). /film1 leaves a stretch of the film unanswered `mute` times, then goes on.
async function lookedUp(t, { mute, answers }) {
  const seen = [];
  let links = 0;
  let left = mute;
  const host = http.createServer((req, res) => {
    const [, a, b] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    seen.push({ path: req.url, from: Number(a), at: Date.now() });
    if (req.url === '/link') {
      const first = ++links === 1;
      if (!first && !answers) return;
      return setTimeout(() => res.writeHead(302, { Location: first ? '/film1' : '/film2' }).end(), first ? 0 : answers);
    }
    if (req.url === '/film1' && Number(a) > 1500 * KB && left-- > 0) return;
    const to = b ? Math.min(Number(b), SIZE - 1) : SIZE - 1;
    res.writeHead(206, { 'Content-Type': 'video/x-matroska', 'Content-Length': to - a + 1, 'Content-Range': `bytes ${a}-${to}/${SIZE}` });
    res.end(FILM.subarray(Number(a), to + 1));
  });
  await new Promise((r) => host.listen(0, r));
  const helper = http.createServer((req, res) => filetracks.stream(req, res, req.url));
  await new Promise((r) => helper.listen(0, '127.0.0.1', r));
  t.after(() => [host, helper].forEach((x) => (x.closeAllConnections(), x.close())));
  const file = await new Promise((resolve, reject) => filetracks.list(`http://${lan.address}:${host.address().port}/link`, 'TV', (e, r) => (e ? reject(e) : resolve(r))));
  const res = await fetch(`http://127.0.0.1:${helper.address().port}/api/stream/${file.id}/all/video.mkv`);
  const parts = [];
  for await (const d of res.body) parts.push(Buffer.from(d));
  assert.ok(Buffer.concat(parts).equals(FILM));
  const asked = seen.filter((x) => x.path === '/link')[1];
  assert.ok(asked, 'the link was looked up again');
  return { asked, after: seen.filter((x) => x.at > asked.at + 5), done: Date.now() };
}

test('a look-up that never answers does not hold the film up: the address that worked goes on', opts, async (t) => {
  const r = await lookedUp(t, { mute: 6, answers: 0 });
  const next = r.after.find((x) => x.path === '/film1');
  assert.ok(next && next.at - r.asked.at < 300, `film asked for again ${next && next.at - r.asked.at} ms after the look-up began`);
});

test('a look-up that answers late is still used', opts, async (t) => {
  const r = await lookedUp(t, { mute: Infinity, answers: 450 });
  assert.ok(r.after.some((x) => x.path === '/film1'), 'the old address was tried meanwhile');
  const fresh = r.after.find((x) => x.path === '/film2' && x.at - r.asked.at > 455);
  assert.ok(fresh, 'the film came from the new address');
  assert.equal(r.after.filter((x) => x.path === '/link').length, 0, 'one look-up was enough');
});
