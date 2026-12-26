/* Cyber City Tactics · src/js/core/recorded.js
 * The recorded music and sound effects, made on a PC with ComfyUI and packed by tools/audio/bake.py.
 *
 *   audio/sounds.ccs      every effect, two to four takes of each, in one file (in the offline cache)
 *   audio/music/*.mp3     the soundtrack, fetched a track at a time, as you get to it
 *
 * The synthesizer in core/audio.js and core/music.js is still here: it plays until a recording has arrived,
 * whenever one can't be had, and for good if Settings › Soundtrack is on Chiptune.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const recordedOn = () => prefs.tracks !== 'chip';

/* ================= effects ================= */
// how loud each recording sits in the mix (they are all baked to the same loudness)
const REC_VOL = {
  hit: 0.42,
  heavy: 0.55,
  crack: 0.3,
  ko: 0.6,
  whiff: 0.1,
  slash: 0.16,
  shot: 0.48,
  clank: 0.23,
  spell: 0.14,
  zap: 0.18,
  boom: 0.7,
  hurt: 0.18,
  grab: 0.12,
  jump: 0.09,
  roll: 0.1,
  zip: 0.11,
  heal: 0.1,
  step_road: 0.13,
  step_stone: 0.19,
  step_wet: 0.18,
  step_metal: 0.12,
  step_tile: 0.17,
  step_heavy: 0.35,
  bossin: 0.45,
  alarm: 0.14,
  lockdown: 0.14,
  shutter: 0.3,
  load: 0.14,
  hook: 0.16,
  horn: 0.18,
  breath: 0.17,
  siren: 0.13,
  far_train: 0.35,
  far_horn: 0.35,
  thunder: 0.5,
  heart: 0.5,
  drip: 0.15
};
const recVol = name => REC_VOL[name] || (name.startsWith('far_') ? 0.14 : 0.35);
const REC = { sfx: {}, loops: {}, loopAt: {}, last: {}, asked: false, ready: false, stop: null };
if (typeof AbortController !== 'undefined') REC.stop = new AbortController();

/** Stop downloading: the page is about to go (pwa.js). A new version can't take over while one is under way. */
function recordedStop() {
  if (REC.stop) REC.stop.abort();
}
/** The bytes of a file in audio/. The single file carries them inside the page, base64 by path (tools/build.mjs). */
async function audioBytes(path) {
  const file = path.split('?')[0];
  if (typeof SOUND_DATA !== 'undefined' && SOUND_DATA[file]) {
    const s = atob(SOUND_DATA[file]),
      u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }
  // (a copy with nothing inside has nothing beside it either; one with the effects may have audio/music/)
  if (typeof SOUND_DATA !== 'undefined' && !SOUND_DATA['sounds.ccs'])
    throw new Error('no recordings in this copy');
  const url = 'audio/' + path;
  // no network: only what this device has kept
  if (navigator.onLine === false && !(typeof caches !== 'undefined' && (await caches.match(url))))
    throw new Error('offline');
  if (REC.stop && REC.stop.signal.aborted) throw new Error('stopped');
  const r = await fetch(url, REC.stop ? { signal: REC.stop.signal } : {});
  if (!r.ok) throw new Error(path + ': ' + r.status);
  return r.arrayBuffer();
}
const audioDecode = (ac, bytes) =>
  new Promise((done, fail) => {
    // (Safari before 14.1 has only the callbacks)
    const p = ac.decodeAudioData(bytes, done, fail);
    if (p && p.catch) p.catch(fail);
  });

/** Open the pack: 'CCS1', the length of a JSON index, the index, then the takes one after another. */
function soundPack(bytes) {
  const v = new DataView(bytes);
  if (v.getUint32(0) !== 0x43435331) throw new Error('not a sound pack');
  const n = v.getUint32(4),
    at = 8 + n,
    index = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, n)));
  return { index, take: ([o, len]) => bytes.slice(at + o, at + o + len) };
}
/** Fetch and decode the effects, once, after the first tap or key has woken the sound up. */
async function recordedLoad() {
  if (REC.asked || !recordedOn() || !A.ac) return;
  REC.asked = true;
  const ac = A.ac;
  try {
    const { index, take } = soundPack(await audioBytes('sounds.ccs'));
    // the ones a fight needs come first in the file, and each is used as soon as it is ready
    for (const [name, takes] of Object.entries(index.sfx))
      for (const t of takes) {
        const b = await audioDecode(ac, take(t));
        (REC.sfx[name] = REC.sfx[name] || []).push(b);
      }
    for (const [name, [o, len, secs]] of Object.entries(index.loops)) {
      REC.loops[name] = await audioDecode(ac, take([o, len]));
      REC.loopAt[name] = secs;
    }
    REC.ready = true;
    cityDrop(); // the city's layers are built again, from the recordings
  } catch (e) {
    REC.ready = false; // the synthesizer carries on
  }
}
/** Play a recording where the sound is (A.at). False if there is none to play: the caller synthesizes it. */
A.play = function (name, v, rate, wait) {
  if (!this.ac || !prefs.sound || !recordedOn()) return false;
  const takes = REC.sfx[name];
  if (!takes) return false;
  // never the same take twice running
  let i = Math.floor(Math.random() * takes.length);
  if (takes.length > 1 && i === REC.last[name]) i = (i + 1) % takes.length;
  REC.last[name] = i;
  const [to, k] = this.spot(this.at);
  this.sample(
    to,
    takes[i],
    this.ac.currentTime + (wait || 0),
    (v === undefined ? 1 : v) * recVol(name) * k,
    rate || 1
  );
  return true;
};
A.sample = function (dest, buffer, t, v, rate) {
  const s = this.ac.createBufferSource(),
    g = this.ac.createGain();
  s.buffer = buffer;
  s.playbackRate.value = rate;
  g.gain.value = v;
  s.connect(g).connect(dest);
  s.start(t);
};

/* ================= music ================= */
// Which recording a song is, as things stand: a boss brings their own, and the jobs have theirs.
const BOSS_TRACK = {
  troll: 'boss_troll',
  blade: 'boss_blade',
  saint: 'boss_saint',
  vesper: 'boss_vesper',
  archmage: 'boss_archmage',
  blackice: 'boss_blackice',
  crane: 'boss_rook',
  rook: 'boss_rook',
  avatar: 'boss_dragon',
  dragon: 'boss_dragon'
};
const TR = {
  on: null,
  song: null,
  boss: null,
  buf: {},
  used: [],
  ask: {},
  bad: {},
  since: 0,
  calm: null,
  ahead: 0
};
function trackFor(song) {
  if (song !== 'boss') TR.boss = null;
  if (typeof G === 'undefined') return song;
  if (song === null) return G.mode === 'over' ? 'lose' : null;
  if (G.outro > 0 && G.debrief && G.mode === 'play') return 'win'; // a district cleared
  if (G.ending || G.mode === 'win') return 'ending';
  if (song === 'boss') {
    // kept once known: the theme doesn't stop when its boss drops
    const b = !TR.boss && G.ents.find(e => e.team === 1 && e.d && e.d.boss && e.state !== 'dead');
    if (b) TR.boss = BOSS_TRACK[b.kind] || null;
    return TR.boss || 'boss';
  }
  if (/^d\d$/.test(song) && (G.drive || G.park || (G.flight && !G.flight.roof))) return 'chase';
  if (song === 'den' && (heistRoom() || G.stealth)) return 'heist';
  return song;
}
/** Get a track ready to play. Only a few are kept decoded: a minute and a half of sound is 30 MB. */
async function trackLoad(name) {
  if (TR.ask[name] || TR.buf[name] || TR.bad[name] > Date.now()) return;
  // someone saving data gets the chiptunes, which cost nothing
  if (navigator.connection && navigator.connection.saveData && typeof SOUND_DATA === 'undefined') {
    TR.bad[name] = Date.now() + 60000;
    return;
  }
  TR.ask[name] = true;
  try {
    const bytes = await audioBytes('music/' + name + '.mp3?v=' + TRACKS[name][0]);
    TR.buf[name] = await audioDecode(A.ac, bytes);
    TR.used.push(name);
    const keep = lowFx() ? 1 : 3;
    // (the short ones don't count)
    let n = TR.used.filter(k => !TRACKS[k][2]).length;
    for (const old of TR.used.filter(k => !TRACKS[k][2])) {
      if (n <= keep) break;
      if (old === name || (TR.on && TR.on.name === old)) continue;
      delete TR.buf[old];
      TR.used.splice(TR.used.indexOf(old), 1);
      n--;
    }
  } catch (e) {
    TR.bad[name] = Date.now() + 60000; // the chiptune plays; try again in a minute
  }
  delete TR.ask[name];
}
/** Fetch a district boss's theme while you fight towards them, so it starts the moment they do. */
function trackAhead() {
  if (/^boss/.test(TR.on.name)) return trackLoad('win');
  const S = typeof G !== 'undefined' && /^d\d$/.test(M.cur || '') && G.mode === 'play' && !G.arena && curS(),
    last = S && S.waves && S.waves.find(w => w.boss),
    name = last && BOSS_TRACK[last.spawn[0]];
  if (name && TRACKS[name] && !TR.ask[name] && !TR.buf[name] && !lowFx()) trackLoad(name);
}
function trackFade(secs) {
  const o = TR.on;
  if (!o) return;
  TR.on = null;
  const t = A.ac.currentTime;
  o.g.gain.cancelScheduledValues(t);
  o.g.gain.setTargetAtTime(0, t, secs / 3);
  o.s.stop(t + secs * 2);
}
function trackStart(name) {
  const ac = A.ac,
    s = ac.createBufferSource(),
    lp = ac.createBiquadFilter(),
    g = ac.createGain(),
    t = ac.currentTime,
    was = TR.on;
  trackFade(was ? 0.9 : 0.1);
  s.buffer = TR.buf[name];
  const [, secs, once] = TRACKS[name];
  if (!once) {
    // the file runs on a little past the end of the loop, so the join never lands on an encoder's gap
    s.loop = true;
    s.loopStart = 0.06;
    s.loopEnd = 0.06 + secs;
  }
  lp.type = 'lowpass';
  lp.frequency.value = 20000;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(TRACK_VOL, t + (was ? 0.7 : 0.15));
  s.connect(lp).connect(g).connect(A.mus);
  s.start(t);
  TR.on = { name, s, g, lp, once, end: t + secs };
  TR.calm = false;
}
const TRACK_VOL = 0.4;
/** Every tick of the sequencer: true if the recordings have the music in hand, false if it should play itself. */
function trackTick() {
  if (!recordedOn() || typeof TRACKS === 'undefined' || !A.ac) {
    if (TR.on) trackFade(0.3);
    return false;
  }
  const ac = A.ac,
    now = ac.currentTime,
    name = trackFor(M.cur);
  // a fanfare is let finish, on into the Den
  if (TR.on && TR.on.name === 'win' && now < TR.on.end && !/^(boss|d\d)/.test(M.cur || '')) return true;
  if (!name || !TRACKS[name]) {
    trackFade(0.8);
    TR.song = null;
    return !name; // silence is in hand; a song with no recording is the sequencer's
  }
  if (TR.song !== name) {
    TR.song = name;
    TR.since = now;
  }
  if (TR.on && TR.on.name === name) {
    // between waves and under a scene the band moves next door
    const calm = musicCalmNow();
    if (calm !== TR.calm) {
      TR.calm = calm;
      TR.on.lp.frequency.setTargetAtTime(calm ? 850 : 20000, now, calm ? 0.5 : 0.12);
      TR.on.g.gain.cancelScheduledValues(now);
      TR.on.g.gain.setTargetAtTime(calm ? TRACK_VOL * 0.75 : TRACK_VOL, now, calm ? 0.5 : 0.12);
    }
    if (now > TR.ahead) {
      TR.ahead = now + 6;
      trackAhead();
    }
    return true;
  }
  if (TR.buf[name]) {
    trackStart(name);
    return true;
  }
  if (TR.bad[name] > Date.now()) {
    trackFade(0.5);
    return false;
  }
  trackLoad(name);
  // it is on its way: what was playing carries on under it. After a few seconds the chiptune steps in
  if (now - TR.since < 5) return true;
  trackFade(0.5);
  return false;
}
