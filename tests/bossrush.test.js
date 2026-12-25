/* Boss rush and Night Shift: the Arena-rules modes. Unlocking, the clock and splits, records per difficulty,
 * the hours of the shift, the 3 a.m. sweep, dawn, falling, and that neither leaks into the Arena. */
require('./harness');
const A = __api,
  G = __G;
let pass = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (c) pass++;
};
const L = () => A.LEG;
const steps = n => {
  for (let i = 0; i < n; i++) step(1);
};
const boss = () => G.ents.find(e => e.d && e.d.boss && e.team === 1 && e.state !== 'dead');
// nobody dies by accident while the clock is being tested
const guard = () => {
  for (const p of __PL()) {
    p.hp = p.maxHp;
    p.inv = 60;
  }
};
const drop = e => A.kill(e, 1, {});

/* ---------- boss rush ---------- */
ok(new Set(A.RUSH).size === 7 && A.RUSH.every(k => A.DEF[k].boss), 'seven different bosses');
ok(
  A.RUSH.every((k, i) => A.STAGES[i].waves.some(w => w.boss && w.spawn.includes(k))),
  'each on the street the campaign puts them on'
);
ok(A.fmtSplit(0) === '0:00.0' && A.fmtSplit(60 * 65 + 30) === '1:05.5', 'the clock reads minutes and tenths');
delete L().feats.win;
click('modes');
ok(
  /Finish the campaign to unlock it/.test(els.ov._h),
  'locked on the modes screen until the campaign is done'
);
click('rushpick');
ok(!/data-a="rush1"/.test(els.ov._h), 'no start button while it is locked');
click('rush1');
ok(!A.rushOn() && G.mode === 'rushpick', 'and a stray press starts nothing');
L().feats.win = 1;
click('rushpick');
ok(/data-a="rush1"/.test(els.ov._h) && /Gutter King/.test(els.ov._h), 'finishing the campaign opens it');
click('diff:1');
click('rush1');
ok(A.rushOn() && G.mode === 'play' && G.rush.i === -1, 'it starts with a moment to get ready');
steps(30);
ok(G.rush.t === 0, 'the clock waits for the first boss');
for (let i = 0; i < 200 && !boss(); i++) step(1);
ok(boss() && boss().kind === 'troll', 'the Gutter King first');
guard();
const t0 = G.rush.t;
steps(60);
ok(Math.abs(G.rush.t - t0 - 60) <= 2, 'the clock runs with the fight');
click('pause');
A.togglePause();
const held = G.rush.t;
steps(120);
ok(G.mode === 'pause' && G.rush.t === held, 'and stops with the game paused');
ok(/boss rush · 1 of 7/.test(els.ov._h), 'the pause screen says where you are');
A.togglePause();
const seen = [];
for (let n = 0; n < 7; n++) {
  for (let i = 0; i < 400 && !boss(); i++) {
    guard();
    if (G.mode === 'perk') click('perk:' + G.perks[0]);
    step(1);
  }
  const b = boss();
  if (!b) break;
  seen.push(b.kind + '@' + G.theme);
  guard();
  const minion = A.spawnEnemy('ganger', -1);
  __PL()[0].hp = 10;
  G.slow = 0;
  drop(b);
  if (b.kind === 'rook') drop(b); // the crane came down; now the man
  steps(4);
  if (n === 0) {
    ok(minion.state === 'dead', "a boss's people go down with them");
    ok(__PL()[0].hp > 10, 'and the crew is patched up');
    ok(G.rush.splits.length === 1, 'the split is taken');
    const s = G.rush.t;
    steps(40);
    ok(G.rush.t === s, 'the clock stops between bosses');
  }
}
ok(
  seen.join() === A.RUSH.map((k, i) => k + '@' + i).join(),
  'all seven in order, each on their own street: ' + seen.join(' ')
);
for (let i = 0; i < 400 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'rushover' && G.rushres.win && G.rushres.best, 'seven down: it is over, and a best time');
const best = A.store.load('cs_rush').best['1'];
ok(best && best.t === G.rushres.t && best.splits.length === 7, 'the time and its splits are kept');
ok(!!L().feats.rush, 'the feat is earned');
ok(/all seven bosses in/.test(A.shareLine()), 'and there is a line to share');
click('rushagain');
ok(A.rushOn() && G.rush.ref && G.rush.ref.length === 7, 'the next run races the best splits');
for (let i = 0; i < 200 && !boss(); i++) step(1);
G.rush.t = best.splits[0] + 600;
guard();
ok(/\+/.test(A.arenaLines().l2), 'behind the best split, the HUD says by how much');
for (const p of __PL()) p.lives = 0;
__PL()[0].inv = 0;
__PL()[0].hp = 0;
A.kill(__PL()[0], 1, {});
for (let i = 0; i < 400 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'rushover' && !G.rushres.win && /Gutter King/.test(els.ov._h), 'out of lives ends it, by name');
ok(A.store.load('cs_rush').best['1'].t === best.t, 'and leaves the best time alone');
click('rushpick');
click('diff:2');
ok(/No time on/.test(els.ov._h), 'each difficulty keeps its own time');
click('rush2');
ok(A.rushOn() && G.coop && !G.rush.ref && A.rushKey() === '2c', 'co-op keeps its own too');
A.store.set('cs_rush', {
  best: { 1: 'x', '9z': { t: 1, splits: [] }, 0: { t: 50, splits: [1, 2, 3, 4, 5, 6, 50] } },
  runs: 'q'
});
ok(Object.keys(A.rushBests()).join() === '0', 'a damaged record is ignored, not trusted');

/* ---------- night shift ---------- */
ok(
  A.NIGHT.length === 8 && A.NIGHT.every(h => h.pool.every(k => A.DEF[k]) && (!h.boss || A.DEF[h.boss].boss)),
  'eight hours, every foe in them real'
);
click('nightpick');
ok(/until dawn/.test(els.ov._h), 'the shift has its own screen');
click('diff:1');
click('night1');
ok(A.shiftOn() && !A.rushOn() && G.mode === 'play', 'the shift starts, with nothing left of the boss rush');
ok(A.nightClock(G.night) === '10:00 PM', 'at ten');
ok(A.curS().len > A.curS().waves.length + 480 * 2, 'on a street longer than the screen');
const P = () => __PL()[0];
const cam0 = G.camX;
P().x = A.curS().len - 40;
steps(120);
ok(G.camX > cam0 + 100, 'the camera follows right');
P().x = 40;
for (let i = 0; i < 200; i++) {
  guard();
  P().x = Math.max(40, G.camX + 12);
  step(1);
}
ok(G.camX < 60, 'and back left');
guard();
for (let i = 0; i < 900; i++) {
  guard();
  step(1);
}
const foes = () => G.ents.filter(e => e.team === 1 && e.state !== 'dead' && !e.d.passive);
ok(foes().length >= 2 && foes().length <= 3, 'trouble keeps coming, but never more than the hour allows');
const toHour = h => {
  G.night.t = h * A.HOUR - 1;
  G.slow = G.stop = 0;
  step(1);
};
const s0 = G.score;
toHour(2);
ok(G.night.h === 2 && G.score > s0, 'midnight: an hour survived pays');
for (let i = 0; i < 90 && G.mode === 'play'; i++) {
  guard();
  step(1);
}
ok(G.mode === 'perk' && /12:0\d AM/.test(els.ov._h), 'and brings a perk');
click('perk:' + G.perks[0]);
ok(G.mode === 'play' && A.shiftOn() && G.night.h === 2, 'taking it goes back to the same shift');
G.ents = G.ents.filter(e => e.kind === 'player');
toHour(5);
ok(G.night.light && A.NIGHT[5].sweep, 'three o’clock: the searchlight is up');
guard();
G.night.light.x = P().x;
G.night.light.y = P().y;
P().z = 0;
step(1);
ok(G.night.light.hot > 0, 'stand in it and you are spotted');
G.ents = G.ents.filter(e => e.kind === 'player');
let most = 0;
for (let i = 0; i < 700; i++) {
  guard();
  G.night.light.hot = 100;
  step(1);
  most = Math.max(most, foes().length);
}
ok(most > A.NIGHT[5].n, `and more of them come (${most})`);
ok(
  G.ents.some(e => e.kind === 'cop'),
  'they are the police'
);
toHour(6);
ok(!G.night.light, 'by four the helicopter has gone');
toHour(7);
ok(boss() && boss().kind === 'blade', 'last call brings Razor Mei');
ok(A.nightDawnK(G.night) === 0, 'still dark at five');
G.night.t = 8 * A.HOUR - 1;
if (G.mode === 'perk') click('perk:' + G.perks[0]);
guard();
G.slow = G.stop = 0;
step(1);
ok(G.night.dawn > 0 && !foes().length, 'six o’clock: whoever is left is done');
ok(A.nightDawnK(G.night) === 1 && A.nightClock(G.night) === '6:00 AM', 'and the sky has turned');
for (let i = 0; i < 1500 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'nightover' && G.nightres.win && L().feats.dawn, 'held until dawn');
const nb = A.store.load('cs_night');
ok(nb.best.dawn && nb.best.score === G.score && nb.dawns === 1, 'the shift is on record');
click('nightagain');
toHour(1);
P().lives = 0;
P().inv = 0;
P().hp = 0;
A.kill(P(), 1, {});
for (let i = 0; i < 400 && G.mode === 'play'; i++) step(1);
ok(
  G.mode === 'nightover' && !G.nightres.win && /^11:/.test(G.nightres.clock),
  'falling ends the shift on the clock'
);
ok(A.store.load('cs_night').best.score === nb.best.score, 'a worse shift leaves the best alone');
click('modes');
ok(/Held until dawn/.test(els.ov._h), 'the modes screen says so');

/* ---------- and the Arena is still the Arena ---------- */
click('arenapick');
click('arena1');
ok(!G.rush && !G.night && __PL()[0].lvl === 3, 'an Arena run starts clean');
for (let i = 0; i < 200 && !G.awave; i++) step(1);
ok(
  G.awave === 1 && A.arenaLines().l1 === 'WAVE 1' && A.curS().name === A.STAGES[0].name,
  'with waves on the first street'
);
click('quit');
console.log(pass + ' checks passed');
