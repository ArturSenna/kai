// Finds out which films are in cinemas (rules: lib/theaters.js) and marks them.
// With a TMDB key: each film's release dates in every country. Without one: its cinema date from
// Cinemeta, minus the films on MDBList's public "latest digital releases" list. That site doesn't
// answer web pages, so the list comes through the TV's helper or the PC server; without the list
// nothing is marked, as straight-to-streaming films could not be told apart.
import { getJSON } from '../lib/http.js';
import * as relay from '../lib/relay.js';
import * as store from '../lib/store.js';
import * as rules from '../lib/theaters.js';
import { Shelf } from '../lib/shelf.js';
import { getJSONViaProxy } from './server.js';
import * as extras from './extras.js';

const DIGITAL = 'https://mdblist.com/lists/snoak/latest-movies-digital-release/json';
const CINEMETA = 'https://v3-cinemeta.strem.io/meta/movie/';
const AT_ONCE = 3; // lookups at a time: the rows and their pictures come first
const LIST_DAYS = 1; // a list this old is fetched again...
const LIST_KEEP_DAYS = 5; // ...and still used this long when that fails
const RETRY_MS = 10 * 60000;

const answers = Shelf('theaters', 400); // film id → 1 in cinemas, 0 not, 'out' for good
const dates = Shelf('cinemaDates', 400); // film id → its cinema date ('' unknown)
const lists = Shelf('digitalList', 1);

let outIds = null; // { id: true }
let outPromise = null;
let outFailedAt = 0;

function asSet(ids) {
  const set = {};
  ids.forEach((id) => (set[id] = true));
  return set;
}

// Films already streaming or on sale → { id: true }, or null when the list can't be had.
function digitalOut() {
  if (outIds) return Promise.resolve(outIds);
  const fresh = lists.get('ids', LIST_DAYS);
  if (fresh) return Promise.resolve((outIds = asSet(fresh)));
  const old = () => {
    const ids = lists.get('ids', LIST_KEEP_DAYS);
    return ids ? asSet(ids) : null;
  };
  if (Date.now() - outFailedAt < RETRY_MS) return Promise.resolve(old());
  if (!outPromise) {
    outPromise = relay
      .ready()
      .then((ok) => (ok ? getJSON(relay.HELPER + '/api/digital', { timeout: 15000, quiet: true }) : Promise.reject(new Error('no helper'))))
      .catch(() => getJSONViaProxy(DIGITAL, { timeout: 15000 }))
      .then((list) => {
        const ids = rules.listIds(list);
        if (!ids.length) throw new Error('empty list');
        lists.put('ids', ids);
        return (outIds = asSet(ids));
      })
      .catch(() => {
        outFailedAt = Date.now();
        return old();
      })
      .then((set) => {
        outPromise = null;
        return set;
      });
  }
  return outPromise;
}

function releasedOn(item) {
  if (item.released) return Promise.resolve(item.released);
  const known = dates.get(item.id, 7);
  if (known !== undefined) return Promise.resolve(known);
  if (item.id.indexOf('tt') !== 0) return Promise.resolve('');
  return getJSON(CINEMETA + item.id + '.json', { timeout: 15000, quiet: true }).then((r) => {
    const date = String((r && r.meta && r.meta.released) || '').slice(0, 10);
    dates.put(item.id, date);
    return date;
  });
}

function askTmdb(item) {
  return extras.releaseDates(item).then((results) => {
    if (!results) throw new Error('not on TMDB');
    return rules.byCountry(results, Date.now());
  });
}

function askDate(item) {
  return Promise.all([releasedOn(item), digitalOut()]).then((r) => {
    if (!r[1]) return null; // can't tell: asked again another time
    const out = !!r[1][item.id];
    return { showing: rules.byDate(r[0], out, Date.now()), out: out };
  });
}

function lookup(item) {
  const byTmdb = extras.hasTmdb() ? askTmdb(item).then((v) => digitalOut().then((set) => (set && set[item.id] ? { showing: false, out: true } : v))) : Promise.reject(new Error('no key'));
  return byTmdb
    .catch(() => askDate(item))
    .then((v) => {
      if (v) answers.put(item.id, v.out ? 'out' : v.showing ? 1 : 0);
      return !!(v && v.showing);
    });
}

const waiting = [];
const asking = {}; // film id → its lookup, so a film in two rows is asked about once
let active = 0;

function next() {
  while (active < AT_ONCE && waiting.length) {
    const job = waiting.shift();
    active++;
    lookup(job.item)
      .catch(() => false)
      .then((yes) => {
        active--;
        delete asking[job.item.id];
        job.done(yes);
        next();
      });
  }
}

function check(item) {
  const known = answers.get(item.id, 90) === 'out' ? 0 : answers.get(item.id, 0);
  if (known !== undefined) return Promise.resolve(known === 1);
  if (!asking[item.id]) {
    asking[item.id] = new Promise((resolve) => waiting.push({ item: item, done: resolve }));
    next();
  }
  return asking[item.id];
}

export function on() {
  return store.settings().theaterTag !== false;
}

// Calls `show` when `item` (a catalog item, or { id, type, added } from the library) is in cinemas.
export function mark(item, show) {
  if (!on() || !rules.candidate(item, Date.now())) return;
  check(item).then((yes) => yes && show());
}
