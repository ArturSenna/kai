// What this TV made of the streams the app's helper gives it, remembered so that a kind the TV
// refuses isn't tried at the start of every film (each try costs up to 15 seconds).
//   'track': the film with the wanted audio track put first; 'all': the film as it is, read ahead.
// Twice refused in a row: left out for a week, then tried again. A new way of making the stream
// (VERSION) starts afresh. Pure functions over the stored record (runs under `npm test`).

export const KEY = 'tvTrials';
export const VERSION = 12; // the fork build whose helper last changed what the TV is given
export const REFUSALS = 2;
export const WEEK_MS = 7 * 24 * 3600 * 1000;

function entry(record, kind) {
  const e = record && record[kind];
  return e && e.v === VERSION ? e : { v: VERSION, no: 0, yes: 0, at: 0 };
}

export function worthTrying(record, kind, now) {
  const e = entry(record, kind);
  return e.no < REFUSALS || now - e.at > WEEK_MS;
}

// The record after one more try. played: the TV played it.
export function after(record, kind, played, now) {
  const e = entry(record, kind);
  const out = Object.assign({}, record);
  out[kind] = { v: VERSION, no: played ? 0 : e.no + 1, yes: e.yes + (played ? 1 : 0), at: now };
  return out;
}

export function describe(record, kind) {
  const e = entry(record, kind);
  return e.yes || e.no ? 'played ' + e.yes + ' times' + (e.no ? ', then refused ' + e.no : '') : 'not tried yet';
}
