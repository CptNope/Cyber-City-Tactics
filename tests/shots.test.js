/* The camera's set pieces: boss entrances (render/r3shots.js) and the campaign's endings (modes/ending.js).
 * Headless there is no WebGL, so the 3D view is only said to be on; the shots themselves are plain numbers. */
'use strict';
require('./harness');
const A = __api,
  G = __G;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const vm = require('vm');
const js = s => vm.runInThisContext(s);
const P = () => __PL()[0];
const press = k => {
  key(k, false);
  step(1);
  key(k, true);
  step(1);
  key(k, false);
};
const { CINE, CINE_LEN, CINE_REVEAL, CINE_DETAIL, CINE_SKIP, INTRO_LEN, ENDINGS } = A;
A.prefs.tips = false;
A.prefs.story = true;
const arrive = (kind, in3d) => {
  A.newRun(false, true);
  A.startStage(0);
  G.cut = null;
  G.ents = G.ents.filter(e => e.kind === 'player');
  A.R3.on = in3d;
  const e = A.spawnEnemy(kind, 1);
  e.x = G.camX + A.W - 40;
  e.y = 220;
  e.inv = 40;
  A.cutBoss(e);
  return e;
};

/* ---------- entrances ---------- */
const bosses = Object.keys(A.CUTS.boss);
ok(
  bosses.length === 7 && bosses.every(k => CINE[k] && CINE[k].length === 3),
  'every campaign boss has a reveal, a detail and a hero shot'
);
let e = arrive('troll', false);
ok(
  !G.cut.cine && G.cut.wait === INTRO_LEN && A.shotNow() === null,
  'in the 2D view a boss arrives as before'
);
e = arrive('troll', true);
ok(G.cut.cine && G.cut.wait === CINE_LEN, 'in 3D the camera gets a longer scene to itself');
let bad = [];
for (const k of bosses) {
  e = arrive(k, true);
  for (let i = 0; i < CINE_LEN + 500 && G.cut; i++) {
    step(1);
    if (!G.cut) break;
    const s = A.shotNow();
    const nums = s && ['x', 'y', 'z', 's', 'yaw', 'tilt', 'ox'].every(n => Number.isFinite(s[n]));
    if (!nums || s.s < 20 || Math.abs(s.yaw) > 85 || s.tilt > 60 || s.tilt < -20) bad.push(k + '@' + i);
  }
  if (e.state === 'windup') bad.push(k + ' left posing');
}
ok(!bad.length, 'every frame of all seven has somewhere sane to stand ' + bad.slice(0, 4).join());
e = arrive('blade', true);
const hp = P().hp,
  x0 = P().x,
  bx = e.x;
key('KeyD', true);
step(CINE_LEN - 5);
key('KeyD', false);
ok(P().hp === hp && P().x === x0 && e.x === bx, 'the street is frozen for it: nobody moves, nobody is hit');
e = arrive('blade', true);
step(CINE_REVEAL + CINE_DETAIL + 14);
ok(e.state === 'windup', 'she squares up as her name lands');
step(60);
ok(e.state === 'idle', 'and stands easy again before the fight');
e = arrive('blade', true);
step(4);
press('KeyJ');
ok(G.cut && G.cut.wait > INTRO_LEN, 'a punch still being thrown skips nothing');
step(CINE_SKIP);
press('KeyJ');
ok(G.cut && G.cut.wait <= INTRO_LEN && G.cut.wait > INTRO_LEN - 6, 'a press goes on to the name card');
step(20);
press('KeyJ');
ok(G.cut && G.cut.wait === 0 && e.state !== 'windup', 'and another to what they have to say');
e = arrive('blade', true);
step(CINE_REVEAL + CINE_DETAIL + 20);
press('KeyO');
ok(!G.cut && e.state !== 'windup', 'DODGE ends it, with the boss back as the fight expects');
js('RM = true');
e = arrive('saint', true);
ok(!G.cut.cine, 'reduced motion keeps the camera still');
js('RM = false');
js('NET.live = true');
e = arrive('saint', true);
ok(!(G.cut && G.cut.cine), 'and so does online play, where friends would only be waiting');
js('NET.live = false');
// the hook starts where the crane carries it
e = arrive('crane', true);
ok(e.z > 60, 'Rook’s hook arrives overhead, not on the deck');

/* ---------- endings ---------- */
A.R3.on = false;
const keys = Object.keys(ENDINGS);
ok(
  ['sell:wipe', 'sell:keep', 'leak:wipe', 'leak:keep', 'none'].every(k => keys.includes(k)),
  'four endings, and one for a run with no choices on record'
);
const real = who => /^p[0-3]$/.test(who) || who === 'suit' || A.DEF[who] || A.NPCS.some(n => n.id === who);
ok(
  keys.every(
    k =>
      ENDINGS[k].cast.every(c => real(c[0])) &&
      ENDINGS[k].shots.every(s => !s.on || ENDINGS[k].cast.some(c => c[0] === s.on))
  ),
  'everyone in them exists, and every close-up is of someone who is there'
);
const finish = choices => {
  A.newRun(false, true);
  A.startStage(6);
  G.cut = null;
  G.choices = choices;
  G.exitOpen = true;
  __PARTY.contract = null;
  A.stageClear();
  for (let i = 0; i < 300 && !G.ending && G.mode === 'play'; i++) step(1);
};
for (const [b, v] of [
  ['sell', 'wipe'],
  ['sell', 'keep'],
  ['leak', 'wipe'],
  ['leak', 'keep'],
  [null, null]
]) {
  finish(b && { books: b, voss: v });
  const k = b ? b + ':' + v : 'none';
  const lines = G.cut ? G.cut.lines.length : 0,
    seen = new Set();
  let fine = !!G.ending && G.ending.k === k;
  for (let i = 0; i < 6000 && G.mode === 'play'; i++) {
    step(1);
    if (G.cut) seen.add(G.cut.i);
    const s = G.ending && A.shotNow();
    if (!s || !Number.isFinite(s.x + s.y + s.z + s.s + s.yaw + s.tilt)) fine = false;
  }
  ok(fine && seen.size === lines && G.mode === 'win', `${k}: all ${lines} lines play, then the results`);
}
ok(/on the bottom of the bay/.test(els.ov._h), 'the results card still has Juno’s words in full');
finish({ books: 'leak', voss: 'wipe' });
ok(A.LEG.feats.win && !A.store.load('cs_save3'), 'the run is won and logged before the first frame');
ok(G.sink !== undefined && G.stage === 6, 'it opens on the quay');
step(60);
ok(G.sink > 50, 'with the ship going down');
press('KeyJ');
for (let i = 0; i < 80 && G.cut && G.cut.i < 1; i++) step(1);
ok(G.stage === 1 && G.cut.i === 1, 'a press moves on to the next place');
ok(
  G.ents.filter(q => q.kind === 'cop').length === 2 && !G.ents.some(q => q.team === 1),
  'the cast is on its marks, and none of them is there to fight'
);
const suit = G.ents.find(q => q.stroll),
  sx = suit.x;
step(60);
ok(suit.x > sx + 10, 'and those with somewhere to be are walking');
A.togglePause();
ok(G.mode === 'win' && !G.cut, 'pause goes straight to the results');
click('ngplus');
ok(G.ng === 1 && G.mode === 'brief', 'New Game+ starts from there as ever');
A.startStage(0);
ok(!G.ending && !G.sink && G.stage === 0, 'and nothing of the ending follows you in');
finish(null);
press('KeyO');
ok(G.mode === 'win', 'DODGE skips the lot');
A.prefs.story = false;
finish(null);
ok(G.mode === 'win' && !G.ending, 'Settings → Story scenes off: straight to the results, as before');
A.prefs.story = true;
js('NET.live = true');
finish(null);
ok(!G.ending, 'and online too');
js('NET.live = false');
