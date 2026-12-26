/* Cyber City Tactics · src/js/core/audio.js
 * Web Audio setup and the sound effects (sfx.*). Each one plays its recording if there is one (A.play, in
 * core/recorded.js) and is synthesized here if not. Under a recorded blow the synthesizer still adds the low thump.
 *
 *   effects ─┬─ pan ─ master ─┬──────────── limiter ─ speakers
 *            │                └─ echo of the place ─┘
 *   the city ┘ (systems/soundscape.js)      music ─ muffle ─┘   (then a soft ceiling)
 *
 * Where a sound comes from: the game sets A.at to a spot on the street (from(e)) while it steps a fighter, a
 * shot or a car, and whatever that thing plays is panned to it. With A.at null a sound is in the middle.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= audio ================= */
const VOLS = { off: 0, low: 0.45, mid: 1, high: 1.5 }; // Settings: Quiet, Normal, Loud
const PANS = 9; // left to right, in steps: a panner each, shared by every sound there
const A = {
  ac: null,
  master: null,
  mus: null,
  at: null, // street x of whatever is being stepped, or null
  place: '',
  unlock() {
    if (!this.ac) {
      try {
        this.build(new (window.AudioContext || window.webkitAudioContext)());
      } catch (e) {}
    }
    // iOS reports 'interrupted' after a call or a trip to the background: anything but running gets a resume
    if (this.ac && this.ac.state !== 'running' && this.ac.state !== 'closed') this.ac.resume();
    recordedLoad();
  },
  /** The whole graph, on any context: the page's own, or an offline one (tools/capture.mjs). */
  build(ac) {
    const gain = (v, to) => {
      const g = ac.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    };
    this.ac = ac;
    this.place = '';
    this.noiseBuf = null;
    // a limiter on everything, so a room full of explosions gets dense instead of distorted
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 8;
    lim.ratio.value = 12;
    lim.attack.value = 0.003;
    lim.release.value = 0.16;
    // (browsers boost a compressor's output by themselves: this takes it back off)
    // and a soft ceiling after it, for the first few milliseconds the limiter is too slow to catch: a straight
    // line up to 0.7, then rounded over so nothing ever goes past 1
    const top = ac.createWaveShaper(),
      curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 4,
        m = Math.abs(x);
      curve[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.29 * Math.tanh((m - 0.7) / 0.29));
    }
    top.curve = curve;
    top.connect(ac.destination);
    this.end = gain(0.94 / 4, top); // (the curve covers four times full volume)
    this.end.channelCountMode = 'explicit';
    lim.connect(this.end);
    this.out = lim;
    this.master = gain(1, lim);
    this.amb = gain(1, lim);
    // the echo: every effect sends a little to it, and how much depends on where you are
    this.wet = gain(0, lim);
    this.verb = ac.createConvolver();
    this.verb.connect(this.wet);
    this.master.connect(this.verb);
    // music runs through a low-pass that closes down when a runner is close to flatlining
    this.lp = ac.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 20000;
    this.lp.connect(lim);
    this.mus = gain(0, this.lp);
    this.pans = [];
    this.mix();
  },
  /** Volumes from Settings. */
  mix() {
    if (!this.end) return;
    this.end.channelCount = prefs.mono ? 1 : 2; // Mono sound folds everything to the middle, the echo included
    this.master.gain.value = VOLS[prefs.vsfx] || 1;
    this.mus.gain.value = prefs.music ? 0.72 * (VOLS[prefs.vmus] || 1) : 0;
    this.amb.gain.value = prefs.sound ? 0.3 * (prefs.city in VOLS ? VOLS[prefs.city] : 1) : 0; // well under the fight
  },
  /** The echo of a kind of place (PLACES in systems/soundscape.js): a burst of noise dying away. */
  echo(id, P) {
    if (!this.ac || this.place === id) return;
    this.place = id;
    const ac = this.ac,
      n = Math.max(1, Math.floor(ac.sampleRate * P.len)),
      b = ac.createBuffer(2, n, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const c = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        // the tail loses its top end as it dies, the way real rooms do
        lp += (Math.random() * 2 - 1 - lp) * (P.bright * (1 - k * 0.75));
        c[i] = lp * Math.pow(1 - k, P.fall || 3);
      }
      // a slap or two off the nearest walls
      for (const [t, v] of P.slaps || []) {
        const j = Math.floor(ac.sampleRate * (t + ch * 0.007));
        for (let i = 0; i < 40 && j + i < n; i++) c[j + i] += v * (1 - i / 40) * (i % 2 ? -1 : 1);
      }
    }
    this.wet.gain.value = 0;
    this.verb.buffer = b;
    this.wet.gain.setTargetAtTime(P.wet, ac.currentTime + 0.05, 0.2);
  },
  /** Which side a sound at street x is on (-1 to 1), and how loud: it fades once it's off the screen. */
  where(x) {
    if (x == null || typeof G === 'undefined') return [0, 1];
    const off = x - (G.camX || 0) - W / 2,
      past = Math.max(0, Math.abs(off) - W / 2);
    return [clamp(off / (W / 2), -1, 1) * 0.8, 1 / (1 + past / 140)];
  },
  spot(x) {
    const [pan, k] = this.where(x);
    return [this.side(pan), k];
  },
  /** A panner from -1 (left) to 1 (right). Mono in Settings puts everything in the middle. */
  side(pan) {
    if (prefs.mono || !this.ac.createStereoPanner) return this.master;
    const i = Math.round(((pan + 1) / 2) * (PANS - 1));
    if (i === (PANS - 1) / 2) return this.master;
    if (!this.pans[i]) {
      const p = (this.pans[i] = this.ac.createStereoPanner());
      p.pan.value = (i / (PANS - 1)) * 2 - 1;
      p.connect(this.master);
    }
    return this.pans[i];
  },
  osc(dest, f, t, d, type, v, slide) {
    const a = this.ac;
    const o = a.createOscillator(),
      g = a.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(24, f + slide), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
  },
  /** Two seconds of white noise, made once: every noisy sound plays a piece of it. */
  white() {
    return this.noiseBuf || (this.noiseBuf = this.static(1, 2));
  },
  /** Noise with its own left and right, for the weather and the crowd: it sounds all around you. */
  static(chans, secs) {
    const n = Math.floor(this.ac.sampleRate * secs),
      b = this.ac.createBuffer(chans, n, this.ac.sampleRate);
    for (let ch = 0; ch < chans; ch++) {
      const c = b.getChannelData(ch);
      for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
    }
    return b;
  },
  /** Filtered noise. hp: true for a high-pass, or a filter type; to: where the filter slides to by the end. */
  nz(dest, t, d, v, cut, hp, to, q) {
    const a = this.ac,
      s = a.createBufferSource(),
      f = a.createBiquadFilter(),
      g = a.createGain();
    s.buffer = this.white();
    f.type = typeof hp === 'string' ? hp : hp ? 'highpass' : 'lowpass';
    f.frequency.setValueAtTime(cut || 2400, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + d);
    if (q) f.Q.value = q;
    g.gain.setValueAtTime(v, t);
    g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(f).connect(g).connect(dest);
    s.start(t, Math.random() * Math.max(0, 1.9 - d));
    s.stop(t + d + 0.02);
  },
  muffle(on) {
    if (!this.lp || this.muffled === on) return;
    this.muffled = on;
    this.lp.frequency.setTargetAtTime(on ? 700 : 20000, this.ac.currentTime, on ? 0.25 : 0.6);
  },
  /** A note. wait: seconds from now. */
  tone(f, d, type, v, slide, wait) {
    if (!this.ac || !prefs.sound) return;
    const [to, k] = this.spot(this.at);
    this.osc(to, f, this.ac.currentTime + (wait || 0), d, type, (v || 0.06) * k, slide);
  },
  /** A noise, filtered as in nz(). */
  noise(d, v, cut, hp, to, wait, q) {
    if (!this.ac || !prefs.sound) return;
    const [dst, k] = this.spot(this.at);
    this.nz(dst, this.ac.currentTime + (wait || 0), d, (v || 0.12) * k, cut, hp, to, q);
  }
};
/** How loud to play something that may be repeating fast (a machine gun, a flurry): each repeat sits further back. */
function again(k, gap) {
  const t = A.ac ? A.ac.currentTime : 0,
    was = again[k] || [-9, 1],
    v = t - was[0] < gap ? Math.max(0.28, was[1] * 0.7) : 1;
  again[k] = [t, v];
  return v;
}
/** What's being stepped now: its sounds come from where it stands. from(null) puts them back in the middle. */
function from(e) {
  A.at = e ? e.x : null;
}
// no two punches land alike: a few percent either way
const vary = n => 1 + (Math.random() * 2 - 1) * (n || 0.06);
const sfx = {
  // where the next sounds come from; only used to tell a friend online (modes/net.js)
  at(x) {
    A.at = typeof x === 'number' ? x : null;
  },
  // rise: how far into a combo (0-40); each hit lands a little higher, so a long combo sings
  hit(rise) {
    const p = (1 + (rise || 0) * 0.015) * vary(),
      v = again('hit', 0.06);
    if (A.play('hit', v, p)) return A.tone(170 * p, 0.09, 'sine', 0.12 * v, -110 * p);
    A.noise(0.045, 0.3 * v, 2300 * p, 'bandpass', 900 * p, 0, 0.8); // knuckles
    A.tone(210 * p, 0.1, 'sine', 0.2 * v, -145 * p); // the body behind them
    A.tone(160 * p, 0.05, 'square', 0.035, -80);
  },
  heavy(rise) {
    const p = (1 + (rise || 0) * 0.012) * vary();
    if (A.play('heavy', 1, p)) return A.tone(120 * p, 0.22, 'sine', 0.24, -84 * p);
    A.noise(0.05, 0.34, 3000 * p, 'bandpass', 1100, 0, 0.7);
    A.noise(0.2, 0.3, 1100 * p, false, 180);
    A.tone(135 * p, 0.24, 'sine', 0.34, -98 * p);
    A.tone(110 * p, 0.12, 'square', 0.045, -60);
  },
  // a crit's bright crack on top of the hit
  crack() {
    if (A.play('crack', 1, vary())) return;
    A.noise(0.035, 0.2, 5200, true);
    A.tone(2400 * vary(), 0.05, 'square', 0.025, -1500);
    A.noise(0.12, 0.05, 6500, true, 3000, 0.03);
  },
  // the blow that drops them: a low thump under everything
  ko() {
    if (A.play('ko', 1, vary(0.04))) return A.tone(82, 0.45, 'sine', 0.26, -52);
    A.tone(82, 0.5, 'sine', 0.36, -52);
    A.noise(0.3, 0.26, 700, false, 90);
    A.noise(0.09, 0.1, 380, false, 120, 0.2); // and they hit the ground
  },
  // combo callouts: a rising sting, one note more each time
  beat(i) {
    const notes = [523, 659, 784, 1047, 1319];
    for (let k = 0; k <= Math.min(i + 1, 4); k++)
      A.tone(notes[k], 0.12 + (k === i + 1 ? 0.15 : 0), 'square', 0.035, 0, k * 0.055);
  },
  whiff() {
    const p = vary(0.15);
    if (A.play('whiff', 1, p)) return;
    A.noise(0.11, 0.09, 700 * p, 'bandpass', 2600 * p, 0, 1.4);
  },
  // a blade's edge, over the swing
  slash() {
    const p = vary(0.08);
    if (A.play('slash', 1, p)) return;
    A.noise(0.1, 0.05, 3200 * p, 'bandpass', 7200 * p, 0, 2.2);
  },
  shot() {
    const p = vary(),
      v = again('shot', 0.3);
    if (A.play('shot', v, p)) return;
    A.noise(0.025, 0.4 * v, 2500, true); // the crack
    A.noise(0.17, 0.3 * v, 3200 * p, false, 300); // the report
    A.tone(230 * p, 0.1, 'sine', 0.22 * v, -180 * p);
    if (v > 0.9) A.noise(0.32, 0.05, 900, false, 200, 0.05); // rolling away down the street
  },
  click() {
    A.tone(1400, 0.03, 'square', 0.03);
  },
  clank() {
    const p = vary(0.1);
    if (A.play('clank', 1, p)) return;
    for (const [f, v, d] of [
      [1240, 0.055, 0.22],
      [1973, 0.045, 0.16],
      [3170, 0.03, 0.1]
    ])
      A.tone(f * p, d, 'triangle', v, -f * 0.02);
    A.noise(0.04, 0.16, 4200, true);
  },
  spell() {
    if (A.play('spell', 1, vary(0.08))) return;
    A.tone(260, 0.35, 'sawtooth', 0.04, 700);
    A.tone(263, 0.35, 'sawtooth', 0.03, 712);
    A.tone(390, 0.38, 'triangle', 0.045, 900);
    A.noise(0.4, 0.07, 500, 'bandpass', 4500, 0, 2);
  },
  heal() {
    if (A.play('heal')) return;
    A.tone(523, 0.2, 'triangle', 0.05);
    A.tone(784, 0.3, 'triangle', 0.05, 0, 0.12);
    A.tone(1046, 0.4, 'sine', 0.025, 0, 0.2);
  },
  boom() {
    const p = vary(),
      v = again('boom', 0.25);
    if (A.play('boom', v, p)) return A.tone(95 * p, 0.6, 'sine', 0.26 * v, -70);
    A.noise(0.05, 0.4 * v, 1800, true);
    A.noise(0.75, 0.42 * v, 1500 * p, false, 90);
    A.tone(95 * p, 0.7, 'sine', 0.42 * v, -70);
    for (let i = 0; i < 4; i++)
      A.noise(0.05, 0.06, 2600 * vary(0.4), 'bandpass', 0, 0.22 + i * 0.09 * vary(0.5), 3); // debris
  },
  coin() {
    A.tone(988, 0.06, 'square', 0.04);
    A.tone(1480, 0.1, 'square', 0.04, 0, 0.055);
  },
  jump() {
    if (A.play('jump', 1, vary(0.1))) return;
    A.tone(300, 0.12, 'triangle', 0.05, 250);
    A.noise(0.09, 0.05, 500, 'bandpass', 1500, 0, 1.2);
  },
  // a wire singing under a hook
  zip() {
    if (A.play('zip')) return;
    A.tone(520, 0.9, 'sawtooth', 0.022, 700);
    A.noise(0.9, 0.09, 1800, 'bandpass', 4200, 0, 3);
  },
  roll() {
    if (A.play('roll', 1, vary(0.1))) return;
    A.noise(0.16, 0.11, 500, 'bandpass', 1500, 0, 0.9);
    A.tone(90, 0.1, 'sine', 0.08, -40, 0.1);
  },
  hurt() {
    const p = vary();
    if (A.play('hurt', 1, p)) return;
    A.tone(220 * p, 0.18, 'sawtooth', 0.05, -140);
    A.tone(120 * p, 0.16, 'sine', 0.2, -80);
    A.noise(0.06, 0.16, 1400, false, 400);
  },
  zap() {
    if (A.play('zap', again('zap', 0.12), vary(0.12))) return;
    A.tone(880 * vary(), 0.12, 'sawtooth', 0.035, -600);
    for (let i = 0; i < 3; i++) A.noise(0.025, 0.09, 5000 * vary(0.3), 'bandpass', 0, i * 0.035, 4);
  },
  grab() {
    if (A.play('grab', 1, vary())) return;
    A.tone(200, 0.06, 'square', 0.04, 80);
    A.noise(0.08, 0.12, 900, false, 300);
  },
  buy() {
    A.tone(660, 0.07, 'square', 0.04);
    A.tone(990, 0.12, 'square', 0.04, 0, 0.07);
  },
  loot() {
    A.tone(740, 0.08, 'triangle', 0.05);
    A.tone(1110, 0.08, 'triangle', 0.05, 0, 0.08);
    A.tone(1480, 0.14, 'triangle', 0.05, 0, 0.16);
  },
  level() {
    [523, 659, 784, 1047].forEach((f, i) => A.tone(f, 0.18, 'square', 0.05, 0, i * 0.09));
  },
  talk() {
    A.tone(700, 0.04, 'triangle', 0.03);
    A.tone(560, 0.05, 'triangle', 0.03, 0, 0.05);
  },
  // a sound that is a warning: played, and written on the screen if captions are on (systems/soundscape.js)
  cue(name) {
    cuePlay(name);
  }
};

// coming back to the tab: wake the audio up again (iOS leaves it interrupted)
if (typeof document !== 'undefined' && document.addEventListener)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && A.ac) A.unlock();
  });
