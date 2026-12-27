// Which episode comes after which, and which one "Watch" means. Same rules as Stremio's own apps
// (stremio-core: MetaItem::next_video, LibraryItem::advance_to_video), since the place reached in a
// series is shared with them through the account. No DOM, no storage (runs under `npm test`).

// Finished: past this share of its length (the credits). Stremio's own value.
export const CREDITS = 0.9;

// In watching order: by season and number, the specials (season 0) last.
export function sorted(videos) {
  const season = (v) => (v.season === 0 ? 9999 : v.season || 0);
  return (videos || [])
    .filter((v) => v && v.id)
    .slice()
    .sort((a, b) => season(a) - season(b) || (a.episode || 0) - (b.episode || 0));
}

// The episode after `id`, or null: none, not out yet, or a special after the last regular one.
// list: as sorted() gives it. now: ms.
export function nextAfter(list, id, now) {
  const i = list.findIndex((v) => v.id === id);
  const next = i >= 0 ? list[i + 1] : null;
  if (!next || (next.season === 0 && list[i].season !== 0)) return null;
  const out = Date.parse(next.released || '');
  return out > now ? null : next;
}

// The episode to watch now. state: the library's record of the series ({ video_id, timeOffset }) or
// null; seen(id): it was watched to the end on this TV.
export function toWatch(list, state, seen, now) {
  const at = state && state.video_id ? list.find((v) => v.id === state.video_id) : null;
  if (!at) return list.find((v) => v.season !== 0) || list[0] || null;
  if (state.timeOffset > 0 || !(state.flaggedWatched || seen(at.id))) return at;
  return nextAfter(list, at.id, now) || at;
}
