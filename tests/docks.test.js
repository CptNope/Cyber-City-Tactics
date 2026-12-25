/* The Kagemori Docks (district 7): its place in the campaign, crane loads that crush both sides, forklifts and
 * their drivers, Rook's crane from hook to wreck to brawler, the ending, and old saves. */
require('./harness');
const A = __api,
  G = __G,
  PARTY = __PARTY;
let pass = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (c) pass++;
};
const S = A.STAGES[6];
const P = () => __PL()[0];
const foes = () => G.ents.filter(e => e.team === 1 && e.state !== 'dead' && !e.d.passive);
const only = () => (G.ents = G.ents.filter(e => e.kind === 'player'));
const enter = () => {
  A.newRun(false, true);
  P().lvl = 12;
  A.refresh(P());
  P().hp = P().maxHp;
  A.startStage(6);
  G.fade = 0;
  only();
  G.waveLive = true;
  G.lock = G.camX = 0;
  P().x = 200;
  P().y = 215;
  P().inv = 0;
};

/* ---------- its place ---------- */
ok(S && S.name === 'Kagemori Docks' && A.STAGES.length === 7, 'the Docks are the seventh and last district');
ok(A.CONTRACTS.length === 7 && A.CUTS.open.length === 7, 'with a contract and an opening scene');
ok(
  S.waves.every(w => w.spawn.every(k => A.DEF[k.replace('!', '')])) &&
    S.waves[S.waves.length - 1].spawn[0] === 'crane',
  'every foe in it is real, and the crane is last'
);
const lifts = S.waves.reduce((t, w) => t + w.spawn.filter(k => k === 'forklift').length, 0);
ok(lifts === A.CONTRACTS[6].need, 'the contract asks for as many forklifts as there are');
ok(!!A.CUTS.boss.crane && !!A.EPITHET.crane && !!A.EPITHET.rook, 'Rook has his lines and both his cards');
ok(
  JSON.stringify(A.STAGES.slice(0, 6).map(s => s.name)) ===
    JSON.stringify([
      'Rustline Barrens',
      'Neon Market',
      'Undercity Tunnels',
      'Undercity Market',
      'Kagemori Arcology',
      'Kagemori Host'
    ]),
  'the first six districts are where old saves expect them'
);

/* ---------- crane loads ---------- */
enter();
ok(A.docksOn(), 'the docks are on');
only();
const g1 = A.spawnEnemy('docker', 1);
g1.x = 260;
g1.y = 215;
g1.elite = null;
g1.hp = g1.maxHp = 200;
g1.inv = 0;
G.load = { x: 260, y: 215, t: 0, c: 0 };
P().x = 60;
for (let i = 0; i < A.LOAD.warn - 1; i++) {
  g1.x = 260;
  g1.y = 215;
  g1.cool = 99;
  P().x = 60;
  step(1);
}
ok(g1.hp === 200, 'a load gives plenty of warning');
step(2);
ok(g1.hp < 200 * 0.7, 'and then flattens a foe under it');
ok(A.LEG.feats.crush, 'which is a feat');
P().x = 260;
P().y = 215;
P().z = 0;
A.setS(P(), 'idle');
P().inv = 0;
const h0 = P().hp;
A.dockCrush(260, 215, 40, 16, 9999);
ok(P().hp < h0 && P().hp >= h0 - P().maxHp * 0.45, 'it hits runners too, but never for more than two fifths');
P().hp = P().maxHp;
for (let i = 0; i < 200 && G.load; i++) step(1);
ok(!G.load, 'then it is hoisted away');
let came = 0;
for (let i = 0; i < 900 && !came; i++) {
  P().hp = P().maxHp;
  step(1);
  if (G.load) came = 1;
}
ok(came, 'and another comes while the fight goes on');

/* ---------- forklifts ---------- */
enter();
PARTY.contract = {
  idx: 6,
  title: 'Dead freight',
  key: 'forklift',
  need: 3,
  count: 0,
  done: false,
  failed: false
};
const f = A.spawnEnemy('forklift', 1);
f.elite = null;
f.x = 420;
f.y = 215;
let horn = 0,
  ram = 0,
  stall = 0,
  hit = 0;
for (let i = 0; i < 1500 && !stall; i++) {
  P().x = 200;
  P().y = 215;
  P().inv = 0;
  const hp = P().hp;
  step(1);
  if (f.fs === 'horn' && !horn) horn = i;
  if (f.fs === 'ram' && !ram) ram = i;
  if (f.fs === 'ram' && P().hp < hp) hit = 1;
  P().hp = P().maxHp;
  if (f.fs === 'stall') stall = i;
}
ok(horn && ram - horn >= 25, 'a forklift sounds its horn before it rams');
ok(hit, 'and runs down whoever stays in its lane');
ok(stall, 'then stalls at the end of its run');
A.setS(P(), 'idle');
P().z = 0;
f.fs = 'horn';
f.ft = 30;
f.x = 380;
f.y = 215;
f.face = -1;
const gang = A.spawnEnemy('ganger', 1);
gang.elite = null;
gang.hp = gang.maxHp = 100;
let safe = true;
for (let i = 0; i < 90; i++) {
  P().x = 200;
  P().y = 245; // out of its lane
  gang.x = 300;
  gang.y = 215;
  gang.cool = 99;
  P().inv = 0;
  const hp = P().hp;
  step(1);
  if (P().hp < hp) safe = false;
}
ok(safe, 'a step to the side is all it takes');
ok(gang.hp < 100, 'its own side had better move too');
const st0 = f.state;
A.hurt(f, 5, 1, { src: P(), kd: true });
ok(f.state !== 'down' && st0 !== 'down', 'a forklift never falls over');
only();
G.ents.push(f);
f.hp = 1;
A.hurt(f, 50, 1, { src: P() });
ok(
  f.state === 'dead' && foes().some(e => e.kind === 'docker' && Math.abs(e.x - f.x) < 60),
  'wreck it and the driver jumps off fighting'
);
ok(PARTY.contract && PARTY.contract.count === 1, 'and the contract counts it once');

/* ---------- Rook ---------- */
enter();
G.wave = S.waves.length - 1;
const r = A.spawnEnemy('crane', 1);
r.x = 300;
r.y = 215;
step(3);
ok(r.d.crane && r.z > 60, 'the hook rides high');
const strikeAt = () => {
  const hp = r.hp;
  P().x = r.x - 14;
  P().y = r.y;
  P().z = 0;
  P().face = 1;
  A.strike(P(), 40, 40, { src: P(), melee: true });
  return hp - r.hp;
};
ok(strikeAt() === 0, 'out of reach of a punch');
let aimed = 0,
  down = 0;
for (let i = 0; i < 4000 && !down; i++) {
  P().hp = P().maxHp;
  P().inv = 99;
  P().x = 300;
  P().y = 215;
  r.crewT = G.t + 999;
  step(1);
  if (r.cs === 'aim' && !aimed) aimed = i;
  if (r.cs === 'stuck') down = i;
}
ok(aimed && down - aimed >= 42, 'it hangs over its spot before it drops');
ok(r.z === 0, 'the hook is in the ground');
const d1 = strikeAt();
ok(d1 > 20, 'and can be hit there: ' + d1);
r.hp = r.maxHp;
let back = 0;
for (let i = 0; i < 400 && !back; i++) {
  P().hp = P().maxHp;
  P().inv = 99;
  step(1);
  if (r.cs === 'hunt') back = 1;
}
ok(back && r.z > 50, 'until he hauls it back up');
let sweeps = 0,
  drops = 0,
  was = r.cs;
for (let i = 0; i < 14000; i++) {
  P().hp = P().maxHp;
  P().inv = 99;
  P().x = i % 600 < 300 ? 110 : 370;
  P().y = 215;
  r.crewT = G.t + 999;
  r.hp = r.maxHp;
  step(1);
  if (r.cs !== was) {
    if (r.cs === 'sweep') sweeps++;
    if (r.cs === 'fall') drops++;
    was = r.cs;
  }
}
ok(
  drops > sweeps * 0.7 && sweeps > 4,
  `he mixes drops (${drops}) and sweeps (${sweeps}), against a runner who keeps moving`
);
r.cs = 'wind';
r.ct = 0;
r.dir = 1;
only();
G.ents.push(r);
let swept = 0;
for (let i = 0; i < 400 && r.cs !== 'rise'; i++) {
  P().x = 240;
  P().inv = 0;
  P().z = 0;
  const hp = P().hp;
  if (r.cs === 'sweep') P().y = r.y;
  step(1);
  if (P().hp < hp) swept++;
  P().hp = P().maxHp;
  if (P().state === 'down') A.setS(P(), 'idle');
}
ok(swept === 1, 'a sweep catches a runner in its lane, once');
r.hp = r.maxHp * 0.8;
r.crewT = 0;
r.cs = 'hunt';
r.cool = 1;
only();
G.ents.push(r);
for (let i = 0; i < 200 && !foes().some(e => e.kind === 'docker'); i++) {
  P().hp = P().maxHp;
  P().inv = 99;
  step(1);
}
ok(foes().filter(e => e.kind === 'docker').length === 2, 'hurt, he sends down a night crew');
// one enormous hit
const mx = r.maxHp;
A.hurt(r, 1e6, 1, { src: P() });
ok(
  r.kind === 'rook' && r.d === A.DEF.rook && r.state !== 'dead' && r.hp > mx * 0.3,
  'no hit is big enough to skip the man'
);
ok(
  G.ents.filter(e => e.d && e.d.boss).length === 1 && r.maxHp === mx,
  'one boss, one health bar, all the way through'
);
ok(!!G.wreck, 'the crane is a wreck on the deck');
for (let i = 0; i < 200; i++) {
  P().hp = P().maxHp;
  P().inv = 99;
  step(1);
}
ok(
  r.z === 0 && ['idle', 'walk', 'windup', 'charge', 'slam'].includes(r.state),
  'and he comes at you on foot'
);
r.inv = 0;
A.kill(r, 1, { src: P() });
ok(r.state === 'dead' && A.LEG.feats.b_rook, 'beaten: Man Overboard');
ok(A.coatOpen('hivis'), 'and his crew’s hi-vis is yours to wear');

/* ---------- the end of the campaign ---------- */
enter();
PARTY.contract = { idx: 6, title: 'Dead freight', key: 'forklift', need: 3, count: 3, done: true };
delete A.LEG.feats.win;
A.stageClear();
for (let i = 0; i < 300 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'win' && A.LEG.feats.win, 'clearing the Docks finishes the campaign');
ok(/Kagemori Maru/.test(els.ov._h), 'and the ending knows about the ship');
enter();
G.stage = 5;
A.stageClear();
for (let i = 0; i < 300 && G.mode === 'play'; i++) step(1);
ok(G.mode === 'den', 'clearing the Host now leads back to the Den');
A.openNPC('juno');
ok(/Kagemori Docks/.test(els.ov._h), 'where Juno has one more job');
console.log(pass + ' checks passed');
