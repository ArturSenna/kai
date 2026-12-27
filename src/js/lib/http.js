// XHR com Promise: o Chromium 38 não tem fetch().
import { log } from './log.js';
import { t } from './i18n.js';

// The site an address leads to: what an error says on screen. The rest of it may hold the viewer's debrid
// or API key.
export function siteOf(url) {
  return (String(url).match(/^[a-z]+:\/\/(?:[^/?#]*@)?([^/?#]+)/i) || [])[1] || '';
}

export function request(method, url, body, opts) {
  const o = opts || {};
  const site = siteOf(url);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = o.timeout || 20000;
    if (o.binary) xhr.responseType = 'arraybuffer';
    if (body !== undefined && body !== null) xhr.setRequestHeader('Content-Type', 'application/json');
    if (o.headers) for (const k in o.headers) xhr.setRequestHeader(k, o.headers[k]);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (o.binary) return resolve(xhr.response); // responseText throws on a binary request
        if (o.raw) return resolve(xhr.responseText);
        try {
          resolve(xhr.responseText ? JSON.parse(xhr.responseText) : null);
        } catch (e) {
          reject(new Error(t('JSON inválido de {url}', { url: site })));
        }
      } else {
        const err = new Error(t('HTTP {code} em {url}', { code: xhr.status, url: site }));
        err.status = xhr.status;
        reject(err);
      }
    };
    xhr.onerror = () => {
      const err = new Error(t('Falha de rede em {url}', { url: site }));
      err.status = 0;
      reject(err);
    };
    xhr.ontimeout = () => {
      const err = new Error(t('Tempo esgotado em {url}', { url: site }));
      err.status = 0;
      err.timeout = true;
      reject(err);
    };
    xhr.send(body !== undefined && body !== null ? JSON.stringify(body) : null);
  }).catch((err) => {
    if (!o.quiet) log.warn(err.message);
    throw err;
  });
}

export function getJSON(url, opts) {
  return request('GET', url, null, opts);
}

export function postJSON(url, body, opts) {
  return request('POST', url, body, opts);
}

export function getText(url, opts) {
  return request('GET', url, null, Object.assign({ raw: true }, opts));
}

// Raw bytes (ArrayBuffer), for files whose text encoding the server doesn't declare.
export function getBuffer(url, opts) {
  return request('GET', url, null, Object.assign({ binary: true }, opts));
}

// Cache em memória com validade, para catálogos e metadados.
const cache = new Map();
export function cachedJSON(url, ttlMs, opts) {
  const hit = cache.get(url);
  const now = Date.now();
  if (hit && now - hit.t < (ttlMs || 600000)) return hit.p;
  const p = getJSON(url, opts).catch((e) => {
    cache.delete(url);
    throw e;
  });
  cache.set(url, { t: now, p: p });
  // Pouca RAM na TV: guarda só as últimas 60 respostas.
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return p;
}
