// "In Theaters": which films are in cinemas and nowhere else yet. Rules only; the data comes from
// api/theaters.js. A film counts from its cinema release until it can be streamed, rented or bought
// (from then on there are proper sources for it), and never longer than WINDOW_DAYS.
const DAY = 86400000;
export const WINDOW_DAYS = 60;
// How far back a film's date (or the day it entered the library) may lie for it to be looked up at
// all. Wider than the window: with TMDB a film may have opened later in some other country.
const LOOKUP_DAYS = 180;
const AHEAD_DAYS = 30;

function time(date) {
  return date ? Date.parse(date) : NaN;
}

// Worth finding out about? Nearly every poster on screen is ruled out here, without any request.
export function candidate(item, now) {
  if (!item || item.type !== 'movie' || !/^(tt|tmdb:)\d+/.test(item.id || '')) return false;
  const since = now - LOOKUP_DAYS * DAY;
  const at = time(item.released);
  if (at) return at > since && at < now + AHEAD_DAYS * DAY;
  const year = parseInt(item.releaseInfo || item.year, 10);
  if (year) return year >= new Date(since).getFullYear() && year <= new Date(now).getFullYear();
  return time(item.added) > since; // library items carry no date of their own
}

// By the film's cinema date alone (`out`: whether it is known to be streaming or on sale).
export function byDate(released, out, now) {
  const at = time(released);
  return !out && at <= now && now - at <= WINDOW_DAYS * DAY;
}

// By TMDB's release dates, country by country: `results` of /movie/{id}/release_dates.
// Types: 1 premiere, 2 cinemas (limited), 3 cinemas, 4 digital, 5 disc, 6 television.
// → { showing, out }
export function byCountry(results, now) {
  let showing = false;
  let out = false;
  (results || []).forEach((country) =>
    (country.release_dates || []).forEach((r) => {
      const at = time(r.release_date);
      if (!(at <= now)) return;
      if (r.type >= 4) out = true;
      else if (r.type >= 2 && now - at <= WINDOW_DAYS * DAY) showing = true;
    })
  );
  return { showing: showing && !out, out: out };
}

// The ids in MDBList's "latest digital releases" list, as the app's catalogs write them.
export function listIds(list) {
  const ids = [];
  (Array.isArray(list) ? list : []).forEach((x) => {
    if (!x) return;
    if (/^tt\d+$/.test(x.imdb_id || '')) ids.push(x.imdb_id);
    if (x.id > 0) ids.push('tmdb:' + x.id);
  });
  return ids;
}
