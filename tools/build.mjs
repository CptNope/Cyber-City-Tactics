#!/usr/bin/env node
/* Cyber City Tactics build. No dependencies: plain Node 18+.
 *
 *   node tools/build.mjs                       update the generated files (run before every commit)
 *   node tools/build.mjs --check               exit 1 if any generated file is out of date (for CI)
 *   node tools/build.mjs --fragment <file>     also write a single-file fragment for the claude.ai preview
 *   node tools/build.mjs --full <file>         also write the single file with the painted fighters and the recorded
 *                                              effects inside; put audio/music/ beside it (itch.io: zip the two)
 *   node tools/build.mjs --full <file> --music the same with the whole soundtrack inside too (big: for a preview)
 *
 * What it generates:
 *   src/js/version.js            APP_VERSION, shown in Settings
 *   sw.js (BUILD:MANIFEST block)  the precache list and a VERSION hash of every precached file
 *   dist/cyber-city-tactics.html  the whole game in one HTML file (handy to share or play from disk)
 *
 * The source of truth for which scripts load, and in what order, is the BUILD:SCRIPTS block in index.html.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const fragIdx = args.indexOf('--fragment');
const FRAGMENT = fragIdx >= 0 ? args[fragIdx + 1] : null;
const fullIdx = args.indexOf('--full');
const FULL = fullIdx >= 0 ? args[fullIdx + 1] : null;
const MUSIC = args.includes('--music');

const read = p => readFileSync(join(ROOT, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const index = read('index.html');

// ---- what the page loads ----
const block = index.match(/<!-- BUILD:SCRIPTS -->([\s\S]*?)<!-- \/BUILD:SCRIPTS -->/);
if (!block) throw new Error('index.html is missing the BUILD:SCRIPTS block');
const scripts = [...block[1].matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/g)].map(
  m => m[1]
);
// every script tag in the block must be one we found, or the build would silently leave a file out
if ((block[1].match(/<script\b/g) || []).length !== scripts.length)
  throw new Error('BUILD:SCRIPTS has a script tag the build cannot read');
const styles = [...index.matchAll(/<link rel="stylesheet" href="((?!https?:)[^"]+)">/g)].map(m => m[1]);
const manifest = JSON.parse(read('manifest.webmanifest'));
const icons = new Set(['icons/apple-touch-icon.png', 'icons/favicon-32.png']);
for (const i of manifest.icons || []) icons.add(i.src);
for (const s of manifest.shortcuts || []) for (const i of s.icons || []) icons.add(i.src);
// fonts the stylesheets use (url('../fonts/...')), resolved against each stylesheet
const fonts = [];
for (const s of styles)
  for (const m of read(s).matchAll(/url\(\s*['"]?(\.\.\/fonts\/[^'")]+)['"]?\s*\)/g))
    fonts.push(join(dirname(s), m[1]).replace(/\\/g, '/'));
// the painted fighters (tools/models/bake.py), so they are there offline
const models = readdirSync(join(ROOT, 'models'))
  .filter(f => f.endsWith('.ccm'))
  .sort()
  .map(f => 'models/' + f);
for (const f of [...scripts, ...styles, ...icons, ...fonts])
  if (!existsSync(join(ROOT, f))) throw new Error('missing file: ' + f);

// ---- version: a hash of everything the service worker precaches (except version.js, which holds it) ----
const precache = [
  './',
  'index.html',
  'manifest.webmanifest',
  ...styles,
  ...fonts,
  ...scripts,
  ...icons,
  ...models,
  'audio/sounds.ccs' // the recorded effects (tools/audio/bake.py); music is kept as it is played (sw.js)
];
const h = createHash('sha256');
for (const f of precache) {
  if (f === './' || f === 'src/js/version.js') continue;
  h.update(f + '\0');
  h.update(readFileSync(join(ROOT, f)));
}
const hash = h.digest('hex').slice(0, 12);
const appVersion = `${pkg.version}+${hash.slice(0, 7)}`;

const outputs = {};
outputs['src/js/version.js'] = `/* Cyber City Tactics · src/js/version.js
 * Written by tools/build.mjs. Do not edit by hand. */
'use strict';
const APP_VERSION = '${appVersion}';
`;

const sw = read('sw.js');
const swBlock = `/* BUILD:MANIFEST */
const VERSION = '${hash}';
const PRECACHE = [
${precache.map(f => `  '${f}'`).join(',\n')}
];
/* /BUILD:MANIFEST */`;
if (!/\/\* BUILD:MANIFEST \*\/[\s\S]*?\/\* \/BUILD:MANIFEST \*\//.test(sw))
  throw new Error('sw.js is missing the BUILD:MANIFEST block');
outputs['sw.js'] = sw.replace(/\/\* BUILD:MANIFEST \*\/[\s\S]*?\/\* \/BUILD:MANIFEST \*\//, swBlock);

// ---- single-file bundle ----
// All scripts go inside one function, so nothing leaks into the page's global scope, and BUNDLED tells
// src/js/pwa.js not to register a service worker (there are no separate files to cache).
const js = scripts
  .map(f => {
    const src = f === 'src/js/version.js' ? outputs[f] : read(f);
    return `/* ===== ${f} ===== */\n` + src.replace(/^'use strict';\n/m, '');
  })
  .join('\n');
// the single file can't fetch font files, so they ride along as data URIs
const css = styles
  .map(f =>
    read(f).replace(/url\('(\.\.\/fonts\/[^']+)'\)/g, (_, rel) => {
      const p = join(dirname(f), rel);
      return `url('data:font/woff;base64,${readFileSync(join(ROOT, p)).toString('base64')}')`;
    })
  )
  .join('\n');
const head = index.slice(index.indexOf('<head>') + 6, index.indexOf('</head>'));
const bodyStart = index.indexOf('<body>') + 6;
const markup = index.slice(bodyStart, index.indexOf('<!-- Game scripts.')).trim();
const headStatic = head
  .replace(/<link rel="stylesheet" href="(?!https?:)[^"]+">\n?/g, '')
  .replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '')
  .trim();
// The copy kept in dist/ leaves the painted fighters and the recordings out (it draws the block ones and synthesizes
// its sound, as any copy without them does); --full puts them inside, as base64.
const single = (data, sound) => {
  const scriptBody = `\n(()=>{\n'use strict';\nconst BUNDLED = true;\nconst MODEL_DATA = ${data};\nconst SOUND_DATA = ${sound};\n${js}\n})();\n`;
  const script = `<script>${scriptBody}</script>`;
  // The page's Content-Security-Policy allows only the site's own script files. The single file has one inline
  // script instead, so its policy names that exact script by hash: anything injected still can't run.
  const scriptHash = "'sha256-" + createHash('sha256').update(scriptBody).digest('base64') + "'";
  const headSingle = headStatic.replace(
    /(<meta http-equiv="Content-Security-Policy" content="[^"]*script-src )'self'/,
    `$1${scriptHash}`
  );
  const page = `<!doctype html>
<html lang="en">
<head>
${headSingle}
<style>
${css}</style>
</head>
<body>
${markup}
${script}
</body>
</html>
  `;
  return { script, page };
};
const lean = single('{}', '{}');
outputs['dist/cyber-city-tactics.html'] = lean.page;

// ---- write or check ----
let stale = [];
for (const [p, content] of Object.entries(outputs)) {
  const full = join(ROOT, p);
  let cur = null;
  try {
    cur = readFileSync(full, 'utf8'); // one read, no exists-then-read gap
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  if (cur === content) continue;
  stale.push(p);
  if (!CHECK) {
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}
if (FRAGMENT) {
  // The claude.ai artifact viewer supplies <html>, <head>, <body> and the viewport, so the preview gets a fragment.
  // (and no CSP: the viewer runs the page inside its own sandbox with its own policy)
  const frag = `${headStatic.replace(/<meta (charset|name="viewport"|http-equiv="Content-Security-Policy")[^>]*>\n?/g, '')}\n<style>\n${css}</style>\n${markup}\n${lean.script}\n`;
  writeFileSync(FRAGMENT, frag);
  console.log('fragment ->', FRAGMENT, frag.length, 'bytes');
}
if (FULL) {
  const data = Object.fromEntries(
    models.map(f => [f.slice(7, -4), readFileSync(join(ROOT, f)).toString('base64')])
  );
  const sound = {};
  for (const f of [
    'sounds.ccs',
    ...(MUSIC ? readdirSync(join(ROOT, 'audio/music')).map(m => 'music/' + m) : [])
  ])
    sound[f] = readFileSync(join(ROOT, 'audio', f)).toString('base64');
  const { page } = single(JSON.stringify(data), JSON.stringify(sound));
  mkdirSync(dirname(FULL), { recursive: true });
  writeFileSync(FULL, page);
  console.log('full single file ->', FULL, (page.length / 1e6).toFixed(1), 'MB');
}
if (CHECK) {
  if (stale.length) {
    console.error('Out of date: ' + stale.join(', ') + '\nRun: npm run build');
    process.exit(1);
  }
  console.log('Build is up to date (' + appVersion + ').');
} else {
  console.log(
    `Cyber City Tactics ${appVersion}: ${scripts.length} scripts, ${precache.length} precached files.`
  );
  console.log(stale.length ? 'Updated: ' + stale.join(', ') : 'Nothing changed.');
}
