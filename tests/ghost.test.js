/* Ghost races on the driving jobs, and photo mode's rules: the path survives the trip through a code, a bad code
 * is turned away, your best rides with you, a friend's link lines up, and a photo never changes the game. */
require('./harness');
const A = __api,
  G = __G,
  GH = A.GHOST;
let pass = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (c) pass++;
};
const ride = (id, boost) => {
  click('drive:' + id + ':1');
  key('KeyD', true);
  const xs = [];
  for (let i = 0; i < 9000 && G.mode !== 'driveover'; i++) {
    const p = __PL()[0];
    p.hp = p.maxHp;
    p.inv = 60;
    G.ents = G.ents.filter(e => e.kind === 'player'); // an empty road: it's the path that's being tested
    if (p.bk && boost) p.bk.nitro = 100;
    if (p.bk && boost && i % 60 === 0) tap('KeyO');
    else step(1);
    if (!G.drive || !G.drive.done) xs.push([G.dtime, p.x, p.y]);
  }
  key('KeyD', false);
  return xs;
};
ok(!A.ghostBest('causeway'), 'no ghost before the first run');
const xs = ride('causeway');
ok(G.mode === 'driveover' && G.dresult.win, 'a run across: ' + A.fmtSplit(G.dresult.time));
ok(!G.dresult.ghost, 'with nobody to race the first time');
const g = A.ghostBest('causeway');
ok(g && g.time === G.dresult.time && g.arch === __PL()[0].arch, 'it is kept as your ghost');
ok(GH.last.length < 1100, 'its code is short enough for a link: ' + GH.last.length + ' characters');
let off = 0;
for (const [t, x] of xs) {
  if (t % A.GH_STEP) continue;
  const i = t / A.GH_STEP;
  if (g.xs[i] !== undefined) off = Math.max(off, Math.abs(g.xs[i] - x));
}
ok(off <= 6, 'the path in the code is the path ridden, within ' + off.toFixed(1) + ' px');
ok(/data-a="copyghost"/.test(els.ov._h), 'the results offer the link');
ok(A.ghostLink().endsWith('?ghost=' + GH.last), 'and the link holds the code');

/* ---------- codes come from strangers ---------- */
const c = GH.last;
ok(
  A.ghostParse(c) && A.ghostParse('look: https://x.test/?ghost=' + c + ' beat that'),
  'read from a code or a message'
);
const P0 = c.split('.');
const bad = {
  empty: '',
  'no path': P0.slice(0, 4).join('.') + '.',
  'unknown job': ['CCR1', 'moon', ...P0.slice(2)].join('.'),
  'a word every object has': ['CCR1', 'constructor', ...P0.slice(2)].join('.'),
  'unknown runner': ['CCR1', P0[1], 'tostring', ...P0.slice(3)].join('.'),
  'a time that does not fit the path': [...P0.slice(0, 3), 'a', P0[4]].join('.'),
  'a time past the clock': [...P0.slice(0, 3), 'zzzz', P0[4]].join('.'),
  'a run that never finished': [...P0.slice(0, 3), P0[3], 'A'.repeat(P0[4].length)].join('.'),
  markup: 'CCR1.<b>.x.1.' + P0[4]
};
for (const k in bad) ok(A.ghostParse(bad[k]) === null, 'turned away: ' + k);
A.store.set('cs_ghosts', { causeway: '<img>', market: 7 });
ok(
  !A.ghostBest('causeway') && !A.ghostBest('market') && !A.ghostBest('toString'),
  'a damaged store holds no ghosts'
);
A.store.set('cs_ghosts', { causeway: c });

/* ---------- racing ---------- */
const xs2 = ride('causeway', true);
ok(xs2.length > 0 && G.dresult.ghost && G.dresult.ghost.mine, 'the second run races your best');
const r = G.dresult;
ok(r.ghost.gap === r.time - g.time, 'and the results give the gap: ' + A.fmtGap(r.ghost.gap));
ok(r.time < g.time && A.ghostBest('causeway').time === r.time, 'a faster run becomes the ghost');
ok(/You beat your best run by/.test(els.ov._h), 'and says so');
click('drive:causeway:1');
ok(GH.e && !G.ents.includes(GH.e), 'the ghost is on the road, but nothing in the game can touch it');
step(60);
ok(GH.e.x > 90 && Number.isFinite(A.ghostGap()) && A.ghostGap() > 0, 'it pulls away from a parked bike');
click('quit');
click('jobs');
click('ghosttog');
click('drive:causeway:1');
ok(!GH.e, 'switched off, you ride alone');
click('quit');
click('jobs');
click('ghosttog');
els.ghostCode = { value: 'nonsense' };
click('ghostseed');
ok(/no ghost in it/.test(els.ov._h) && !G.ghostPre, 'a bad paste is explained');
els.ghostCode = { value: 'https://x.test/?ghost=' + c };
click('ghostseed');
ok(
  G.ghostPre === c && /A friend's ghost is waiting on The Causeway Run/.test(els.ov._h),
  "a friend's link lines up"
);
click('ghostgo');
ok(G.drive && G.drive.id === 'causeway' && GH.run && !GH.run.mine, 'and races them, not your own');
click('quit');
delete A.LEG.feats.tail;
ride('causeway', true);
ok(A.LEG.feats.tail, 'beating it is a feat');
click('drive:market:1');
ok(!GH.e, 'a ghost only rides the job it was made on');
click('quit');
G.ghostPre = null;
ok(
  A.ghostFromLink(new URLSearchParams('ghost=' + c)) && G.mode === 'jobs' && G.ghostPre === c,
  'opening the link goes to the Jobs board'
);
ok(!A.ghostFromLink(new URLSearchParams('ghost=zzz')), 'a broken link does nothing');
G.ghostPre = null;

/* ---------- photo mode ---------- */
click('arenapick');
click('arena1');
for (let i = 0; i < 260; i++) step(1);
A.photoOpen();
ok(G.mode === 'play', 'only from the pause menu');
A.togglePause();
ok(/data-a="photo"/.test(els.ov._h), 'which has the button');
click('photo');
ok(G.mode === 'photo', 'it opens');
const snap = JSON.stringify([G.t, G.camX, G.score, G.ents.map(e => [e.x, e.y, e.hp, e.state])]);
A.photoSet('yaw', 999);
A.photoSet('tilt', -999);
A.photoSet('zoom', 99);
A.photoSet('zoom', NaN);
ok(
  A.PHOTO.yaw === 55 && A.PHOTO.tilt === 4 && A.PHOTO.zoom === 4,
  'the camera has limits, and ignores nonsense'
);
for (const k of Object.keys(A.LOOKS)) {
  click('ph:look:' + k);
  step(3);
}
ok(A.PHOTO.look === 'vhs', 'every look draws');
click('ph:look:sepia');
ok(A.PHOTO.look === 'vhs', 'and only those');
click('ph:tog:stamp');
ok(A.PHOTO.stamp === false, 'the caption comes off');
click('ph:tog:stamp');
click('ph:reset');
ok(A.PHOTO.yaw === 0 && A.PHOTO.look === 'vhs', 'reset puts the camera back and keeps the look');
__PL()[0].inv = 60;
const t0 = G.t;
let gone = 0;
for (G.t = 0; G.t < 16; G.t++) gone += A.blinkOff() ? 1 : 0;
G.t = t0;
__PL()[0].inv = 0;
ok(!gone, 'nobody blinks out of the picture');
step(120);
ok(
  snap === JSON.stringify([G.t, G.camX, G.score, G.ents.map(e => [e.x, e.y, e.hp, e.state])]),
  'nothing in the fight has moved'
);
ok(A.PHOTO.dirty === 0, 'and a still picture is not drawn over and over');
A.togglePause();
ok(G.mode === 'pause', 'Escape goes back to the pause menu');
A.togglePause();
step(10);
ok(G.mode === 'play' && G.t > JSON.parse(snap)[0], 'and the fight goes on');
console.log(pass + ' checks passed');
