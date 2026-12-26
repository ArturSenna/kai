// Looking for one address among the ~250 of a home network.
//
// Why not simply ask them all through the TV's helper (lib/relay.js): the browser opens at most 6
// connections to one place, and the helper is one place. Asked 24 at a time, only the first 6 of
// each 24 were ever sent; the others ran out of time waiting for their turn, so a PC was found or
// not depending on its address. Asked directly, each address is a place of its own.

// Asks `probe(host)` (→ promise of true/false) about every host, never more than `atOnce` at a time.
// Resolves to the first one that says true, or null once all have answered.
export function firstHost(hosts, probe, atOnce, onProgress) {
  return new Promise((resolve) => {
    let next = 0;
    let done = 0;
    let found = false;
    if (!hosts.length) return resolve(null);
    const one = () => {
      if (found || next >= hosts.length) return;
      const host = hosts[next++];
      const answered = (yes) => {
        if (found) return;
        done++;
        if (onProgress) onProgress(done, hosts.length);
        if (yes) {
          found = true;
          return resolve(host);
        }
        if (done === hosts.length) return resolve(null);
        one();
      };
      probe(host).then(answered, () => answered(false));
    };
    for (let i = 0; i < Math.max(1, atOnce); i++) one();
  });
}

// The other addresses of the network `ip` is on (x.x.x.1–254).
export function neighbours(ip) {
  const prefix = ip.split('.').slice(0, 3).join('.') + '.';
  const hosts = [];
  for (let i = 1; i < 255; i++) if (prefix + i !== ip) hosts.push(prefix + i);
  return hosts;
}

// Whether anything answers web requests at `url`. What it answers stays hidden from this page
// ("no-cors"), so a server that doesn't know the page still counts.
// Old TVs have no fetch() (Chromium 38): always false there.
export function answers(url, waitMs) {
  if (typeof fetch !== 'function') return Promise.resolve(false);
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(false);
      if (stop) stop.abort(); // frees the connection for the next address
    }, waitMs);
    const end = (yes) => {
      clearTimeout(timer);
      resolve(yes);
      if (yes && stop) stop.abort(); // the answer itself is of no use
    };
    fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: stop ? stop.signal : undefined }).then(
      () => end(true),
      () => end(false)
    );
  });
}
