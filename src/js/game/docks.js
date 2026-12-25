/* Cyber City Tactics · src/js/game/docks.js
 * The Kagemori Docks, the campaign's last district: what happens on the quay.
 *   crane loads  a container comes down where a shadow has been growing. It flattens whoever is under it,
 *                runners and foes alike, so it can be used. G.load is the one in the air (or on the ground)
 *   forklifts    line up on a runner from across the street, sound the horn, then ram everything in the lane.
 *                At the end of a run they stall for a moment. Wreck one and the driver jumps off fighting
 *   Rook         the harbormaster fights from the cab of his crane: the entity is the hook, out of reach until
 *                it comes down. It drops on whoever it has been hunting (then it's stuck, and everyone can hit
 *                it) or sweeps a whole lane. At just over half health the crane comes down and Rook climbs out:
 *                the same entity becomes a brawler, so there is one health bar and never a moment without a boss
 * The pictures are in render/docks.js (2D) and render/r3docks.js (3D).
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const DOCK_SHIP = 1480; // where the quay ends and the ship's deck begins
const LOAD = { warn: 84, sit: 178, up: 216, rx: 40, ry: 16 };
const HOOK_UP = 76; // how high the hook rides: over everyone's head, out of reach
const docksOn = () => !!(curS() || {}).docks;
const onFloor = e =>
  e.state !== 'dead' && !e.out && !(e.d && (e.d.fly || e.d.passive || e.d.crane)) && e.z < 4 && e.team < 2;
/** Something heavy lands at (x, y): everyone standing in the ellipse is hit. Foes lose a share of their health. */
function dockCrush(x, y, rx, ry, dmg, by) {
  let n = 0;
  for (const e of G.ents.slice()) {
    if (e === by || !onFloor(e)) continue;
    if (((e.x - x) / rx) ** 2 + ((e.y - y) / ry) ** 2 > 1) continue;
    const foe = e.team === 1,
      // a runner never loses more than two fifths of their health to one, however late in a run it is
      hit = foe
        ? Math.max(24, e.maxHp * (e.d && e.d.boss ? 0.08 : 0.4))
        : Math.min(dmg, (e.maxHp || 100) * 0.4);
    if (hurt(e, hit, e.x >= x ? 1 : -1, { kd: true, big: true, kb: 8, col: '#ffc63d', ax: x }) && foe) n++;
  }
  G.shake = Math.max(G.shake, 9);
  burst(x, y, 3, '#8a7a9a', 16);
  G.fx.push({ k: 'ring', x, y, z: 2, c: '#ffc63d', life: 20, max: 20, r: rx * 1.5 });
  sfx.boom();
  if (n) feat('crush');
  return n;
}
/** Once a step on the Docks: the crane over the quay brings a load down every so often while there's a fight. */
function docksTick() {
  const L = G.load;
  if (L) {
    L.t++;
    if (L.t < LOAD.warn && L.t % 21 === 1) sfx.click(); // the crane's reversing beep
    if (L.t === LOAD.warn) dockCrush(L.x, L.y, LOAD.rx, LOAD.ry, 26);
    if (L.t >= LOAD.up) G.load = null;
    return;
  }
  const fight = G.waveLive && !G.ents.some(e => e.d && e.d.boss && e.state !== 'dead');
  if (!fight) return;
  G.loadT = (G.loadT === undefined ? 260 : G.loadT) - 1;
  if (G.loadT > 0) return;
  G.loadT = ri(400, 620);
  const a = alive();
  if (!a.length) return;
  const p = pick(a);
  G.load = {
    x: clamp(p.x + rand(-24, 24), G.camX + 40, G.camX + W - 40),
    y: clamp(p.y + rand(-8, 8), FY0 + 14, FY1 - 6),
    t: 0,
    c: ri(0, 5)
  };
  tip(
    'load',
    'A shadow is growing: a crane load is coming down. Step out of it, and leave a ganger standing there.',
    'A shadow is growing: a crane load is coming down. Step out of it, and leave a ganger standing there.'
  );
}

/* ---------- forklifts ---------- */
/** e.fs: 'line' get level with a runner and back off for a run-up, 'horn' the warning, 'ram', 'stall'. */
function forkTick(e, cd) {
  const p = (e.tgt = pickTarget(e)),
    go = s => {
      e.fs = s;
      e.ft = 0;
    };
  if (e.state !== 'idle' && e.state !== 'walk') setS(e, 'idle');
  if (!e.fs) go('line');
  e.ft++;
  if (e.stunT > 0) return;
  if (!p) return;
  const lo = G.camX + 26,
    hi = G.camX + W - 26;
  if (e.fs === 'line') {
    e.cool--;
    const s = e.d.spd * e.spdMul,
      side = e.x < p.x ? -1 : 1,
      far = Math.abs(p.x - e.x) > 130 || e.x <= lo + 2 || e.x >= hi - 2;
    e.face = -side;
    if (!far)
      e.x = clamp(e.x + side * s, lo, hi); // backing up, still looking at them
    else if (e.x < lo || e.x > hi) e.x += clamp(clamp(e.x, lo, hi) - e.x, -s * 1.6, s * 1.6);
    e.y = clamp(e.y + clamp(p.y - e.y, -s * 0.6, s * 0.6), FY0 + 8, FY1 - 2);
    e.walk += s;
    if (e.cool <= 0 && far && Math.abs(p.y - e.y) < 5 && Math.abs(p.x - e.x) > 60) {
      go('horn');
      G.texts.push({ x: e.x, y: e.y, z: 66, s: 'HONK', c: '#ffc63d', life: 34 });
      sfx.clank();
    }
    return;
  }
  if (e.fs === 'horn') {
    if (e.ft >= (e.enraged ? 26 : 36)) {
      go('ram');
      e.rammed = [];
      sfx.heavy();
    }
    return;
  }
  if (e.fs === 'ram') {
    e.x += e.face * 4.7;
    e.walk += 4.7;
    for (const q of G.ents.slice()) {
      if (q === e || e.rammed.includes(q) || !onFloor(q) || (q.d && (q.d.forklift || q.d.boss))) continue;
      if (Math.abs(q.x - (e.x + e.face * 16)) > 20 || Math.abs(q.y - e.y) > 12) continue;
      e.rammed.push(q);
      hurt(q, q.team === 1 ? Math.max(12, q.maxHp * 0.25) : e.dmg, e.face, {
        kd: true,
        big: true,
        kb: 12,
        ax: e.x,
        att: q.team === 0 ? e : undefined
      });
    }
    if (G.t % 3 === 0) burst(e.x - e.face * 22, e.y, 4, '#8a7a9a', 1);
    if (e.ft > 130 || (e.face > 0 ? e.x > hi : e.x < lo)) {
      e.x = clamp(e.x, lo, hi);
      go('stall');
      G.shake = Math.max(G.shake, 4);
    }
    return;
  }
  // stalled at the end of its run: steam, and nothing else
  if (G.t % 9 === 0) burst(e.x - e.face * 14, e.y, 26, '#c9d2e6', 1);
  if (e.ft >= 70) {
    go('line');
    e.cool = cd * rand(0.5, 0.9);
  }
}
/** A forklift goes up, and its driver comes off it swinging. */
function forkDown(e) {
  burst(e.x, e.y, 20, '#ff6a3d', 26);
  G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 16, c: '#ff6a3d', life: 18, max: 18, r: 46 });
  sfx.boom();
  const q = spawnEnemy('docker', 1);
  q.x = clamp(e.x - (e.face || 1) * 16, G.camX + 14, G.camX + W - 14);
  q.y = e.y;
  q.elite = null;
  q.hp = Math.round(q.maxHp * 0.6);
  q.z = 18;
  q.vz = 2.4;
  q.inv = 24;
  setS(q, 'idle');
}

/* ---------- Rook in the crane ---------- */
const hookDown = e => e.cs === 'stuck';
/** e.cs: 'hunt', 'aim' (the shadow is set), 'fall', 'stuck', 'rise', 'wind' and 'sweep' (a lane), 'crew'. */
function craneTick(e, cd) {
  if (e.hp <= e.maxHp * 0.55) return craneFall(e);
  if (e.state !== 'idle') setS(e, 'idle'); // the hook never flinches
  const go = s => {
    e.cs = s;
    e.ct = 0;
  };
  if (!e.cs) {
    go('hunt');
    e.z = HOOK_UP;
    e.face = 1;
    e.cool = 90;
  }
  e.ct++;
  if (e.inv > 0) e.inv--;
  const p = (e.tgt = pickTarget(e)),
    lo = G.camX + 40,
    hi = G.camX + W - 40,
    up = () => (e.z += (HOOK_UP - e.z) * 0.12);
  e.cabX = (e.cabX === undefined ? e.x : e.cabX) + (e.x - (e.cabX === undefined ? e.x : e.cabX)) * 0.08;
  if (e.stunT > 0) {
    e.stunT--;
    return;
  }
  if (e.cs === 'hunt') {
    up();
    if (!p) return;
    const s = 1.5 * e.spdMul;
    e.x = clamp(e.x + clamp(p.x - e.x, -s, s), lo, hi);
    e.y = clamp(e.y + clamp(p.y - e.y, -s * 0.6, s * 0.6), FY0 + 14, FY1 - 6);
    if (--e.cool > 0) return;
    const crew = G.ents.filter(q => q.kind === 'docker' && q.state !== 'dead').length;
    if (e.hp < e.maxHp * 0.85 && crew < 1 && !(e.crewT > G.t)) {
      e.crewT = G.t + 900;
      return go('crew');
    }
    // one decision each time: a sweep now, or a drop as soon as he's over somebody
    if (!e.plan) e.plan = Math.random() < 0.4 ? 'sweep' : 'drop';
    if (e.plan === 'sweep') {
      e.plan = null;
      e.dir = e.x < G.camX + W / 2 ? 1 : -1;
      return go('wind');
    }
    if (Math.abs(p.x - e.x) < 40) {
      e.plan = null;
      go('aim');
    }
    return;
  }
  if (e.cs === 'aim') {
    // it hangs over its spot for two thirds of a second: that's the time to leave
    if (e.ct % 14 === 1) sfx.click();
    if (e.ct < 14 && p) e.x = clamp(e.x + clamp(p.x - e.x, -1.2, 1.2), lo, hi);
    if (e.ct >= 42) go('fall');
    return;
  }
  if (e.cs === 'fall') {
    e.z = Math.max(0, HOOK_UP * (1 - (e.ct / 9) ** 2));
    if (e.ct < 9) return;
    e.z = 0;
    dockCrush(e.x, e.y, 38, 15, e.dmg, e);
    G.texts.push({ x: e.x, y: e.y, z: 60, s: 'HOOK DOWN', c: '#7dffb0', life: 60 });
    tip(
      'hook',
      'The hook is jammed in the ground: hit it now, before he hauls it back up.',
      'The hook is jammed in the ground: hit it now, before he hauls it back up.'
    );
    return go('stuck');
  }
  if (e.cs === 'stuck') {
    if (e.ct >= 150) go('rise');
    return;
  }
  if (e.cs === 'rise') {
    up();
    if (e.ct >= 34) {
      go('hunt');
      e.cool = cd * rand(0.6, 1);
    }
    return;
  }
  if (e.cs === 'wind') {
    // off to one side and level with a runner, then across the whole street
    const x = e.dir > 0 ? lo - 20 : hi + 20;
    e.x += clamp(x - e.x, -7, 7);
    e.z += (46 - e.z) * 0.1;
    if (p && e.ct < 40) e.y = clamp(e.y + clamp(p.y - e.y, -2, 2), FY0 + 14, FY1 - 6);
    if (e.ct >= 74 && Math.abs(x - e.x) < 8) {
      go('sweep');
      e.rammed = [];
      sfx.whiff();
    }
    return;
  }
  if (e.cs === 'sweep') {
    e.x += e.dir * 5.6;
    e.z = 6 + 26 * Math.abs((e.x - (lo + hi) / 2) / ((hi - lo) / 2)) ** 2; // the bottom of its swing is mid-street
    for (const q of G.ents.slice()) {
      if (q === e || e.rammed.includes(q) || q.out || q.state === 'dead' || q.team > 1) continue;
      if (q.d && (q.d.fly || q.d.passive)) continue;
      if (Math.abs(q.x - e.x) > 22 || Math.abs(q.y - e.y) > 12 || q.z > e.z + 26) continue;
      e.rammed.push(q);
      hurt(q, q.team === 1 ? Math.max(14, q.maxHp * 0.3) : Math.min(e.dmg * 0.85, q.maxHp * 0.35), e.dir, {
        kd: true,
        big: true,
        kb: 12,
        ax: e.x
      });
    }
    if (e.dir > 0 ? e.x > hi + 18 : e.x < lo - 18) go('rise');
    return;
  }
  if (e.cs === 'crew') {
    // a container comes down at the side of the street with two of his people in it
    const x = e.x < G.camX + W / 2 ? lo : hi;
    e.x += clamp(x - e.x, -5, 5);
    if (e.ct > 50) e.z = Math.max(18, e.z - 3);
    if (e.ct === 84) {
      for (const k of [-1, 1]) {
        const q = spawnEnemy('docker', k);
        q.x = clamp(e.x + k * 16, G.camX + 16, G.camX + W - 16);
        q.y = clamp(e.y + k * 6, FY0 + 8, FY1 - 2);
        q.elite = null;
        q.inv = 20;
      }
      G.texts.push({ x: e.x, y: e.y, z: 70, s: 'NIGHT CREW', c: '#ffc63d', life: 50 });
      sfx.clank();
    }
    if (e.ct >= 110) go('rise');
  }
}
/** The crane comes down, and the man in the cab climbs out of the wreck. Same entity, same health bar. */
function craneFall(e) {
  const d = DEF.rook;
  e.hp = Math.max(e.hp, Math.round(e.maxHp * 0.4)); // one huge hit never skips the man
  e.kind = 'rook';
  e.d = d;
  e.pal = d.pal;
  e.cs = null;
  e.dmg = Math.round(e.dmg * 0.9);
  e.z = 60;
  e.vz = 1.5;
  e.vx = 0;
  e.x = clamp(e.x, G.camX + 40, G.camX + W - 40);
  e.cool = 60;
  e.inv = 70;
  setS(e, 'idle');
  G.wreck = { x: e.x, t: G.t };
  G.shake = 14;
  G.flash = 0.5;
  dockCrush(e.x, e.y, 60, 20, 10, e);
  for (let i = 0; i < 3; i++) burst(e.x + (i - 1) * 40, e.y - 10, 50, i % 2 ? '#ffc63d' : '#ff6a3d', 18);
  G.texts.push({ x: e.x, y: e.y, z: 120, s: 'CRANE DOWN', c: '#ffc63d', life: 90, big: true });
  buzz([50, 40, 80]);
}
