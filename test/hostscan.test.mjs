import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { answers, firstHost, neighbours } from '../src/js/lib/hostscan.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("the TV's neighbours: every other address of its network", () => {
  const hosts = neighbours('192.168.1.20');
  assert.equal(hosts.length, 253);
  assert.equal(hosts[0], '192.168.1.1');
  assert.equal(hosts[252], '192.168.1.254');
  assert.ok(!hosts.includes('192.168.1.20'));
});

// A browser: at most 6 calls to one place at a time, the others wait their turn with their clock running.
function helperBehindABrowser(server, waitMs) {
  const queue = [];
  const asked = new Set();
  let open = 0;
  const go = () => {
    while (open < 6 && queue.length) {
      const c = queue.shift();
      if (c.over) continue;
      open++;
      asked.add(c.host);
      sleep(c.host === server ? 2 : waitMs).then(() => {
        open--;
        c.end(c.host === server);
        go();
      });
    }
  };
  const probe = (host) =>
    new Promise((resolve) => {
      const c = { host, over: false, end: (yes) => { if (!c.over) { c.over = true; resolve(yes); } } };
      queue.push(c);
      setTimeout(() => c.end(false), waitMs);
      go();
    });
  return { probe, asked };
}

test('the server is found whatever its address, also through the helper', async () => {
  const hosts = neighbours('192.168.1.20');
  for (const server of ['192.168.1.1', '192.168.1.3', '192.168.1.200', '192.168.1.254']) {
    const b = helperBehindABrowser(server, 10);
    assert.equal(await firstHost(hosts, b.probe, 5), server);
  }
  const none = helperBehindABrowser('', 5);
  assert.equal(await firstHost(hosts, none.probe, 5), null);
  assert.equal(none.asked.size, 253); // nobody left out
  // The fault this replaces: more at a time than the browser sends, and most are never asked.
  const before = helperBehindABrowser('192.168.1.200', 10);
  await firstHost(hosts, before.probe, 24);
  assert.ok(before.asked.size < 253);
});

test('never more at once than asked for, stops at the first yes, counts, and survives errors', async () => {
  const hosts = Array.from({ length: 60 }, (_, i) => 'h' + i);
  let open = 0, most = 0, calls = 0;
  const progress = [];
  const probe = async (h) => {
    calls++;
    most = Math.max(most, ++open);
    await sleep(2);
    open--;
    if (h === 'h7') throw new Error('refused');
    return h === 'h20';
  };
  assert.equal(await firstHost(hosts, probe, 8, (done, total) => progress.push([done, total])), 'h20');
  assert.equal(most, 8);
  await sleep(10);
  assert.ok(calls < 40, 'went on after the answer: ' + calls);
  assert.deepEqual(progress[0], [1, 60]);
  assert.equal(await firstHost([], probe, 8), null);
  assert.equal(await firstHost(['h7'], probe, 8), null);
});

test('a door that answers, one that is shut, one that never opens', async (t) => {
  const server = http.createServer((req, res) => { if (req.url !== '/silent') res.end('{}'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const at = 'http://127.0.0.1:' + server.address().port;
  assert.equal(await answers(at + '/settings', 1000), true);
  assert.equal(await answers('http://127.0.0.1:1/', 1000), false);
  const t0 = Date.now();
  assert.equal(await answers(at + '/silent', 150), false);
  assert.ok(Date.now() - t0 < 600);
});
