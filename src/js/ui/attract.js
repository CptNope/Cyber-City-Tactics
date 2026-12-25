/* Cyber City Tactics · src/js/ui/attract.js
 * The fight behind the title screen: two runners against the Barrens, on a loop.
 * It is choreographed, not simulated: nothing here earns karma, saves, makes a sound or can be lost.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= title attract ================= */
const DEMO_X = 640, // where on the street they fight
  DEMO_LOOP = 460; // steps before it all starts over
// how far across the screen the fight sits: right of the menu on a wide screen, in the middle on a tall one
const demoAt = () => (W / VH > 1.15 ? 0.64 : 0.5);
const demoZoom = () => (demoAt() > 0.5 ? 1.5 : 2.1); // a phone held upright gets them bigger
function attract() {
  G.challenge = null;
  G.heist = null;
  G.rngW = G.rngP = null;
  PL = [newRunner(0)];
  G.coop = false;
  G.den = false;
  G.arena = false;
  G.training = false;
  G.world = false;
  G.dun = null;
  G.wd = null;
  G.ng = 0;
  resetWorld();
  G.stage = 0;
  G.bg = genBg(STAGES[0], 1000);
  const put = (e, x, y, face) => {
      Object.assign(e, { x: DEMO_X + x, y, z: 0, face, hx: DEMO_X + x, hy: y, hf: face, vx: 0, vz: 0 });
      setS(e, 'idle');
      return e;
    },
    foe = (k, x, y) => {
      const e = spawnEnemy(k, 1);
      e.elite = null;
      return put(e, x, y, -1);
    },
    // the second runner is only part of the picture: the party stays a party of one
    jinx = newRunner(1);
  G.ents.push(put(PL[0], -34, 224, 1), put(jinx, -78, 244, 1));
  G.demo = {
    t: 0,
    a: PL[0],
    b: jinx,
    f: [foe('ganger', 32, 224), foe('orc', 82, 214), foe('ganger', 60, 246)]
  };
  G.shake = 0;
  makeRain(true);
  demoCam();
}
function demoCam() {
  G.camX = DEMO_X - W * demoAt() + (RM ? 0 : Math.sin(G.t * 0.004) * 8);
}
// a blow lands: the foe reels, or (big) leaves the ground
function demoHit(e, big, dir, col) {
  setS(e, big ? 'down' : 'hurt');
  e.vx = dir * (big ? 2.5 : 0.7);
  e.vz = big ? 4.4 : 0;
  if (big) e.z = 2;
  e.flash = 4;
  fxSpark(e.x - dir * 8, e.y, 32, col || '#ffc63d', big);
  burst(e.x - dir * 6, e.y, 30, col || '#ffc63d', big ? 12 : 5);
  if (big) {
    G.punch = 0.9;
    G.punchX = e.x;
    G.punchY = e.y;
    G.kick = dir * 3;
  }
}
const demoWalk = (e, x, v) => {
  const d = x - e.x;
  if (Math.abs(d) <= v) {
    e.x = x;
    if (e.state === 'walk') setS(e, 'idle');
    return true;
  }
  if (e.state !== 'walk') setS(e, 'walk');
  e.walk += 0.4;
  e.face = Math.sign(d);
  e.x += Math.sign(d) * v;
  return false;
};
function demoScript(D) {
  const { a, b, f } = D,
    [g, o, h] = f,
    t = D.t,
    at = (n, fn) => t === n && fn();
  // Vex: jab, jab, uppercut, then a kick for the orc behind him
  at(30, () => setS(g, 'windup'));
  at(38, () => setS(a, 'punch'));
  at(44, () => demoHit(g, false, 1));
  at(54, () => setS(a, 'punch'));
  at(60, () => demoHit(g, false, 1));
  at(72, () => setS(a, 'upper'));
  at(80, () => demoHit(g, true, 1));
  if (t > 84 && t < 128) demoWalk(o, a.hx + 40, 1.3);
  at(128, () => {
    o.face = -1;
    setS(o, 'windup');
  });
  at(136, () => setS(a, 'kick'));
  at(143, () => demoHit(o, false, 1));
  at(158, () => setS(a, 'upper'));
  at(166, () => demoHit(o, true, 1, '#ff3d8b'));
  // Jinx keeps the third one busy, then burns the lot
  if (t > 20 && t < 60) demoWalk(b, b.hx + 58, 1.6);
  at(64, () => setS(b, 'kick'));
  at(71, () => demoHit(h, false, 1));
  at(92, () => setS(b, 'punch'));
  at(98, () => demoHit(h, false, 1));
  at(116, () => setS(b, 'upper'));
  at(124, () => demoHit(h, true, 1));
  if (t > 170 && t < 214) {
    if (demoWalk(b, b.hx + 14, 1.5)) b.face = 1;
  }
  if (t === 252 || t === 268 || t === 284) {
    setS(a, 'shoot');
    G.projs.push({ k: 'bullet', team: 0, gk: 'pistol', x: a.x + 18, y: a.y, z: 30, vx: 6.6, life: 14 });
  }
  at(259, () => demoHit(o, false, 1, '#ffe7a0'));
  at(275, () => demoHit(o, false, 1, '#ffe7a0'));
  at(291, () => demoHit(o, true, 1, '#ffe7a0'));
  at(300, () => setS(b, 'cast'));
  at(310, () => G.projs.push({ k: 'fire', team: 0, x: b.x + 14, y: b.y, z: 28, vx: 4.6, dmg: 1, life: 24 }));
  at(333, () => {
    demoHit(h, true, 1, '#ff8a3d');
    demoHit(g, true, 1, '#ff8a3d');
    G.fx.push({ k: 'ring', x: h.x, y: h.y, z: 6, c: '#ff8a3d', life: 16, max: 16, r: 20 });
    burst(h.x, h.y, 20, '#ff8a3d', 22);
  });
  // everyone back to their marks, ready to go again
  if (t > 178 && t < 250) for (const e of [g, o, h]) demoBack(e);
  if (t > 385) for (const e of [a, b, g, o, h]) demoBack(e);
}
function demoBack(e) {
  if (e.state === 'down' || e.state === 'hurt' || e.z > 0) return;
  if (demoWalk(e, e.hx, 1.7)) e.face = e.hf;
}
const DEMO_LEN = { punch: 15, upper: 24, kick: 18, shoot: 12, cast: 24, hurt: 16, windup: 20, down: 62 };
function attractStep() {
  G.t++;
  const D = G.demo;
  for (const r of G.rain) {
    r.y += r.s;
    r.x -= 1.2;
    if (r.y > H) {
      r.y = -10;
      r.x = rand(0, W + 40);
    }
  }
  demoCam();
  if (!D) return;
  for (const e of G.ents) e.t++;
  if (RM) return; // reduced motion: they stand off, breathing
  D.t = (D.t + 1) % DEMO_LOOP;
  demoScript(D);
  for (const e of G.ents) {
    if (e.flash > 0) e.flash--;
    if (e.z > 0 || e.vz > 0) {
      e.vz -= 0.24;
      e.z = Math.max(0, e.z + e.vz);
      if (e.z === 0) e.vz = 0;
    }
    if (e.vx) {
      e.x = Math.min(e.x + e.vx, DEMO_X + (W * (1 - demoAt())) / demoZoom() - 12);
      e.vx *= e.z > 0 ? 0.985 : 0.8;
      if (Math.abs(e.vx) < 0.05) e.vx = 0;
    }
    if (DEMO_LEN[e.state] && e.t > DEMO_LEN[e.state] && e.z === 0) setS(e, 'idle');
  }
  for (const q of G.projs) {
    q.x += q.vx;
    q.life--;
  }
  for (const q of G.parts) {
    q.x += q.vx;
    q.z += q.vz;
    q.vz -= 0.15;
    q.life--;
  }
  for (const x of G.fx) x.life--;
  G.projs = G.projs.filter(q => q.life > 0);
  G.parts = G.parts.filter(q => q.life > 0);
  G.fx = G.fx.filter(x => x.life > 0);
  G.kick = Math.abs(G.kick || 0) < 0.05 ? 0 : G.kick * 0.7;
  G.punch = (G.punch || 0) < 0.01 ? 0 : G.punch * 0.88;
}
