// Small answers from the internet kept on the TV between sessions, with the day they were learnt:
// what a film's ratings are, whether it is in cinemas. Shared by all profiles; the oldest go first.
import * as store from './store.js';

const SAVE_AFTER_MS = 1000; // a screenful of posters is saved once, not forty times

export function today() {
  return Math.floor(Date.now() / 86400000);
}

export function Shelf(name, max) {
  let items = null;
  let timer = null;
  const all = () => items || (items = store.getShared(name, {}) || {});
  return {
    // The value if it was learnt at most `days` ago, else undefined.
    get: (id, days) => {
      const e = all()[id];
      return e && today() - e[0] <= days ? e[1] : undefined;
    },
    put: (id, value) => {
      const every = all();
      delete every[id]; // goes to the end: newest last
      every[id] = [today(), value];
      const ids = Object.keys(every);
      for (let i = 0; i < ids.length - max; i++) delete every[ids[i]];
      clearTimeout(timer);
      timer = setTimeout(() => store.setShared(name, every), SAVE_AFTER_MS);
    },
  };
}
