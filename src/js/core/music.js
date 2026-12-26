/* Cyber City Tactics · src/js/core/music.js
 * The chiptune sequencer and its songs (title, Den, each district, boss). It plays when there is no recording of a
 * song to play (core/recorded.js), or when Settings › Soundtrack is on Chiptune.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= music ================= */
// Each song: bpm, root (MIDI), chord offsets per bar, 16-step patterns. Bass: r root, f fifth, o octave. Arp/lead: digits index the scale.
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
const SONGS = {
  title: {
    bpm: 96,
    root: 45,
    prog: [0, -4, -2, -5],
    bass: 'r...r...f...r.o.',
    arp: '0.2.4.2.0.2.4.7.',
    lead: '................................7...6...4.......5...4...2.......',
    kick: 'x.......x.......',
    snare: '....s.......s...',
    hat: '..h...h...h...h.'
  },
  den: {
    bpm: 84,
    root: 50,
    prog: [0, 5, 3, -2],
    bass: 'r.....r...f.....',
    arp: '2...4...7...4...',
    lead: '4.......2...0...........................2...4...5...4...2.......',
    kick: 'x.........x.....',
    snare: '........s.......',
    hat: 'h...h...h...h.h.'
  },
  d0: {
    bpm: 132,
    root: 40,
    prog: [0, 0, -2, 3],
    bass: 'r.ro.rr.f.fo.r.r',
    arp: '0.4.7.4.0.4.7.9.',
    lead: '7.7.6.4.....4.6.7.....9.7.6.4...4.4.2.0.....2.4.0.....................',
    kick: 'x...x...x...x..x',
    snare: '....s.......s.s.',
    hat: 'hhhhhhhhhhhhhhhh'
  },
  d1: {
    bpm: 138,
    root: 43,
    prog: [0, 3, 5, -2],
    bass: 'r.r.o.r.r.r.f.o.',
    arp: '0247024702470247',
    lead: '9...7...6...4...6...7...9...........7.6.4.2.4.......',
    kick: 'x..x..x...x..x..',
    snare: '....s.......s...',
    hat: 'h.hhh.hhh.hhh.hh'
  },
  d2: {
    bpm: 116,
    root: 38,
    prog: [0, 1, 0, -1],
    bass: 'r...r.r.....r...',
    arp: '0..3..0..3..1..3',
    lead: '.......4.......3.......1...0...........4...5...4.......3.......',
    kick: 'x.......x..x....',
    snare: '........s.......',
    hat: '..h...h...h..hh.'
  },
  // the Undercity Market: a slow, swaying minor waltz feel over a heartbeat kick
  d3: {
    bpm: 108,
    root: 37,
    prog: [0, -4, -2, -5],
    bass: 'r..r..r..f..o...',
    arp: '0.3.7.3.0.3.8.3.',
    lead: '7...8...7...3.......5...3...2...0...............',
    kick: 'x.....x.x.......',
    snare: '........s.......',
    hat: '..h..h..h..h..h.'
  },
  d4: {
    bpm: 144,
    root: 45,
    prog: [0, -2, -4, -5],
    bass: 'rrorrorrfforrfor',
    arp: '0.4.7.9.7.4.0.4.',
    lead: '7.9.7.6.4.......4.6.7.9.7.......9.9.9.7.6.4.2.4.......',
    kick: 'x...x...x...x...',
    snare: '....s..s....s...',
    hat: 'hhhhhhhhhhhhhhhh'
  },
  d5: {
    bpm: 150,
    root: 42,
    prog: [0, 3, -2, 1],
    bass: 'r.rorr.or.rorrfo',
    arp: '0470470470470479',
    lead: '9.7.9.7.6.4.6.7.9...7...9.9.9.8.7.6.4.......',
    kick: 'x..xx..xx..xx..x',
    snare: '....s.......s.s.',
    hat: 'hhhhhhhhhhhhhhhh'
  },
  // the Docks: a heavy half-time swing, a ship's engine under it
  d6: {
    bpm: 126,
    root: 38,
    prog: [0, -2, 3, 1],
    bass: 'r..rr...r..rf.o.',
    arp: '0.7.3.7.0.7.4.7.',
    lead: '7.......6.4.2...4...........0...2...4.6.7...9...........7.......',
    kick: 'x..x....x..x..x.',
    snare: '........s......s',
    hat: 'h.h.hhh.h.h.hhh.'
  },
  boss: {
    bpm: 156,
    root: 41,
    prog: [0, 1, 0, -2],
    bass: 'roroforoforoforo',
    arp: '0303030303030303',
    lead: '7.7.8.7.6.4.....7.7.8.9.7.......',
    kick: 'x.x.x.x.x.x.x.x.',
    snare: '....s.......s.ss',
    hat: 'h.hhh.hhh.hhh.hh'
  }
};
const M = { cur: null, step: 0, next: 0, calm: false };
// District and Arena songs have two moods: the full track while foes are up, and a calm loop between waves
// (bass, a softer arpeggio and hats only). The mood only changes on a bar line, so it never cuts mid-phrase.
function musicCalmNow() {
  if (typeof G === 'undefined' || !/^d\d$/.test(M.cur || '')) return false;
  if (G.cut) return true; // a cutscene plays under the calm loop
  if (G.mode !== 'play') return false;
  return !G.ents.some(e => e.team === 1 && e.state !== 'dead' && !(e.d && e.d.passive));
}
function midi(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}
function musicPlay(name) {
  if (M.cur === name) return;
  M.cur = name;
  M.step = 0;
  if (A.ac) M.next = A.ac.currentTime + 0.08;
}
/** One sixteenth of a song at time t, into `out`: the bass in the middle, the arpeggio stepping side to side. */
function songStep(S, step, t, out, calm) {
  const spb = 60 / S.bpm / 4,
    st = step % 16,
    root = S.root + S.prog[Math.floor(step / 16) % S.prog.length];
  const b = S.bass[st];
  if (b && b !== '.') {
    const f = midi(root - 12 + ({ r: 0, f: 7, o: 12 }[b] || 0));
    A.osc(out, f, t, spb * 1.7, 'triangle', 0.11);
    if (!calm) A.osc(out, f * 2.005, t, spb * 0.9, 'sawtooth', 0.012); // a little edge, so small speakers have a bass line
  }
  const ar = S.arp[st];
  if (ar && ar !== '.')
    A.osc(
      musicSide(out, st % 4 < 2 ? 0 : 1),
      midi(root + 12 + MINOR[+ar]),
      t,
      spb * 0.8,
      'square',
      calm ? 0.014 : 0.022
    );
  const L = S.lead[step % S.lead.length];
  if (!calm && L && L !== '.') {
    const f = midi(root + 24 + MINOR[+L]);
    A.osc(out, f, t, spb * 2.2, 'square', 0.026);
    A.osc(musicSide(out, 1), f * 1.004, t + spb * 3, spb * 1.6, 'square', 0.007); // its echo, off to one side
  }
  if (!calm && S.kick[st] === 'x') A.osc(out, 150, t, 0.16, 'sine', 0.38, -112);
  if (!calm && S.snare[st] === 's') {
    A.nz(out, t, 0.14, 0.12, 1900);
    A.osc(out, 190, t, 0.07, 'triangle', 0.06, -60);
  }
  if (S.hat[st] === 'h' && (!calm || st % 4 === 2))
    A.nz(musicSide(out, 0), t, 0.03, st % 4 === 2 ? 0.045 : 0.03, 7000, true);
}
/** The left (0) or right (1) of a music bus, made the first time it's asked for. */
function musicSide(out, right) {
  if (prefs.mono || !A.ac.createStereoPanner) return out;
  const k = right ? '_r' : '_l';
  if (!out[k]) {
    out[k] = A.ac.createStereoPanner();
    out[k].pan.value = right ? 0.45 : -0.45;
    out[k].connect(out);
  }
  return out[k];
}
function musicTick() {
  const a = A.ac;
  if (!a || !prefs.music) {
    if (a && TR.on) trackFade(0.3);
    return;
  }
  if (trackTick() || !M.cur) return; // a recording has it
  const S = SONGS[M.cur];
  const spb = 60 / S.bpm / 4;
  if (M.next < a.currentTime - 0.2) M.next = a.currentTime + 0.05;
  while (M.next < a.currentTime + 0.15) {
    if (M.step % 16 === 0) M.calm = musicCalmNow();
    songStep(S, M.step, M.next, A.mus, M.calm);
    M.next += spb;
    M.step++;
  }
}
setInterval(musicTick, 25);
function setMusic(on) {
  prefs.music = on;
  savePrefs();
  A.mix();
}
