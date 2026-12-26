/* The recorded sound (audio/, src/js/core/recorded.js): the pack is whole, every effect the game plays by name has
 * its takes, every song has its track, and with none of it the synthesizer still plays. Headless there is no Web
 * Audio: decoding and playing the real files is tests/browser.test.js. */
'use strict';
require('./harness');
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const A = __api,
  G = __G;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const dir = path.join(__dirname, '..', 'audio');
const read = f => fs.readFileSync(path.join(dir, f));

/* ---------- the effects ---------- */
const file = read('sounds.ccs'),
  pack = A.soundPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const { sfx, loops } = pack.index;
ok(file.length < 3.5e6, `the effects are ${(file.length / 1e6).toFixed(1)} MB in one file`);
const mp3 = b => {
  const u = new Uint8Array(b);
  return u.length > 300 && u[0] === 0xff && (u[1] & 0xe0) === 0xe0;
};
const all = [...Object.values(sfx).flat(), ...Object.values(loops)];
ok(
  all.every(t => mp3(pack.take(t))),
  `all ${all.length} takes in it are whole MP3s`
);
let threw = false;
try {
  A.soundPack(new ArrayBuffer(64));
} catch (e) {
  threw = true;
}
ok(threw, 'and something else is turned away');

// every name the game asks for: listen for them, with a player that has everything
const src = ['core/audio.js', 'systems/soundscape.js']
  .map(f => fs.readFileSync(path.join(__dirname, '..', 'src/js', f), 'utf8'))
  .join('\n');
const asked = [...src.matchAll(/A\.play\('(\w+)'/g)].map(m => m[1]);
const missing = asked.filter(k => k !== 'step_' && !sfx[k]);
ok(asked.length > 15 && !missing.length, `every effect asked for by name is there ${missing}`);
ok(
  ['hit', 'heavy', 'whiff', 'hurt', 'shot', 'boom'].every(k => sfx[k].length > 1),
  'the ones you hear most have more than one take'
);
ok(
  Object.keys(A.STEPS).every(k => k === 'glass' || sfx['step_' + k]),
  'footsteps for everything underfoot (the Host rings by itself)'
);
ok(
  Object.keys(A.FAR).every(k => k === 'data' || sfx[k === 'drip' ? k : 'far_' + k]),
  'and everything a long way off'
);
const L = [...src.matchAll(/rec\('\w+', '(\w+)'/g)].map(m => m[1]);
ok(L.length > 6 && L.every(k => loops[k] && loops[k][2] > 3), `${L.length} layers of the city, looping`);

/* ---------- the soundtrack ---------- */
const { TRACKS, BOSS_TRACK, DEF, SONGS } = A;
const bad = Object.entries(TRACKS).filter(
  ([k, [v]]) =>
    crypto
      .createHash('sha256')
      .update(read(`music/${k}.mp3`))
      .digest('hex')
      .slice(0, 8) !== v
);
ok(
  !bad.length,
  `all ${Object.keys(TRACKS).length} tracks are the version the list says ${bad.map(b => b[0])}`
);
ok(
  Object.keys(TRACKS).every(k => fs.statSync(path.join(dir, `music/${k}.mp3`)).size < 1.6e6),
  'none of them over 1.6 MB'
);
ok(
  Object.keys(SONGS).every(k => TRACKS[k]),
  'every chiptune has a recording'
);
const bosses = Object.keys(DEF).filter(k => DEF[k].boss && !DEF[k].fly && k !== 'interceptor'), // (a gunship has the boss song)
  mute = bosses.filter(k => !TRACKS[BOSS_TRACK[k]] || !sfx[BOSS_TRACK[k].replace('boss_', 'roar_')]);
ok(bosses.length > 8 && !mute.length, `all ${bosses.length} bosses on foot have a theme and a roar ${mute}`);

/* ---------- which one plays ---------- */
A.prefs.tips = false;
A.newRun(false, true);
A.startStage(0);
G.cut = null;
ok(A.trackFor('d0') === 'd0' && A.trackFor('boss') === 'boss', 'a district plays its own song');
const king = A.spawnEnemy('troll', 1);
ok(A.trackFor('boss') === 'boss_troll', 'the Gutter King brings his');
king.state = 'dead';
ok(A.trackFor('boss') === 'boss_troll', 'which doesn’t stop dead when he drops');
ok(
  A.trackFor('d0') === 'd0' && A.trackFor('boss') === 'boss',
  'and is forgotten once the street has its song back'
);
G.park = {};
ok(A.trackFor('d0') === 'chase' && A.trackFor('boss') === 'boss', 'a rooftop run has the chase music');
G.park = null;
G.outro = 90;
G.debrief = {};
ok(A.trackFor('d0') === 'win', 'a district cleared gets its fanfare');
G.outro = 0;
G.mode = 'over';
ok(A.trackFor(null) === 'lose', 'flatlined');
G.mode = 'play';
ok(A.trackFor(null) === null, 'silence stays silent');

/* ---------- without them ---------- */
let heard = 0;
A.A.tone = A.A.noise = () => heard++;
A.sfx.hit();
A.sfx.boom();
ok(heard > 3, 'with nothing loaded the synthesizer plays');
ok(A.A.play('hit') === false, 'because the recording says it can’t');
A.G.setRet = 'title';
A.setMode('settings');
ok(/pref:tracks:chip/.test(els.ov._h), 'Settings › Soundtrack offers the chiptunes');
click('pref:tracks:chip');
ok(A.prefs.tracks === 'chip' && !A.recordedOn(), 'and turns the recordings off');
click('pref:tracks:rec');
ok(A.recordedOn(), 'and on again');
