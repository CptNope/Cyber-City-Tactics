/* The Kagemori heist: three ways in, what each one changes in the vault, the bags and the alarm, the drive home
 * with the take in the car, and that none of it leaks into the ordinary jobs. */
'use strict';
require('./harness');
const A = __api,
  G = __G;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
A.prefs.tips = false;
const P = () => __PL()[0];
const foes = () => G.ents.filter(e => e.team === 1 && e.state !== 'dead' && !e.d.passive);
const heal = () =>
  __PL().forEach(p => {
    p.hp = p.maxHp;
    p.inv = 20;
  });
const put = (p, x, y) => Object.assign(p, { x, y, z: 0, vx: 0, vz: 0, state: 'idle' });
// the stage clears itself: every foe falls as it walks in
const sweep = n => {
  for (let i = 0; i < n && G.mode === 'play'; i++) {
    for (const e of foes()) A.kill(e, 1, { src: P() });
    heal();
    step(1);
  }
};
const load = (n, most = 9000) => {
  for (let i = 0; i < most && G.heist.bags < n && G.mode === 'play' && !G.heist.shut; i++) {
    put(P(), G.heist.x, A.LOADPAD.y);
    heal();
    step(1);
  }
};
const lift = () => {
  for (let i = 0; i < 400 && G.mode === 'play'; i++) {
    put(P(), A.liftX(), A.LIFTPAD.y);
    heal();
    step(1);
  }
};

/* ---------- the board and the plan ---------- */
click('jobs');
const html = A.jobsHtml();
ok(/The Kagemori heist/.test(html), 'the heist is on the Jobs board');
ok(!/drive:getaway|stealth:tower|flight:tower/.test(html), 'its stages are not listed as jobs of their own');
click('heistplan:1');
ok(G.mode === 'heistplan', 'planning it opens the tower');
ok(
  Object.keys(A.HEIST_WAYS).every(k => A.heistPlanHtml().includes('heistgo:' + k)),
  'with all three ways in'
);

/* ---------- the front door ---------- */
click('heistgo:front');
ok(G.mode === 'play' && A.heistRoom() === 'lobby' && A.curS().name === 'The Kagemori lobby', 'the lobby');
step(130);
ok(foes().length >= 3, 'security is waiting');
sweep(2000);
ok(G.mode === 'heistnext' && G.heist.step === 'vault', 'three waves later the way up is clear');
ok(G.heist.key && A.heistStars(G.heist) === 2, 'the keycard, and an alarm at 2');
ok(/keycard/.test(A.heistNextHtml()), 'the card between stages says so');
ok(A.PARTY.creds >= 120, 'the lobby pays into the job’s wallet');
click('heistnext');
ok(A.heistRoom() === 'vault' && G.heist.open, 'the keycard opens the vault without a lock');
ok(!G.exitOpen, 'the lift waits until there is something to leave with');

/* ---------- bags and the alarm ---------- */
let was = G.heist.alarm;
load(1);
ok(G.heist.bags === 1 && G.heist.val === A.bagWorth(0), 'standing on the square fills a bag');
ok(G.heist.alarm > was + 0.25, 'and brings the alarm up');
ok(G.exitOpen, 'now the lift is open');
P().state = 'punch';
put(P(), 200, 240);
const b0 = G.heist.load;
heal();
step(30);
ok(G.heist.load === b0, 'nobody at the vault, nothing loads');
ok(A.bagWorth(5) > A.bagWorth(1), 'later bags are worth more');
load(8);
ok(G.heist.bags >= 5, 'left alone you can take most of it: ' + G.heist.bags + ' bags');
ok(A.heistStars(G.heist) === 5 && G.heist.lockdown > 0, 'and by then the place is in lockdown');
for (let i = 0; i < 1000 && !G.heist.shut; i++) {
  put(P(), 240, 240);
  heal();
  step(1);
}
ok(G.heist.shut, 'the vault shuts at the end of the count');
const bn = G.heist.bags;
for (let i = 0; i < 300; i++) {
  put(P(), G.heist.x, A.LOADPAD.y);
  heal();
  step(1);
}
ok(G.heist.bags === bn && G.mode === 'play', 'and nothing more comes out of it');
const guards = foes().length;
ok(guards >= 3, 'the guards keep coming: ' + guards);
lift();
ok(G.mode === 'heistnext' && G.heist.step === 'drive', 'the lift takes you to the car');

/* ---------- the getaway ---------- */
const val = G.heist.val;
click('heistnext');
ok(G.drive && G.drive.id === 'getaway' && G.drive.cargo === 100, 'the drive starts with everything aboard');
ok(A.driveJob().pursuit > 1.4, 'and half of Kagemori behind: ' + A.driveJob().pursuit.toFixed(2));
ok(P().bk && P().bk.car, 'runner 1 is at the wheel');
A.cargoHit(P(), 30);
ok(G.drive.cargo < 100 && G.drive.cargo > 80, 'a hit costs some of the take: ' + G.drive.cargo + '% left');
G.drive.cargo = 80;
P().x = 99999;
G.camX = 99999;
for (let i = 0; i < 400 && G.mode === 'play'; i++) {
  heal();
  step(1);
}
const r = G.hresult;
ok(G.mode === 'heistover' && r.win, 'home');
ok(r.got === Math.round(val * (r.share / 100)) && r.share <= 80, 'paid for what arrived: ¥' + r.got);
ok(r.take.creds >= r.got + 120, 'with the lobby’s money on top');
ok(A.LEG.feats.heist && !A.LEG.feats.heist3, 'Inside Job, but not yet Every Door');
ok(A.heistRec().best === r.got && A.heistRec().ways.front === r.got, 'the haul is on record');
ok(/Got away/.test(A.heistOverHtml()), 'the results card');
A.store.set('cs_world', {
  v: 1,
  party: { creds: 100, stash: [] },
  runners: [{ arch: 'runner' }],
  wd: { level: 1, seed: 7 }
});
const had = A.store.load('cs_world').party.creds || 0;
const paid = r.take.creds;
click('jobbank:world');
ok(A.store.load('cs_world').party.creds === had + paid, 'the take banks to a save like any job');

/* ---------- through the vents ---------- */
click('heistagain');
click('heistgo:vents');
ok(G.stealth && G.stealth.id === 'tower' && P().drone, 'the vents: a drone in the tower');
P().hp = 7;
G.stealth.done = true;
G.stealth.win = true;
G.stealth.endT = 1;
G.salarm = 0;
step(3);
ok(G.mode === 'heistnext' && G.heist.code && G.heist.alarm === 0, 'unseen: the plans, and no alarm at all');
click('heistnext');
ok(!P().drone && P().hp >= P().maxHp * 0.69, 'back on your feet, patched up');
ok(!G.heist.open && G.heist.lockTier === 2, 'the lock is there, but easier');
for (let i = 0; i < 500; i++) step(1);
ok(!foes().length && G.heist.alarm === 0, 'nobody comes while it’s quiet');
put(P(), G.heist.x, A.LOADPAD.y);
step(1);
ok(A.heistCrackable(P()), 'the vault can be cracked from the square');
tap('KeyJ');
step(1);
ok(G.mode === 'hack' && G.hack.vault === G.heist, 'PUNCH starts the lock');
A.hackFail();
ok(
  G.mode === 'play' && !G.heist.open && G.heist.lockT > 0 && G.heist.alarm > 0,
  'a miss locks it and wakes them'
);
tap('KeyJ');
step(2);
ok(G.mode === 'play', 'and it stays locked for a moment');
G.heist.lockT = 0;
G.heist.alarm = 0;
P().state = 'idle';
step(1);
put(P(), G.heist.x, A.LOADPAD.y);
tap('KeyJ');
step(1);
A.hackWin();
ok(G.heist.open, 'cracked');
load(2);
ok(G.heist.alarm >= 1, 'the second bag wakes the floor');
G.heist.alarm = 1.2;
lift();
ok(G.mode === 'heistnext' && A.heistPursuit() < 0.8, 'leave early and the road is quieter');
click('heistnext');
G.drive.cargoLost = true;
A.driveEnd(false);
for (let i = 0; i < 200 && G.mode === 'play'; i++) step(1);
ok(
  G.mode === 'heistover' && !G.hresult.win && G.hresult.got === 0,
  'lose the lot on the road and there is no pay'
);

/* ---------- when it goes wrong ---------- */
click('heistagain');
click('heistgo:vents');
G.salarm = 3;
A.stealthEnd(false, 'LOCKDOWN');
for (let i = 0; i < 200 && G.mode === 'play'; i++) step(1);
ok(
  G.mode === 'heistnext' && A.heistStars(G.heist) === 3 && !G.heist.code,
  'a blown drone doesn’t end the job: you go up loud, with no plans'
);
click('heistnext');
for (const p of __PL()) {
  p.lives = 0;
  A.respawn(p);
}
for (let i = 0; i < 200 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'heistover' && !G.hresult.win, 'everyone down in the vault ends it');
ok(/Busted/.test(A.heistOverHtml()), 'busted');

click('heistagain');
click('heistgo:roof');
ok(G.flight && G.flight.id === 'tower', 'the roof: a VTOL');
G.flight.win = true;
A.roofStart();
ok(A.curS().name === 'The tower roof', 'and a fight on the pad');
G.flight.roof.over = true;
G.flight.roof.win = true;
G.flight.roof.endT = 1;
step(3);
ok(G.heist.near && A.heistStars(G.heist) === 1, 'alarm 1, and the car halfway home');
click('heistnext');
G.heist.shut = true;
G.heist.alarm = 5;
lift();
ok(G.mode === 'heistover' && !G.hresult.win, 'shut out with no bags, you can still walk away');

click('heistagain');
click('heistgo:roof');
A.heistStage({ win: true });
A.heistGo();
A.heistOpen();
load(8);
G.heist.bags = 8;
lift();
click('heistnext');
ok(A.driveJob().len < A.DRIVE_JOBS.getaway.len, 'the roof’s road home is shorter');
A.driveEnd(true);
for (let i = 0; i < 200 && G.mode === 'play'; i++) step(1);
ok(G.hresult.win && A.LEG.feats.heistall, 'all eight bags home: Nothing Left');
A.heistStart('vents');
A.heistStage({ win: true, alarm: 0 });
A.heistGo();
A.heistOpen();
load(1);
lift();
A.heistGo();
A.driveEnd(true);
for (let i = 0; i < 200 && G.mode === 'play'; i++) step(1);
ok(A.LEG.feats.heist3, 'all three ways in: Every Door');
ok(G.hresult.quiet, 'and a quiet one pays a bonus');

/* ---------- co-op, and leaving ---------- */
// online, a friend sees the host's vault: the whole job has to survive the trip as plain data
A.heistStart('front', true);
A.heistStage({ win: true });
A.heistGo();
load(1);
const copy = JSON.parse(A.netJson(G.heist));
ok(
  copy.bags === 1 && copy.x === G.heist.x && copy.S.name === A.curS().name,
  'the heist goes over the wire whole'
);
click('heistplan:2');
click('heistgo:front');
ok(__PL().length === 2 && G.coop, 'two runners');
__PL()[1].out = true;
A.heistStage({ win: true });
click('heistnext');
ok(!__PL()[1].out && G.ents.includes(__PL()[1]), 'a runner who fell is back for the next stage');
click('quit');
ok(!G.heist && G.mode === 'title', 'the title clears it');
click('drive:chase:1');
ok(
  !G.heist && G.drive.cargo === null && A.driveJob().len === A.DRIVE_JOBS.chase.len,
  'the ordinary chase is untouched'
);
click('heistplan:1');
click('heistgo:front');
click('drive:delivery:1');
ok(!G.heist && A.PARTY.creds === 0, 'and another job starts with its own crew and wallet');
A.cargoHit(P(), 12);
ok(G.drive.cargo === 88, 'the delivery’s cargo takes its full knock');
