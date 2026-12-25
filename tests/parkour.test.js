/* The rooftop chase: every course can be run, jumping, sliding, climbing, wires, falling, flow, the courier, the
 * three tackles, the drones, the results, and that the street is left as it was. */
'use strict';
require('./harness');
const A = __api,
  G = __G;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
A.prefs.tips = false;
const { PK, PARK_JOBS, BOX, SIGN } = A;
const P = () => __PL()[0];
const start = (id, co) => {
  click('park:' + (id || 'market') + ':' + (co ? 2 : 1));
  return G.park;
};
const roofOf = x => A.parkRoof(x);
const put = (x, o) => {
  const p = P(),
    r = roofOf(x);
  Object.assign(p, { x, z: r ? r.h : 60, inv: 0, state: 'walk' });
  Object.assign(
    p.pk,
    { v: PK.run, g: !!r, vz: 0, flow: 0, slide: 0, trip: 0, fall: 0, lunge: 0, climb: 0, zip: 0, coy: 0 },
    o
  );
  G.camX = Math.max(0, x - 140);
  return p;
};
// keep the courier out of the way of a test about something else
const away = () => Object.assign(A.courierOf(), { x: P().x + 340, inv: 999 });

/* ---------- the courses ---------- */
const jobs = Object.keys(PARK_JOBS);
let tight = 1e9,
  widest = 0,
  zips = 0,
  short = 1e9;
for (const id of jobs)
  for (let s = 1; s <= 150; s++) {
    const c = A.parkCourse(PARK_JOBS[id], s * 7919);
    c.roofs.forEach((r, i) => {
      const n = c.roofs[i + 1];
      if (n && !c.zips.some(z => Math.abs(z.x0 - (r.x + r.w)) < 40))
        widest = Math.max(widest, n.x - r.x - r.w);
    });
    const xs = c.things.map(t => t.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) tight = Math.min(tight, xs[i] - xs[i - 1]);
    for (const t of c.things) {
      const r = c.roofs.find(q => t.x >= q.x && t.x <= q.x + q.w);
      short = Math.min(short, r ? Math.min(t.x - r.x, r.x + r.w - t.x) : -1);
    }
    zips += c.zips.length;
  }
const air = (2 * PK.jump) / PK.g;
ok(
  widest < air * PK.run,
  `300 courses: the widest gap (${Math.round(widest)}) is inside a slow jump (${Math.round(air * PK.run)})`
);
ok(tight > air * (PK.run + PK.flow * PK.max), `nothing sits where a flat-out jump lands (${tight} apart)`);
ok(short > 150, 'and every obstacle stands on a roof, well clear of its edges');
ok(zips > 100, zips + ' wires between them');
const a1 = JSON.stringify(A.parkCourse(PARK_JOBS.market, 5));
ok(a1 === JSON.stringify(A.parkCourse(PARK_JOBS.market, 5)), 'a seed always makes the same course');

// someone who presses the right thing every time gets to the end of any of them
let clean = 0,
  fell = 0,
  runs = 0;
for (const id of jobs)
  for (let i = 0; i < 6; i++) {
    const K = start(id);
    runs++;
    let cd = 0;
    for (let n = 0; n < 6000 && P().x < K.goal - 200 && G.mode === 'play'; n++) {
      const c = A.courierOf();
      Object.assign(c, { x: Math.min(K.goal - 60, P().x + 900), z: 200, inv: 999 });
      Object.assign(c.pk, { v: 0, g: false, vz: 0, fall: 0, climb: 0, zip: 0 });
      K.dropT = 999;
      K.zapT = 999;
      const act = A.parkBrain(P());
      cd--;
      if (act && cd <= 0) {
        tap(act === 'jump' ? 'Space' : 'KeyO');
        cd = 4;
      }
      step(1);
    }
    if (P().x >= K.goal - 200) clean++;
    fell += K.falls + K.trips;
  }
ok(clean === runs && !fell, `${runs} live courses run end to end without a trip or a fall`);

/* ---------- moves ---------- */
let K = start('market');
ok(G.mode === 'play' && A.curS().name === 'Rooftop Run' && P().pk && A.courierOf(), 'the chase starts');
ok(P().z === roofOf(P().x).h, 'on a roof, not the street');
const x0 = P().x;
step(30);
ok(P().x > x0 + 60, 'you run by yourself');
const box = K.things.find(o => o.k === 'box'),
  sign = K.things.find(o => o.k === 'sign');
away();
let p = put(box.x - 70);
step(30);
ok(K.trips === 1 && p.pk.flow === 0, 'run into a box and you trip');
box.by = null;
p = put(box.x - 62);
away();
tap('Space');
step(34);
ok(K.trips === 1 && p.pk.flow > 0, 'jump it and you gain flow');
p = put(sign.x - 60);
away();
step(26);
ok(K.trips === 2, 'a sign catches anyone standing');
p = put(sign.x - 60);
away();
tap('KeyO');
step(2);
ok(p.state === 'slide', 'DODGE slides');
step(26);
ok(K.trips === 2 && p.x > sign.x + 10, 'and a slide goes under');
const hp = p.hp;
ok(hp < p.maxHp && hp > 0, 'tripping hurts, a little');
box.by = null;
p = put(box.x - 70, { flow: 5 });
away();
step(30);
ok(K.trips === 3 && p.pk.flow === 3, 'and costs some of your flow, not all of it');

// a gap, from the last step
const r0 = K.roofs.find((r, i) => i && K.roofs[i + 1] && !K.zips.some(z => Math.abs(z.x0 - r.x - r.w) < 40)),
  r1 = K.roofs[K.roofs.indexOf(r0) + 1];
r1.h = r0.h;
p = put(r0.x + r0.w - 16);
away();
tap('Space');
step(2);
ok(!p.pk.g && p.z > r0.h, 'off the edge');
step(46);
ok(K.falls === 0 && p.x > r1.x && p.z === r1.h, 'and down on the next roof');
ok(p.pk.flow >= 1, 'a jump from the very edge is worth a whole point');
p = put(r0.x + r0.w - 3);
away();
step(4);
ok(!roofOf(p.x) && !p.pk.g, 'run off without jumping');
tap('Space');
step(1);
ok(p.pk.vz > 3, 'and a moment’s grace still lets you');
r1.h = r0.h + 14; // too high to catch hold of on the way down
p = put(r0.x + r0.w - 4);
away();
const h0 = p.hp;
step(95);
ok(
  K.falls === 1 && p.hp < h0 && p.x >= r1.x && !p.pk.fall,
  'miss it and you’re hauled up on the far side, hurt'
);
// a wall you can reach
r1.h = r0.h + 40;
p = put(r1.x - 8, { g: false, vz: -1, v: 4, leapt: 2 });
p.z = r1.h - 30;
away();
step(24);
ok(p.z === r1.h && p.x > r1.x && K.falls === 1 && !p.pk.leapt, 'a ledge within reach is climbed');
p = put(r1.x - 8, { g: false, vz: -1, v: 4 });
p.z = r1.h - PK.climb - 12;
away();
step(4);
ok(p.pk.fall > 0 && K.falls === 2, 'one that isn’t, isn’t');
// a wire
K = start('market');
while (!K.zips.length) K = start('market');
const z = K.zips[0];
p = put(z.x0 - 10);
away();
step(30);
ok(p.pk.zip === 1, 'a wire is caught by running off the edge under it');
const zz = p.z;
step(30);
ok(p.z < zz && !K.falls, 'and carries you down');
for (let i = 0; i < 90 && p.x < z.x1 + 30; i++) {
  away();
  step(1);
}
ok(p.x > z.x1 && p.z === roofOf(p.x).h && !K.falls && p.pk.flow >= 1, 'to the next roof, with flow');

/* ---------- speed ---------- */
ok(A.parkTop({ pk: { flow: 0 } }) < PARK_JOBS.market.pace, 'with no flow the courier is faster');
ok(A.parkTop({ pk: { flow: PK.max } }) > PARK_JOBS.spire.pace + 0.5, 'with all of it, nobody is');

/* ---------- the courier ---------- */
K = start('market');
const flat = K.roofs[0];
const beside = d => {
  const c = A.courierOf();
  p = put(flat.x + 900, { flow: 5, v: 4.6 });
  Object.assign(c, { x: p.x + d, z: flat.h, inv: 0 });
  Object.assign(c.pk, { g: true, v: 3.8, slide: 0, trip: 0, burst: 0, fall: 0, zip: 0, climb: 0 });
  K.things = [];
  return c;
};
let c = beside(200);
tap('KeyJ');
step(16);
ok(c.hp === PK.tags, 'a dive from too far away gets nothing');
c = beside(40);
tap('KeyJ');
step(16);
ok(c.hp === PK.tags - 1, 'close enough, it’s a tackle');
ok(c.inv > 0 && c.pk.burst > 0, 'and they break away');
step(40);
ok(c.x - p.x > 60, 'with a new lead: ' + Math.round(c.x - p.x));
c = beside(40);
c.pk.v = 1.5;
for (let i = 0; i < 50; i++) {
  c.pk.slow = 9;
  step(1);
}
ok(p.x <= c.x && c.x - p.x < 30, 'catch them slow and you’re on their heels, not past them');
c = beside(200);
K.things = [{ k: 'box', x: c.x + 60, slip: true }];
step(30);
ok(c.pk.trip > 0 && c.hp === PK.tags - 1, 'the courier stumbles now and then too');
c = beside(120);
const am = p.ammo;
tap('KeyU');
step(2);
ok(
  c.pk.slow > 0 && p.ammo === am - 1 && c.hp === PK.tags - 1,
  'a shot makes them duck; it doesn’t count as a tackle'
);
c = beside(40);
tap('KeyJ');
step(16);
c = beside(40);
tap('KeyJ');
step(16);
ok(K.done && K.win && c.state === 'down', 'the third one ends it');
for (let i = 0; i < 300 && G.mode === 'play'; i++) step(1);
const r = G.presult;
ok(G.mode === 'parkover' && r.win && r.tags === 3, 'caught');
ok(!K.falls, 'and nobody walks off the roof afterwards');
ok(r.pay >= PARK_JOBS.market.pay && r.take.creds === r.pay, 'paid ¥' + r.pay);
ok(A.LEG.feats.parkour && A.LEG.feats.cleanrun, 'both feats: caught, and without a trip or a fall');
ok(/Caught/.test(A.parkOverHtml()) && /Rooftop Run/.test(A.jobsHtml()), 'the results card and the board');
ok(A.parkRec().market.best === r.time && A.parkRec().market.clean, 'and the time is kept');

click('parkagain');
K = G.park;
Object.assign(A.courierOf(), { x: K.goal - 4 });
P().x = 300;
step(4);
ok(K.done && !K.win, 'let them reach their ride and they’re gone');
for (let i = 0; i < 300 && G.mode === 'play'; i++) step(1);
ok(/Got away/.test(A.parkOverHtml()) && !G.presult.win, 'and the card says so');

/* ---------- drones ---------- */
K = start('spire');
K.things = [];
p = put(500);
away();
K.zapT = 1;
step(2);
ok(K.zap && K.zap.x > p.x + 100, 'over the Arcology a drone marks the roof ahead');
const spot = K.zap;
p = put(spot.x);
away();
spot.t = 1;
step(1);
ok(K.trips === 1, 'stand in it and it hits you');
K.zap = { x: 700, h: K.roofs[0].h, t: 1 };
p = put(700, { g: false, vz: 3 });
p.z += 30;
away();
step(1);
ok(K.trips === 1, 'be in the air and it doesn’t');

/* ---------- co-op, side job, and leaving ---------- */
K = start('market', true);
const [one, two] = __PL();
ok(__PL().length === 2 && two.pk, 'two runners');
Object.assign(one, { x: 900 });
G.camX = 760;
two.x = 600;
step(2);
ok(two.x > 800 && !two.out, 'whoever falls behind is pulled up to the front');
ok(JSON.parse(A.netJson(G.park)).roofs.length === K.roofs.length, 'the course goes over the wire whole');
ok(
  A.CAMPAIGN_JOBS.some(j => j.kind === 'park') && A.JOB_KINDS.park.jobs()[A.CAMPAIGN_JOBS[5].id],
  'Juno has one as a side job'
);
click('quit');
ok(!G.park && A.airOf({ x: 50, z: 12 }) === 12, 'the title clears it, and the ground is the ground again');
A.newRun(false, true);
A.startStage(0);
step(60);
ok(!G.park && P().z === 0, 'a district is as flat as ever');
void BOX;
void SIGN;
