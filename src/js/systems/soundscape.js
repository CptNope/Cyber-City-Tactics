/* Cyber City Tactics · src/js/systems/soundscape.js
 * What a place sounds like, around the fight: how it echoes, its weather, the crowd, the sea, engines, footsteps
 * on whatever is underfoot, and the warnings, each with a caption for anyone playing without sound.
 *
 * soundFrame() runs once a drawn frame (main.js) and only listens: it reads the game and never changes it, so a
 * friend online hears their own version of the same street without anything being sent.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/** Echoes: length in seconds, how much of it you hear, how bright, how fast it falls, and the first slaps. */
const PLACES = {
  street: {
    len: 0.9,
    wet: 0.16,
    bright: 0.5,
    fall: 3.5,
    slaps: [
      [0.06, 0.25],
      [0.11, 0.14]
    ]
  },
  tunnel: {
    len: 2.4,
    wet: 0.5,
    bright: 0.35,
    fall: 2.4,
    slaps: [
      [0.03, 0.4],
      [0.075, 0.3],
      [0.13, 0.2]
    ]
  },
  room: {
    len: 0.4,
    wet: 0.3,
    bright: 0.6,
    fall: 3,
    slaps: [
      [0.012, 0.4],
      [0.021, 0.3]
    ]
  },
  hall: {
    len: 1.5,
    wet: 0.36,
    bright: 0.65,
    fall: 2.8,
    slaps: [
      [0.028, 0.35],
      [0.05, 0.25]
    ]
  },
  docks: {
    len: 1.8,
    wet: 0.2,
    bright: 0.45,
    fall: 3,
    slaps: [
      [0.14, 0.35],
      [0.31, 0.18]
    ]
  },
  host: {
    len: 1.7,
    wet: 0.4,
    bright: 0.95,
    fall: 2,
    slaps: [
      [0.09, 0.3],
      [0.18, 0.25],
      [0.27, 0.2]
    ]
  },
  open: { len: 0.3, wet: 0.05, bright: 0.4, fall: 4 }
};
function soundPlace() {
  const S = curS() || {};
  if (G.flight || G.park) return 'open';
  if (G.stealth || heistRoom()) return 'hall';
  if (G.dun) return 'room';
  if (S.matrix) return 'host';
  if (S.docks) return 'docks';
  if (S.tunnel) return 'tunnel';
  return 'street';
}
/** What's underfoot at x. */
function footing(x) {
  const S = curS() || {};
  if (S.matrix) return 'glass';
  if (S.docks) return x > DOCK_SHIP ? 'metal' : 'wet';
  if (G.flight) return 'metal';
  if (G.park) return S.rain ? 'wet' : 'stone';
  if (G.dun) return 'tile';
  if (S.rain || S.weather === 'sleet') return 'wet';
  return S.tunnel ? 'stone' : 'road';
}
const STEPS = {
  road(v, p) {
    A.noise(0.05, 0.05 * v, 900 * p, 'bandpass', 500, 0, 1);
  },
  stone(v, p) {
    A.noise(0.04, 0.07 * v, 1500 * p, 'bandpass', 800, 0, 1.4);
    A.tone(150 * p, 0.04, 'sine', 0.05 * v, -60);
  },
  wet(v, p) {
    A.noise(0.03, 0.05 * v, 900 * p, 'bandpass', 600, 0, 1);
    A.noise(0.1, 0.05 * v, 2600 * p, 'bandpass', 5200, 0.015, 0.8);
  },
  metal(v, p) {
    A.tone(410 * p, 0.12, 'triangle', 0.03 * v, -20);
    A.tone(673 * p, 0.08, 'triangle', 0.018 * v, -20);
    A.noise(0.03, 0.06 * v, 1800, 'bandpass', 900, 0, 1);
  },
  tile(v, p) {
    A.noise(0.03, 0.06 * v, 2100 * p, 'bandpass', 1300, 0, 1.6);
  },
  glass(v, p) {
    A.tone(1320 * p, 0.09, 'sine', 0.012 * v, 200);
  }
};
const SC = { f: 0, steps: new WeakMap(), next: {}, layers: null, storm: -1 };
/** Every fighter in sight, one footfall per swing of a leg. Something heavy shakes the floor instead. */
function footsteps() {
  let n = 0;
  for (const e of G.ents) {
    if (e.state === 'dead' || (e.d && (e.d.fly || e.d.passive)) || e.veh || e.ride || e.drone || e.air)
      continue;
    const phase = Math.floor(((e.walk || 0) * 0.15) / Math.PI),
      was = SC.steps.get(e);
    SC.steps.set(e, phase);
    if (was === undefined || was === phase || (e.pk ? !e.pk.g : e.z > 2) || n > 3) continue;
    if (e.state !== 'walk' && !e.sprint) continue;
    if (e.x < G.camX - 20 || e.x > G.camX + W + 20) continue;
    n++;
    from(e);
    const big = ((e.d && e.d.scale) || 1) > 1.3 || e.kind === 'mech',
      p = vary(0.12);
    if (big && !REC.sfx.step_heavy) {
      A.tone(64 * p, 0.16, 'sine', 0.13, -30);
      if (e.kind === 'mech') A.tone(300 * p, 0.09, 'triangle', 0.02, 120);
    }
    const on = footing(e.x),
      v = e.team === 0 ? 1 : 0.5;
    if (!A.play(big ? 'step_heavy' : 'step_' + on, v * (big ? 1 : 0.5), p)) STEPS[on](v, p);
  }
  from(null);
}

/* ---------- the layers that never stop ---------- */
// each is made once and turned up or down; frames only move their volume and filter
/** Four seconds of rain: thousands of separate drops, a few of them close, over a soft wash. */
function rainBuffer(ac) {
  const n = Math.floor(ac.sampleRate * 4),
    b = ac.createBuffer(2, n, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const c = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      lp += (Math.random() * 2 - 1 - lp) * 0.12;
      c[i] = lp * 0.22;
    }
    for (let d = 0; d < 5200; d++) {
      const at = Math.floor(Math.random() * n),
        v = Math.pow(Math.random(), 5) * 0.9 + 0.03,
        len = 30 + Math.random() * 130,
        w = 0.16 + Math.random() * 0.8; // each drop has its own little note
      for (let i = 0; i < len; i++) c[(at + i) % n] += Math.sin(i * w) * v * (1 - i / len) ** 2;
    }
  }
  return b;
}
function cityBuild() {
  const ac = A.ac,
    L = (SC.layers = {}),
    wide = A.static(2, 3);
  const noise = (k, type, freq, q, rate, buf) => {
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = buf || wide;
    s.loop = true;
    s.playbackRate.value = rate || 1;
    f.type = type;
    f.frequency.value = freq;
    if (q) f.Q.value = q;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(A.amb);
    s.start(0, Math.random());
    L[k] = { g: g.gain, f: f.frequency, src: [s] };
  };
  const voice = (k, waves, cut) => {
    const f = ac.createBiquadFilter(),
      g = ac.createGain();
    f.type = 'lowpass';
    f.frequency.value = cut;
    g.gain.value = 0;
    f.connect(g).connect(A.amb);
    L[k] = { g: g.gain, f: f.frequency, o: [], src: [] };
    for (const [type, freq] of waves) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.connect(f);
      o.start();
      L[k].o.push([o.frequency, freq]);
      L[k].src.push(o);
    }
  };
  // a recording of the real thing, if there is one: rate follows the speed of an engine
  const rec = (k, name, vol) => {
    const buf = recordedOn() && REC.loops[name];
    if (!buf) return false;
    const s = ac.createBufferSource(),
      v = ac.createGain(),
      g = ac.createGain();
    s.buffer = buf;
    s.loop = true;
    s.loopStart = 0.06;
    s.loopEnd = 0.06 + REC.loopAt[name];
    v.gain.value = vol;
    g.gain.value = 0;
    s.connect(v).connect(g).connect(A.amb);
    s.start(0, Math.random() * REC.loopAt[name]);
    L[k] = { g: g.gain, rate: s.playbackRate, src: [s] };
    return true;
  };
  if (!rec('rain', 'amb_rain', 5.5)) noise('rain', 'lowpass', 5200, 0, 1, rainBuffer(ac)); // drops on the road
  noise('roof', 'bandpass', 520, 0.6, 0.71); // and the weight of it on awnings and roofs
  if (!rec('wind', 'amb_wind', 2.4)) noise('wind', 'bandpass', 380, 1.1, 0.53);
  if (!rec('crowd', 'amb_crowd', 9)) noise('crowd', 'bandpass', 560, 1.6, 0.61);
  if (!rec('sea', 'amb_sea', 2.6)) noise('sea', 'lowpass', 260, 0, 0.37);
  rec('city', 'amb_city', 1.6);
  rec('host', 'amb_host', 6);
  rec('bike', 'amb_bike', 4.2);
  rec('car', 'amb_car', 5);
  noise('road', 'bandpass', 900, 0.5, 0.83); // tyres
  voice(
    'hum',
    [
      ['sine', 55],
      ['sine', 110.4],
      ['triangle', 164.2]
    ],
    300
  ); // transformers, vents, a city's floor
  voice(
    'engine',
    [
      ['sawtooth', 48],
      ['square', 72.4]
    ],
    500
  );
  if (rec('rotor', 'amb_rotor', 9)) return;
  voice(
    'rotor',
    [
      ['sawtooth', 31],
      ['sawtooth', 93.6]
    ],
    420
  );
}
/** Let the layers go, to be built again on the next tick: the recordings have arrived, or been turned off. */
function cityDrop() {
  const L = SC.layers;
  if (!L) return;
  SC.layers = null;
  for (const k in L) {
    L[k].g.setTargetAtTime(0, A.ac.currentTime, 0.15);
    for (const s of L[k].src) s.stop(A.ac.currentTime + 1);
  }
}
function cityLevels() {
  const S = curS() || {},
    place = soundPlace(),
    live = G.mode === 'play' || G.mode === 'den',
    t = G.t,
    out = { rain: 0, roof: 0, wind: 0, crowd: 0, sea: 0, road: 0, hum: 0, engine: 0, rotor: 0 },
    f = {};
  const rain =
    place !== 'room' && place !== 'hall' && place !== 'host' && !S.tunnel && (S.rain || G.rain.length > 0);
  if (rain) {
    out.rain = S.weather === 'storm' ? 0.15 : 0.11;
    out.roof = 0.05;
  } else if (place === 'room' || place === 'hall') out.roof = 0.012; // the weather, through the walls
  if (S.weather === 'sleet' || S.weather === 'storm' || G.flight || G.park) {
    out.wind = G.flight || G.park ? 0.11 : 0.06;
    f.wind = 380 + 170 * Math.sin(t * 0.011) + 90 * Math.sin(t * 0.029);
  }
  if (S.docks) {
    out.sea = 0.13 + 0.07 * Math.sin(t * 0.013); // the swell against the quay
    out.wind = Math.max(out.wind, 0.035);
  }
  const club = G.dun && G.dun.b && G.dun.b.type === 'club',
    folk = club ? 1 : S.market || G.den ? 0.75 : place === 'street' && !G.drive && !G.park ? 0.28 : 0;
  if (folk) {
    // voices rise and fall
    out.crowd = 0.045 * folk * (0.75 + 0.25 * Math.sin(t * 0.05) * Math.sin(t * 0.017));
    f.crowd = 540 + 120 * Math.sin(t * 0.031);
  }
  out.hum = place === 'hall' || place === 'host' ? 0.05 : place === 'room' || S.tunnel ? 0.035 : 0.014;
  // your own engine: a bike or the car, pitched by its speed
  const me = PL[netGuest() ? NET.me : 0],
    bk = G.drive && me && ((me.bk && me.bk.pass && PL[0].bk) || me.bk);
  if (bk) {
    const v = clamp((bk.v || 0) / 6, 0, 1.4),
      car = !!driveJob().car;
    out.engine = 0.035 + 0.035 * v;
    out.road = 0.05 * v;
    f.engine = 260 + 900 * v;
    f.pitch = (car ? 0.8 : 1.25) * (0.7 + v * (1.1 + 0.03 * Math.sin(t * 0.7)));
  }
  // only heard as recordings: the traffic of a city beyond the street, the drone inside a computer, a real engine
  out.city = place === 'street' || place === 'open' ? 0.05 : 0;
  out.host = place === 'host' ? 0.06 : 0;
  out.bike = bk && !driveJob().car ? out.engine * 1.2 : 0;
  out.car = bk && driveJob().car ? out.engine * 1.2 : 0;
  if (G.flight && !G.flight.roof) out.rotor = 0.07 + 0.02 * Math.sin(t * 0.9);
  if (!live) for (const k in out) out[k] *= G.mode === 'title' ? 0.7 : 0.35;
  return [out, f];
}
function cityTick() {
  if (!A.ac || !A.amb) return;
  const on = prefs.sound && prefs.city !== 'off';
  if (!on) {
    if (SC.layers) for (const k in SC.layers) SC.layers[k].g.setTargetAtTime(0, A.ac.currentTime, 0.2);
    return;
  }
  if (!SC.layers) cityBuild();
  const [out, f] = cityLevels(),
    now = A.ac.currentTime;
  const L = SC.layers;
  if (L.bike && (out.bike || out.car)) out.engine *= 0.25; // the recording leads, the synthesizer growls under it
  for (const k in out) if (L[k]) L[k].g.setTargetAtTime(out[k], now, 0.35);
  for (const k of ['bike', 'car'])
    if (L[k] && f.pitch) L[k].rate.setTargetAtTime(0.75 + f.pitch * 0.35, now, 0.12);
  if (f.wind && L.wind.f) SC.layers.wind.f.setTargetAtTime(f.wind, now, 0.4);
  if (f.crowd && L.crowd.f) SC.layers.crowd.f.setTargetAtTime(f.crowd, now, 0.3);
  if (f.engine) {
    SC.layers.engine.f.setTargetAtTime(f.engine, now, 0.12);
    for (const [o, base] of SC.layers.engine.o) o.setTargetAtTime(base * f.pitch, now, 0.1);
  }
}

/* ---------- things that happen a long way off ---------- */
const FAR = {
  // a police siren a few blocks over
  siren: {
    every: [1500, 4200],
    at: p => p === 'street',
    go(v) {
      for (let i = 0; i < 8; i++)
        A.tone(i % 2 ? 622 : 784, 0.36, 'triangle', 0.009 * v * (i < 4 ? 1 : 0.6), 0, i * 0.37);
    }
  },
  dog: {
    every: [1400, 5200],
    at: p => p === 'street' && !G.drive,
    go(v) {
      for (let i = 0; i < 2 + ((Math.random() * 2) | 0); i++) {
        A.tone(430 * vary(), 0.09, 'sawtooth', 0.012 * v, -190, i * 0.27);
        A.noise(0.07, 0.02 * v, 1100, 'bandpass', 600, i * 0.27, 2);
      }
    }
  },
  drip: {
    every: [40, 260],
    at: p => p === 'tunnel',
    go(v) {
      const f = 1250 * vary(0.3);
      A.tone(f, 0.06, 'sine', 0.035 * v, f * 0.5);
    }
  },
  train: {
    every: [1300, 3600],
    at: p => p === 'tunnel',
    go(v) {
      A.noise(1.9, 0.3 * v, 60, false, 190);
      A.noise(1.9, 0.3 * v, 190, false, 45, 1.7);
    }
  },
  horn: {
    every: [1500, 4000],
    at: p => p === 'docks',
    go(v) {
      for (const f of [87, 110, 131]) A.tone(f, 2.1, 'triangle', 0.04 * v, -2);
    }
  },
  gull: {
    every: [500, 1900],
    at: p => p === 'docks',
    go(v) {
      for (let i = 0; i < 3; i++) A.tone(1650 * vary(0.08), 0.17, 'triangle', 0.012 * v, -620, i * 0.21);
    }
  },
  data: {
    every: [90, 420],
    at: p => p === 'host',
    go(v) {
      for (let i = 0; i < 5; i++)
        A.tone(pick([880, 1175, 1318, 1760, 2093]), 0.05, 'sine', 0.012 * v, 0, i * 0.06);
    }
  }
};
function farTick(place, steps) {
  if (!prefs.sound || prefs.city === 'off' || (G.mode !== 'play' && G.mode !== 'den')) return;
  for (const k in FAR) {
    const F = FAR[k];
    if (SC.next[k] === undefined) SC.next[k] = F.every[0] * Math.random();
    if (!F.at(place) || (SC.next[k] -= steps) > 0) continue;
    SC.next[k] = rand(F.every[0], F.every[1]);
    A.at = G.camX + W / 2 + (Math.random() - 0.5) * W * 1.1;
    const v = VOLS[prefs.city] || 1;
    if (!A.play(k === 'drip' ? k : 'far_' + k, v * (F.v || 0.3), vary())) F.go(v);
  }
  A.at = null;
}
/** The thunder, a beat after the flash the storm draws (render/atmos.js, render/r3world.js). */
function thunderTick() {
  const S = curS() || {};
  if (S.weather !== 'storm' || G.dun || G.mode !== 'play') return;
  const n = Math.floor((G.t - 40) / 470);
  if (n === SC.storm) return;
  const first = SC.storm < 0;
  SC.storm = n;
  if (first || G.t % 470 > 60) return;
  const near = Math.random();
  if (A.play('thunder', 0.6 + near * 0.4, vary(0.12))) return;
  A.noise(0.3, 0.1 * near, 2600, false, 500);
  A.noise(1.9, 0.26, 420, false, 50, 0.08);
  A.noise(1.9, 0.14, 160, false, 40, 0.9);
}
let beatT = 0;
/** Close to flatlining, you hear your own heart. */
function heartTick(steps) {
  const me = PL[netGuest() ? NET.me : 0];
  if (!me || G.mode !== 'play' || me.out || me.state === 'dead' || me.drone || !(me.hp < me.maxHp * 0.25)) {
    beatT = 0;
    return;
  }
  beatT -= steps;
  if (beatT > 0) return;
  beatT = me.hp < me.maxHp * 0.12 ? 38 : 54;
  if (A.play('heart')) return;
  A.tone(58, 0.14, 'sine', 0.2, -18);
  A.tone(52, 0.16, 'sine', 0.14, -18, 0.17);
}

/* ---------- warnings ---------- */
// what each one sounds like, and what it says with captions on
const CUES = {
  alarm: {
    s: 'Alarm',
    go() {
      for (let i = 0; i < 3; i++) {
        A.tone(740, 0.16, 'square', 0.035, 0, i * 0.34);
        A.tone(555, 0.16, 'square', 0.035, 0, i * 0.34 + 0.17);
      }
    }
  },
  lockdown: {
    s: 'Lockdown siren',
    go() {
      for (let i = 0; i < 3; i++) {
        A.tone(330, 0.55, 'sawtooth', 0.04, 330, i * 0.6);
        A.tone(333, 0.55, 'square', 0.02, 330, i * 0.6);
      }
    }
  },
  shutter: {
    s: 'Shutters slam',
    go() {
      A.noise(0.7, 0.2, 1800, 'bandpass', 700, 0, 1);
      A.noise(0.25, 0.4, 900, false, 80, 0.62);
      A.tone(70, 0.4, 'sine', 0.35, -40, 0.62);
    }
  },
  load: {
    s: 'Crane load coming down',
    go() {
      for (let i = 0; i < 4; i++) A.tone(1050, 0.13, 'square', 0.028, 0, i * 0.33);
      A.tone(520, 1.3, 'sawtooth', 0.012, -260);
    }
  },
  hook: {
    s: 'Crane hook overhead',
    go() {
      A.tone(300, 0.7, 'sawtooth', 0.02, 220);
      A.tone(1400, 0.12, 'square', 0.025, 0, 0.1);
      A.tone(1400, 0.12, 'square', 0.025, 0, 0.35);
    }
  },
  horn: {
    s: 'Forklift horn',
    go() {
      for (const w of [0, 0.22]) {
        A.tone(415, 0.17, 'square', 0.04, 0, w);
        A.tone(523, 0.17, 'square', 0.035, 0, w);
      }
    }
  },
  grabbed: {
    s: 'Grabbed: break free',
    go() {
      A.noise(0.12, 0.2, 700, false, 250);
      A.tone(170, 0.2, 'sawtooth', 0.05, 90);
    }
  },
  breath: {
    s: 'The dragon breathes in',
    go() {
      A.noise(0.9, 0.2, 260, 'bandpass', 2200, 0, 0.8);
      A.tone(62, 0.9, 'sawtooth', 0.06, 50);
    }
  },
  missile: {
    s: 'Missile lock',
    go() {
      for (let i = 0; i < 4; i++) A.tone(1760, 0.05, 'square', 0.03, 0, i * 0.1);
    }
  },
  flak: {
    s: 'Flak: move',
    go() {
      A.tone(980, 0.1, 'square', 0.035);
      A.tone(980, 0.1, 'square', 0.035, 0, 0.16);
    }
  },
  spotted: {
    s: 'Drone locking on: jump',
    go() {
      for (let i = 0; i < 5; i++) A.tone(1180 + i * 90, 0.06, 'square', 0.028, 0, i * 0.17);
    }
  },
  siren: {
    s: 'Police sirens',
    go() {
      for (let i = 0; i < 6; i++) A.tone(i % 2 ? 660 : 880, 0.24, 'square', 0.022, 0, i * 0.25);
    }
  },
  boss: {
    s: 'A boss arrives',
    rec: 'bossin',
    go() {
      for (const [f, w] of [
        [98, 0],
        [92.5, 0.3]
      ]) {
        A.tone(f, 0.55, 'sawtooth', 0.06, -2, w);
        A.tone(f * 1.5, 0.55, 'sawtooth', 0.03, -3, w);
        A.tone(f / 2, 0.5, 'sine', 0.28, -8, w);
      }
    }
  }
};
let CAPS = [];
/** Play a warning, and caption it. It comes from A.at, like any other sound. */
function cuePlay(name) {
  const C = Object.prototype.hasOwnProperty.call(CUES, name) && CUES[name];
  if (!C) return;
  // a boss has something to say as they arrive
  if (!A.play(C.rec || name, C.v)) C.go();
  if (name === 'boss') {
    const b = G.ents.find(e => e.team === 1 && e.d && e.d.boss && e.state !== 'dead');
    if (b && BOSS_TRACK[b.kind]) A.play(BOSS_TRACK[b.kind].replace('boss_', 'roar_'), 1.3, 1, 0.55);
  }
  if (!prefs.captions) return;
  const x = A.at == null ? 0 : A.at - G.camX - W / 2,
    side = x < -W * 0.22 ? -1 : x > W * 0.22 ? 1 : 0;
  CAPS = CAPS.filter(c => c.s !== C.s);
  CAPS.push({ s: C.s, side, life: 130 });
  if (CAPS.length > 3) CAPS.shift();
}
/** Captions, over the bottom of the street, with an arrow to the side the sound came from (render/hud.js). */
function drawCaptions() {
  if (!CAPS.length) return;
  // read at arm's length on a phone, so bigger there than on a desk
  const px = clamp((13 * W) / (window.innerWidth || W), 11, 17),
    gap = px * 1.55;
  CAPS.forEach((c, i) => {
    const s = (c.side < 0 ? '◀  ' : '') + '[' + c.s + ']' + (c.side > 0 ? '  ▶' : ''),
      y = H - 32 - (CAPS.length - 1 - i) * gap;
    ctx.globalAlpha = Math.min(1, c.life / 16);
    ctx.font = `600 ${px}px "Chakra Petch", sans-serif`;
    const w = ctx.measureText(s).width + 16;
    ctx.fillStyle = 'rgba(11,8,18,.86)';
    ctx.fillRect(W / 2 - w / 2, y - px, w, px * 1.4);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(s, W / 2, y + 1);
    ctx.globalAlpha = 1;
  });
}
/** Once a drawn frame, on every player's own device. steps: game steps since the last one. */
function soundFrame(steps) {
  if (!steps) return;
  for (const c of CAPS) c.life -= steps;
  CAPS = CAPS.filter(c => c.life > 0);
  if (!A.ac || !A.master || !A.wet) return;
  const place = soundPlace();
  // a phone that is already dropping detail to keep up skips the echo
  if (lowFx()) {
    A.wet.gain.value = 0;
    A.place = '';
  } else if (SC.f % 20 === 0) A.echo(place, PLACES[place]);
  if (SC.f++ % 6 === 0) cityTick();
  if (!prefs.sound) return;
  if (G.mode === 'play' || G.mode === 'den') footsteps();
  farTick(place, steps);
  thunderTick();
  heartTick(steps);
}
