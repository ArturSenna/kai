// How heavy a source may be before the TV has trouble with it.
// The setting is in GB for a 2-hour film, because that is what source lists show; what counts is the
// data per second, so a 45-minute episode is allowed its share of it, and a 3-hour film more.
// 'auto': Samsung rates its entry 2023 TVs (CU7000) at 50 Mbit/s for 4K, peaks included. A film's peaks
// are about twice its average, hence 25 GB in 2 hours (~30 Mbit/s).
// No DOM and no storage (runs under `npm test`).
const GB = 1024 * 1024 * 1024;
const FILM_MIN = 120;
export const AUTO_GB = 25;
export const CHOICES = ['auto', 5, 8, 10, 15, 20, 35, 0]; // 0: no limit

export function limitGB(setting) {
  if (setting === undefined || setting === null || setting === '' || setting === 'auto') return AUTO_GB;
  return Number(setting) > 0 ? Number(setting) : 0;
}

// Average data rate in Mbit/s, 0 when the size isn't known.
export function mbps(bytes, minutes) {
  return bytes > 0 && minutes > 0 ? (bytes * 8) / (minutes * 60) / 1e6 : 0;
}

// Heavier than the limit? A source that doesn't say its size isn't.
export function tooHeavy(bytes, minutes, setting) {
  const gb = limitGB(setting);
  return gb > 0 && mbps(bytes, minutes) > mbps(gb * GB, FILM_MIN);
}
