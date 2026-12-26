// Build: esbuild junta os módulos, Babel reescreve para Chromium 38 (webOS 3.x).
import { build, context } from 'esbuild';
import { transformAsync } from '@babel/core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');
// Build id: the in-app updater compares it with dist/build.json on GitHub.
const BUILD = new Date().toISOString();
const APP_VERSION = JSON.parse(fs.readFileSync(path.join(root, 'appinfo.json'), 'utf8')).version;
// GitHub "owner/name" the app loads and updates itself from: package.json's repository, so a fork
// only changes that one line (or KAI_REPO for a one-off build).
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const REPO = process.env.KAI_REPO || String((pkg.repository && pkg.repository.url) || '').replace(/^.*github\.com[/:]/, '').replace(/\.git$/, '');
if (!/^[\w.-]+\/[\w.-]+$/.test(REPO)) throw new Error(`package.json "repository.url" is not a GitHub repository: "${REPO}"`);

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

async function downlevel(code) {
  const out = await transformAsync(code, {
    babelrc: false,
    configFile: false,
    sourceType: 'script',
    compact: false,
    presets: [['@babel/preset-env', { targets: { chrome: '38' }, modules: false, bugfixes: true }]],
  });
  return out.code;
}

const esbuildOptions = {
  entryPoints: [path.join(src, 'js', 'main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  charset: 'utf8',
  legalComments: 'none',
  // KAI_DEVLOG=http://IP-DO-PC:8099/log liga o log remoto já no build (útil no deploy).
  // KAI_TMDB / KAI_MDBLIST: chaves de API opcionais embutidas no build (evita digitar na TV).
  define: {
    __KAI_DEVLOG__: JSON.stringify(process.env.KAI_DEVLOG || ''),
    __KAI_TMDB__: JSON.stringify(process.env.KAI_TMDB || ''),
    __KAI_MDBLIST__: JSON.stringify(process.env.KAI_MDBLIST || ''),
    __KAI_VERSION__: JSON.stringify(APP_VERSION),
    __KAI_BUILD__: JSON.stringify(BUILD),
    __KAI_REPO__: JSON.stringify(REPO),
  },
  logLevel: 'warning',
};

async function emit(result) {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  copyDir(path.join(src, 'static'), dist);
  fs.copyFileSync(path.join(root, 'appinfo.json'), path.join(dist, 'appinfo.json'));
  // loader.js is plain ES5 outside the bundle: its repository is written in here.
  const loaderFile = path.join(dist, 'loader.js');
  const loader = fs.readFileSync(loaderFile, 'utf8');
  if (!loader.includes('__KAI_REPO__')) throw new Error('src/static/loader.js lost its __KAI_REPO__ placeholder');
  fs.writeFileSync(loaderFile, loader.split('__KAI_REPO__').join(REPO));
  const fonts = path.join(root, 'node_modules', '@fontsource', 'montserrat', 'files');
  fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });
  for (const w of [400, 600, 700, 800]) {
    for (const sub of ['latin', 'latin-ext']) {
      for (const ext of ['woff2', 'woff']) {
        const f = `montserrat-${sub}-${w}-normal.${ext}`;
        fs.copyFileSync(path.join(fonts, f), path.join(dist, 'fonts', f));
      }
    }
  }
  // Nata Sans: fonte de legenda do Kai (mpv.conf: sub-font='Nata Sans', sub-bold=yes).
  const nata = path.join(root, 'node_modules', '@fontsource', 'nata-sans', 'files');
  for (const w of [500, 700]) {
    for (const sub of ['latin', 'latin-ext']) {
      for (const ext of ['woff2', 'woff']) {
        const f = `nata-sans-${sub}-${w}-normal.${ext}`;
        fs.copyFileSync(path.join(nata, f), path.join(dist, 'fonts', f));
      }
    }
  }
  // Styled ASS subtitles (lib/asscanvas.js): JASSUB as published, loaded on demand and only by
  // engines that can run it, so it is copied as is instead of going through Babel.
  const jassub = path.join(root, 'node_modules', 'jassub', 'dist');
  fs.mkdirSync(path.join(dist, 'jassub'), { recursive: true });
  for (const f of ['jassub.umd.js', 'jassub-worker.js', 'jassub-worker.wasm', 'jassub-worker-modern.wasm', 'default.woff2', 'COPYRIGHT']) {
    fs.copyFileSync(path.join(jassub, f), path.join(dist, 'jassub', f));
  }
  const code = await downlevel(result.outputFiles[0].text);
  fs.writeFileSync(path.join(dist, 'app.js'), code);
  // Guarda simples: nada de sintaxe que o Chromium 38 não entende pode sobrar.
  for (const bad of ['=>', 'async function']) {
    if (code.includes(bad)) {
      const i = code.indexOf(bad);
      console.warn(`[aviso] "${bad}" ainda aparece no bundle perto de: ${code.slice(i - 60, i + 40).replace(/\n/g, ' ')}`);
    }
  }
  console.log(`[build] dist/app.js ${(code.length / 1024).toFixed(0)} KB (repository: ${REPO})`);
  // Phone remote: the TizenBrew service (Node 4 on the TV) with the phone page, the audio track
  // reader (service/filetracks.cjs) and the read-ahead (service/readahead.cjs) built in.
  const page = fs.readFileSync(path.join(src, 'remote', 'remote.html'), 'utf8');
  const service = fs.readFileSync(path.join(root, 'service', 'remote-service.js'), 'utf8');
  const filetracks = fs.readFileSync(path.join(root, 'service', 'filetracks.cjs'), 'utf8');
  const readahead = fs.readFileSync(path.join(root, 'service', 'readahead.cjs'), 'utf8');
  const inline = (name, code) => 'var ' + name + ' = (function () {\nvar module = { exports: {} };\n(function (module) {\n' + code + '\n})(module);\nreturn module.exports;\n})();\n';
  fs.writeFileSync(path.join(dist, 'remote-service.js'), 'var REMOTE_PAGE = ' + JSON.stringify(page) + ';\n' + inline('READAHEAD', readahead) + inline('FILETRACKS', filetracks) + service);
  console.log('[build] dist/remote-service.js (phone remote service)');
  fs.writeFileSync(path.join(dist, 'build.json'), JSON.stringify({ build: BUILD, version: APP_VERSION }) + '\n');
}

if (watch) {
  const ctx = await context({
    ...esbuildOptions,
    plugins: [{ name: 'emit', setup(b) { b.onEnd((r) => { if (!r.errors.length) emit(r).catch(console.error); }); } }],
  });
  await ctx.watch();
  console.log('[build] observando src/ ...');
} else {
  await emit(await build(esbuildOptions));
}
