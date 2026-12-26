/* Cyber City Tactics · src/js/core/utils.js
 * Small helpers (random, clamp, seeded RNG, HTML escaping), localStorage access, player preferences,
 * vibration, screen wake lock and full screen.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= utils ================= */
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = a => a[Math.floor(Math.random() * a.length)];
/* Challenge seeds. A Sprawl block is S<block>-<seed>, an Arena run A-<seed>, the seed in base 36.
   Share one and a friend plays the same street (same buildings, event and bounty) or the same arena
   waves and perk offers. */
const seedCode = (mode, n, level) =>
  (mode === 'sprawl' ? 'S' + level : mode === 'gauntlet' ? 'G' : 'A') +
  '-' +
  (n >>> 0).toString(36).toUpperCase();
function parseSeed(raw) {
  const s = String(raw || '')
    .toUpperCase()
    .replace(/^CCT-/, '')
    .replace(/\s+/g, '');
  let m = s.match(/^S([1-9]\d?)-([0-9A-Z]{1,7})$/);
  if (m) return { mode: 'sprawl', level: Math.min(20, +m[1]), seed: parseInt(m[2], 36), code: s };
  m = s.match(/^A-([0-9A-Z]{1,7})$/);
  if (m) return { mode: 'arena', seed: parseInt(m[1], 36), code: s };
  m = s.match(/^G-([0-9A-Z]{1,7})$/);
  if (m) return { mode: 'gauntlet', seed: parseInt(m[1], 36), code: s };
  return null;
}
const newSeed = () => Math.floor(Math.random() * 2e9);
// an item's id: seven base-36 characters from the platform's cryptographic random source
function newUid() {
  const b = new Uint32Array(2);
  crypto.getRandomValues(b);
  return (b[0].toString(36) + b[1].toString(36)).slice(0, 7).padEnd(7, '0');
}
function srng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// Saves can be edited by hand, imported from a file or a save code, or come in over the network, and their strings
// end up in HTML. Nothing the game writes itself contains < > " or a backtick, so any that turn up are dropped:
// no tag or attribute can be smuggled in through a name. (The Content-Security-Policy in index.html is the other
// half: even injected markup couldn't run a script.)
const UNSAFE_CHARS = /[<>"`]/g;
const safeStr = s => s.replace(UNSAFE_CHARS, '');
const cleanJson = (k, v) => (typeof v === 'string' ? safeStr(v) : v);
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k), cleanJson);
    } catch (e) {
      return null;
    }
  },
  // true when it was written; false when storage is full or blocked (private mode, quota), so callers can say so
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      if (typeof syncTouch === 'function' && String(k).startsWith('cs_')) syncTouch();
      return true;
    } catch (e) {
      store.failed = (store.failed || 0) + 1;
      return false;
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
      if (typeof syncTouch === 'function' && String(k).startsWith('cs_')) syncTouch();
    } catch (e) {}
  }
};
function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
// Saves can come from older versions or a hand-edited backup. Anything that doesn't have the expected shape
// is ignored rather than allowed to crash a menu.
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// a runner entry has to be an object, and the parts the game reads as objects have to be objects if present
const runnerOk = r =>
  isObj(r) &&
  ['attr', 'cy', 'eq', 'sk', 'tech'].every(k => r[k] === undefined || r[k] === null || isObj(r[k]));
const diffOk = d => d === undefined || (Number.isInteger(d) && d >= 0 && d < 3);
const SAVE_SHAPES = {
  cs_save3: s =>
    isObj(s) &&
    Array.isArray(s.runners) &&
    s.runners.length > 0 &&
    s.runners.every(runnerOk) &&
    Number.isInteger(s.stage) &&
    s.stage >= 0 &&
    s.stage < STAGES.length &&
    diffOk(s.diff),
  cs_world: s =>
    isObj(s) &&
    isObj(s.wd) &&
    Number.isInteger(s.wd.level) &&
    s.wd.level > 0 &&
    Array.isArray(s.runners) &&
    s.runners.length > 0 &&
    s.runners.every(runnerOk),
  cs_arena: s =>
    Array.isArray(s) &&
    s.every(e => isObj(e) && Number.isFinite(e.score) && Number.isFinite(e.wave) && diffOk(e.diff)),
  cs_week: isObj,
  cs_day: isObj
};
/** Read a save slot, or null if it's missing or malformed. */
store.load = k => {
  const v = store.get(k);
  // v3 campaign saves predate the Undercity Market (district 4): shift the Arcology and the Host up one
  if (k === 'cs_save3' && isObj(v) && v.v === 3 && Number.isInteger(v.stage) && v.stage >= 3) {
    v.stage++;
    v.v = 4;
  }
  return v !== null && (!SAVE_SHAPES[k] || SAVE_SHAPES[k](v)) ? v : null;
};
const prefs = Object.assign(
  {
    sound: true,
    vsfx: 'mid', // effects: 'low', 'mid' or 'high'
    vmus: 'mid', // and the music
    tracks: 'rec', // the soundtrack and effects: 'rec' recorded, 'chip' synthesized
    city: 'mid', // the city around you (rain, crowds, engines): or 'off'
    mono: false, // everything in the middle, for one ear or one speaker
    captions: false, // warnings written on the screen
    music: true,
    shake: true,
    haptics: true,
    tips: true,
    seen: {},
    size: 'm',
    lefty: false,
    gfx: 'auto',
    view: '3d', // '3d': street fights in 3D where the device can; '2d': the classic flat view
    cam: 'close', // 'close': the 3D camera moves in on the fight; 'wide': the whole width of the street, always
    fps: false,
    ghosts: true, // your best run of a driving job rides beside you
    rotDismissed: false,
    motion: 'auto', // 'auto' follows the system, 'reduced' or 'full' override it
    contrast: false, // high contrast: brighter text and outlines
    cb: false, // colour-blind safe: blue and orange for good and bad instead of green and pink
    heavyTap: false, // heavy blow by double-tapping punch instead of holding it
    story: true, // short scenes as districts open and bosses arrive
    hackKind: 'varied', // 'classic': every lock is the timing minigame
    crew: 2, // how many runners a co-op start brings, 2 to 4
    keys: {} // remapped keys: { '0': { action: code }, '1': {...} }
  },
  isObj(store.get('cs_prefs')) ? store.get('cs_prefs') : {}
);
// good and bad, in the palette Settings asks for (colour-blind safe: blue and orange)
const goodCol = () => (prefs.cb ? '#45d2ff' : '#7dffb0');
const badCol = () => (prefs.cb ? '#ffa630' : '#ff3d8b');
function applyPrefs() {
  if (typeof A !== 'undefined') A.mix();
  if (!isObj(prefs.keys)) prefs.keys = {};
  RM =
    prefs.motion === 'reduced'
      ? true
      : prefs.motion === 'full'
        ? false
        : typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof applyKeys === 'function') applyKeys();
  const c = document.body.classList;
  if (!c.toggle) return;
  c.toggle('rm', !!RM);
  c.toggle('hc', !!prefs.contrast);
  c.toggle('cb', !!prefs.cb);
  c.toggle('size-s', prefs.size === 's');
  c.toggle('size-l', prefs.size === 'l');
  c.toggle('lefty', !!prefs.lefty);
  setTimeout(fit, 30);
}
let userActed = false;
addEventListener(
  'pointerdown',
  () => {
    userActed = true;
  },
  { capture: true, passive: true }
);
addEventListener(
  'keydown',
  () => {
    userActed = true;
  },
  { capture: true }
);
function buzz(p) {
  if (!prefs.haptics) return;
  if (typeof PAD !== 'undefined' && PAD.active) rumble(p);
  if (!navigator.vibrate || !userActed) return;
  try {
    navigator.vibrate(p);
  } catch (e) {}
}
/** Controller rumble for the same moments that vibrate a phone. p is ms or a vibrate() pattern. */
function rumble(p) {
  const ms = Array.isArray(p) ? p.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) : +p || 0;
  if (!ms || !navigator.getGamepads) return;
  try {
    for (const gp of navigator.getGamepads()) {
      const act = gp && gp.vibrationActuator;
      if (act && act.playEffect)
        act
          .playEffect('dual-rumble', {
            duration: Math.min(400, ms),
            strongMagnitude: ms >= 50 ? 0.7 : 0.3,
            weakMagnitude: ms >= 50 ? 0.9 : 0.5
          })
          .catch(() => {});
    }
  } catch (e) {}
}
let wakeLock = null;
async function wake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    } else if (!on && wakeLock) {
      const w = wakeLock;
      wakeLock = null;
      await w.release();
    }
  } catch (e) {}
}
const canFull = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function goFull() {
  const el = document.documentElement,
    r = el && (el.requestFullscreen || el.webkitRequestFullscreen);
  if (!r) return;
  try {
    Promise.resolve(r.call(el))
      .then(() => {
        try {
          if (screen.orientation && screen.orientation.lock)
            screen.orientation.lock('landscape').catch(() => {});
        } catch (e) {}
        setTimeout(fit, 200);
      })
      .catch(() => {});
  } catch (e) {}
}
function savePrefs() {
  store.set('cs_prefs', prefs);
}
