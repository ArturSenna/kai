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
