// Ratings from several places, as the chips shown on the banner and on a title's page:
// { key, cls (colour, app.css), label, value }.

const ORDER = ['imdb', 'tmdb', 'rt', 'rtu', 'mc', 'mcu', 'lb', 'trakt', 'al'];

// The names the Ratings Aggregator add-on gives its sources.
const SOURCES = [
  { is: /^imdb$/i, key: 'imdb', label: 'IMDb' },
  { is: /^tmdb$/i, key: 'tmdb', label: 'TMDB' },
  { is: /^(rt|rotten\s*tomatoes|tomatometer)$/i, key: 'rt', label: 'RT' },
  { is: /^(metacritic|mc)\W*user/i, key: 'mcu', cls: 'mc', label: 'MC users' },
  { is: /^(metacritic|mc)\b/i, key: 'mc', label: 'MC' },
  { is: /^(letterboxd|lb)$/i, key: 'lb', label: 'LB' },
  { is: /^trakt$/i, key: 'trakt', label: 'Trakt' },
];
const PERCENT = ['rt', 'trakt'];

// The add-on answers with text meant for a source list, one rating a line:
//   "👶 14+", "🎥 TMDb     : 8.4/10", "🍅 RT       : 87/100", "✅ Parent-Safe"
export function parse(text) {
  const out = [];
  String(text || '')
    .split('\n')
    .forEach((line) => {
      const age = /^\W*(\d{1,2}\+)\s*$/.exec(line);
      if (age) return out.push({ key: 'age', cls: 'age', label: '', value: age[1] });
      const m = /([A-Za-z][\w .()&-]*?)\s*:\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+)|(%))/.exec(line);
      if (!m || !parseFloat(m[2])) return;
      const src = SOURCES.find((s) => s.is.test(m[1]));
      const key = src ? src.key : m[1].toLowerCase();
      const percent = m[4] || (m[3] === '100' && PERCENT.indexOf(key) >= 0);
      out.push({ key: key, cls: src ? src.cls || src.key : '', label: src ? src.label : m[1].slice(0, 14), value: m[2] + (percent ? '%' : '') });
    });
  return out;
}

// One list out of several: each rating once (the earlier list wins), always in the same order,
// the age rating last.
export function merge(lists) {
  const seen = {};
  const all = [];
  lists.forEach((list) =>
    (list || []).forEach((r) => {
      if (seen[r.key]) return;
      seen[r.key] = true;
      all.push(r);
    })
  );
  const rank = (r) => (r.key === 'age' ? 99 : ORDER.indexOf(r.key) < 0 ? 50 : ORDER.indexOf(r.key));
  return all.map((r, i) => ({ r: r, i: i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
}
