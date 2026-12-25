/* Cyber City Tactics · src/js/modes/parkour.js
 * The rooftop chase: a Kagemori courier has something Juno wants and a head start. You run by yourself; what you
 * do is jump the gaps, hop what's in the way, slide under what's too low to stand, and never break stride. Every
 * clean move builds flow, flow is speed, and speed is the only way to get close enough to tackle them. It takes
 * three tackles, and they have to land before the courier reaches their ride.
 *
 * Its own step, like the other jobs (update() hands over to parkUpdate()). Roofs are the first raised ground in
 * the game: a runner's z is their height over the city, and parkRoof(x) is what they'd land on. Everything lives
 * in G.park, G.ents and each runner's p.pk, all plain fields, so couch and online co-op need nothing extra.
 * Loaded as a classic script after heist.js: every file shares one global scope. */
'use strict';
const PARK_JOBS = {
  market: {
    name: 'Rooftop Run',
    sub: 'A courier is crossing the Neon Market by the rooftops. Bring back what they’re carrying',
    stage: 1,
    len: 9200,
    pace: 3.75,
    ease: 3, // how much they slacken when they're far ahead
    keep: 0.7, // of your flow, after a trip
    crates: 320,
    slips: 0.5, // how often they catch a foot on something themselves
    gap: [58, 96],
    pay: 260,
    karma: 120
  },
  spire: {
    name: 'Terminal Velocity',
    sub: 'Kagemori’s best runner, over the Arcology, with spotter drones covering every roof',
    stage: 4,
    len: 10800,
    pace: 4.1,
    ease: 2.4,
    keep: 0.5,
    crates: 200,
    slips: 0.3,
    gap: [68, 110],
    drones: true,
    pay: 380,
    karma: 180
  }
};
const PK = {
  y: FY1 - 32, // every roof is walked along this line
  run: 3.7, // a runner with no flow at all
  flow: 0.24, // and what each point of flow adds
  max: 5, // flow points
  jump: 5.6,
  g: 0.36,
  stand: 42, // how tall a runner is upright, and in a slide
  low: 15,
  climb: 46, // the most a runner can haul themselves up
  tags: 3,
  reach: 58
};
const parkJob = () => (G.park && PARK_JOBS[G.park.id]) || PARK_JOBS.market;
/** The roof under x, or null over a gap. */
function parkRoof(x) {
  for (const r of (G.park && G.park.roofs) || []) if (x >= r.x && x <= r.x + r.w) return r;
  return null;
}
/** How high the ground is at x: for shadows, which have to fall on the roof and not the street. */
const parkFloor = x => {
  const r = parkRoof(x);
  return r ? r.h : null;
};

/* ---------- the course ---------- */
/** Roofs, gaps and what's on them, from a seed. Every gap can be made from a slow run: see tests/parkour.test.js. */
function parkCourse(J, seed) {
  const r = srng(seed),
    rr = (a, b) => a + r() * (b - a),
    roofs = [],
    things = [],
    zips = [];
  let x = -300,
    h = 34;
  const roof = w => {
    const R = { x: Math.round(x), w: Math.round(w), h: Math.round(h), v: r() };
    roofs.push(R);
    x = R.x + R.w;
    return R;
  };
  roof(1240); // room to get up to speed
  things.push({ k: 'box', x: 470 }, { k: 'sign', x: 700 }); // one of each, with nothing at stake
  let last = '';
  while (x < J.len - 700) {
    // the way across: mostly a jump, now and then a long drop on a wire
    const far = h >= 44 && last !== 'zip' && r() < 0.24;
    if (far) {
      const x0 = x - 16,
        z0 = h + 44;
      x += rr(230, 320);
      h = Math.max(8, h - rr(26, 38));
      zips.push({ x0, z0, x1: Math.round(x + 24), z1: Math.round(h + 34) });
      last = 'zip';
    } else {
      x += rr(J.gap[0], J.gap[1]);
      h = clamp(h + rr(-26, 24), 8, 66);
      last = 'gap';
    }
    const R = roof(rr(420, 860));
    // things in the way: a flat-out jump covers 150, so never two so close that clearing one ruins the next
    let at = R.x + rr(195, 240);
    while (at < R.x + R.w - 185) {
      things.push({ k: r() < 0.5 ? 'box' : 'sign', x: Math.round(at) });
      at += rr(215, 310);
    }
  }
  x += 80;
  h = 30;
  roof(1500); // the last roof, with their ride on it
  return { roofs, things, zips, goal: roofs[roofs.length - 1].x + 760 };
}
const BOX = { w: 24, h: 17 },
  SIGN = { w: 26, z: 24 }; // a sign's lower edge, over the roof

/* ---------- starting ---------- */
function startPark(id, coop) {
  if (!Object.prototype.hasOwnProperty.call(PARK_JOBS, id)) id = 'market';
  const J = PARK_JOBS[id];
  if (NET.role === 'host' && NET.live) coop = true;
  jobCrew(coop);
  G.arena = G.den = G.training = G.world = false;
  G.dun = null;
  G.stage = J.stage;
  G.score = 0;
  resetWorld();
  const course = parkCourse(J, newSeed());
  const S = Object.assign({}, STAGES[J.stage], {
    name: J.name,
    sub: J.sub,
    len: course.goal + WMAX + 900,
    waves: [],
    props: [],
    passives: []
  });
  G.park = Object.assign(
    {
      id,
      S,
      done: false,
      win: false,
      endT: 0,
      falls: 0,
      trips: 0,
      best: 0,
      zapT: 260,
      zap: null,
      dropT: 300
    },
    course
  );
  G.ptime = 0;
  G.pdist = 0;
  G.bg = genBg(S, 5200 + J.stage * 13);
  placeRunners(40);
  for (const p of PL) {
    parkMount(p);
    G.ents.push(p);
  }
  // the courier: the same legs as everyone else, and a head start
  const c = spawnEnemy('ninja', 1);
  Object.assign(c, {
    elite: null,
    name: 'The courier',
    courierRun: true,
    x: 420,
    hp: PK.tags,
    maxHp: PK.tags,
    cloaked: false
  });
  parkMount(c);
  G.camX = 0;
  makeRain(S.rain || S.weather === 'sleet');
  G.fade = 1;
  G.banner = 150;
  musicPlay('d' + J.stage);
  setMode('play');
  tip(
    'parkour',
    'You run by yourself. JUMP gaps and boxes, DODGE to slide under signs. Clean moves build speed; when you’re close, PUNCH to tackle. Three tackles bring them down.',
    'You run by yourself. Space jumps gaps and boxes, O slides under signs. Clean moves build speed; when you’re close, J tackles. Three tackles bring them down.'
  );
}
const courierOf = () => G.ents.find(e => e.courierRun);
/** Put someone on the roofs: at the start, or a runner who joins on the way. */
function parkMount(p) {
  const r = parkRoof(p.x);
  p.pk = {
    v: PK.run,
    g: true,
    vz: 0,
    flow: 0,
    slide: 0,
    trip: 0,
    fall: 0,
    lunge: 0,
    climb: 0,
    buf: 0,
    coy: 0,
    zip: 0
  };
  p.y = PK.y;
  p.z = r ? r.h : 34;
  p.face = 1;
  p.holding = null;
  p.grab = null;
  p.sprint = true;
  setS(p, 'walk');
}

/* ---------- the step ---------- */
function parkUpdate() {
  const K = G.park,
    c = courierOf(),
    up = PL.filter(p => !p.out);
  for (const p of up)
    if (!p.pk || !G.ents.includes(p)) {
      const r = K.roofs.find(q => q.x + q.w > G.camX + 120) || K.roofs[0]; // never into thin air
      p.x = Math.max(G.camX + 60, r.x + 20);
      parkMount(p);
      if (!G.ents.includes(p)) G.ents.push(p);
    }
  if (!K.done) G.ptime++;
  for (const p of up) {
    from(p);
    parkRunner(p, INP[p.idx], c);
  }
  if (c) {
    from(c);
    parkCourier(c, up);
  }
  from(null);
  for (const e of G.ents) if (e.flash > 0) e.flash--;
  parkHazards(up);
  // the camera leans ahead of whoever is in front; anyone left behind is pulled up by a line
  const lead = up.length ? up.reduce((a, b) => (b.x > a.x ? b : a)) : null;
  if (lead) {
    const want = clamp(lead.x - W * 0.3, 0, Math.max(0, K.goal + 300 - W));
    if (!K.done || K.win) G.camX += (want - G.camX) * 0.14;
    for (const p of up)
      if (p !== lead && p.x < G.camX + 6 && !p.pk.fall) {
        const r = parkRoof(lead.x - 34) || parkRoof(lead.x);
        Object.assign(p, { x: lead.x - 34, z: r ? r.h : lead.z });
        Object.assign(p.pk, { v: lead.pk.v, flow: 0, g: !!r, vz: 0 });
        say(p, 'PULLED UP', '#45d2ff', 60, 60, true);
        sfx.jump();
      }
    G.pdist = clamp(lead.x / K.goal, 0, 1);
  }
  if (!K.done) {
    if (c && c.x >= K.goal) parkEnd(false, 'THEY GOT AWAY');
    else if (!up.length) parkEnd(false, 'OUT OF THE RUNNING');
  } else if (--K.endT <= 0 && G.mode === 'play') return parkFinish();
  tickFx();
  if (G.shake > 0) G.shake *= 0.85;
  if (G.shake < 0.3) G.shake = 0;
}
const parkTop = p => PK.run + (p.pk.flow || 0) * PK.flow;
/** Legs: gravity, ledges, gaps, wires and what's in the way. want: the speed they're running for. */
function parkMove(e, want) {
  const k = e.pk,
    who = e.team === 0;
  if (k.fall > 0) {
    // down between the buildings: a line, and back up on the far side
    e.z -= 6;
    if (--k.fall === 0) {
      const r = G.park.roofs.find(q => q.x > e.x - 20) || G.park.roofs[G.park.roofs.length - 1];
      e.x = r.x + 26;
      e.z = r.h;
      Object.assign(k, { g: true, vz: 0, v: 2.4, flow: 0 });
      e.inv = 50;
      setS(e, 'walk');
    }
    return;
  }
  if (k.zip) {
    const z = G.park.zips[k.zip - 1];
    k.v = Math.min(6.2, k.v + 0.08);
    e.x += k.v;
    const f = clamp((e.x - z.x0) / (z.x1 - z.x0), 0, 1);
    e.z = z.z0 + (z.z1 - z.z0) * f - 44 - Math.sin(f * Math.PI) * 9; // hanging under it, and it sags
    if (G.t % 5 === 0) burst(e.x, e.y, e.z + 46, '#ffe28a', 2);
    if (f >= 1) {
      Object.assign(k, { zip: 0, g: false, vz: 0.5 });
      setS(e, 'jump');
    }
    return;
  }
  if (k.climb > 0) {
    const r = parkRoof(e.x + 14);
    e.x += 1;
    if (r) e.z += (r.h - e.z) * 0.24;
    if (--k.climb === 0) {
      e.z = r ? r.h : e.z;
      k.g = true;
      k.v = Math.max(2.6, k.v * 0.7);
      setS(e, 'walk');
    }
    return;
  }
  if (k.trip > 0) k.trip--;
  if (k.slide > 0) k.slide--;
  k.v += clamp((k.trip > 0 ? 1.7 : want) - k.v, -0.12, 0.075);
  if (k.lunge > 0) k.lunge--;
  const was = parkRoof(e.x),
    vx = k.v + (k.lunge > 0 ? 2.3 : 0);
  e.x += vx;
  e.walk = (e.walk || 0) + vx * 0.62;
  const now = parkRoof(e.x);
  if (k.g) {
    k.coy = 7;
    if (!now) {
      k.g = false;
      k.vz = 0;
    } else e.z = now.h;
  } else {
    if (k.coy > 0) k.coy--;
    k.vz -= PK.g;
    e.z += k.vz;
  }
  // a wire off the edge: nobody has to aim for it
  if (!now && was)
    G.park.zips.forEach((z, i) => {
      if (e.x >= z.x0 && e.x < z.x0 + 60) {
        Object.assign(k, { zip: i + 1, g: false, slide: 0, lunge: 0, trip: 0 });
        setS(e, 'jump');
        if (who) {
          parkFlow(e, 1);
          sfx.zip();
        }
      }
    });
  if (k.zip) return;
  if (now && !k.g) {
    if (e.z <= now.h && k.vz <= 0) {
      if (!was && e.z < now.h - 7) {
        // the wall of the next roof: over the top if a hand can reach it, or down it
        if (e.z >= now.h - PK.climb) {
          k.climb = Math.max(4, Math.round((now.h - e.z) * 0.36));
          k.vz = 0;
          k.leapt = 0; // a climb isn't a clean landing
          setS(e, 'lunge');
          if (who) sfx.grab();
          return;
        }
        return parkFall(e);
      }
      e.z = now.h;
      if (who) parkLand(e);
      Object.assign(k, { g: true, vz: 0 });
    }
  }
  if (e.z < -70) return parkFall(e);
  // what's in the way
  for (const o of G.park.things) {
    if (o.x < e.x - 40 || o.x > e.x + 40) continue;
    const r = parkRoof(o.x);
    if (!r) continue;
    const box = o.k === 'box',
      half = (box ? BOX.w : SIGN.w) / 2,
      up = e.z - r.h;
    if (o.x + half < e.x - 6 && !(o.by || []).includes(e.idx) && who && !k.trip) {
      // past it, and clean
      (o.by = o.by || []).push(e.idx);
      parkFlow(e, 0.5);
    }
    if (Math.abs(o.x - e.x) > half + 2 || e.inv > 0) continue;
    const hit = box ? up < BOX.h - 3 : up + (k.slide > 0 ? PK.low : PK.stand) > SIGN.z && up < SIGN.z + 26;
    if (hit) parkTrip(e, o);
  }
  if (e.inv > 0) e.inv--;
}
function parkFlow(p, n) {
  const k = p.pk,
    was = Math.floor(k.flow);
  k.flow = clamp(k.flow + n, 0, PK.max);
  G.park.best = Math.max(G.park.best, k.flow);
  if (Math.floor(k.flow) > was && k.flow >= 1) {
    say(p, k.flow >= PK.max ? 'FULL FLOW' : 'FLOW ' + Math.floor(k.flow), '#7dffb0', 40, 62, true);
    if (k.flow >= PK.max) sfx.loot();
  }
}
function parkLand(p) {
  const k = p.pk;
  STEPS[footing(p.x)](2, vary(0.1));
  burst(p.x, p.y, p.z, '#a79dc2', 4);
  if (k.leapt) {
    // across a gap: a jump from the very edge is worth a whole point
    parkFlow(p, k.leapt > 1 ? 1 : 0.5);
    if (k.leapt > 1) say(p, 'OFF THE EDGE', '#ffc63d', 40, 76, true);
    k.leapt = 0;
  }
  if (p.state === 'jump' || p.state === 'lunge') setS(p, 'walk');
}
function parkTrip(e, o) {
  const k = e.pk;
  o.by = (o.by || []).concat(e.idx === undefined ? [] : [e.idx]);
  k.trip = 26;
  k.v = Math.min(k.v, 1.5);
  k.slide = 0;
  k.lunge = 0;
  e.inv = e.team === 0 ? 40 : 24; // the courier is there for the taking sooner
  if (o.k === 'box' && k.g === false) k.vz = Math.max(k.vz, 1);
  setS(e, 'hurt');
  burst(o.x, e.y, e.z + 14, o.k === 'box' ? '#c9a15a' : '#45d2ff', 9);
  if (e.team !== 0) return say(e, 'STUMBLED', '#7dffb0', 40, 76, true);
  k.flow = Math.floor(k.flow * parkJob().keep);
  G.park.trips++;
  e.hp = Math.max(1, e.hp - 6);
  e.flash = 8;
  G.shake = Math.max(G.shake, 4);
  sfx.heavy();
  buzz(20);
  say(e, o.k === 'box' ? 'JUMP IT' : 'SLIDE UNDER', '#ff3d8b', 50, 62, true);
}
function parkFall(e) {
  const k = e.pk;
  if (k.fall) return;
  Object.assign(k, { fall: 46, zip: 0, climb: 0, trip: 0, slide: 0, lunge: 0, flow: 0, leapt: 0 });
  setS(e, 'jump');
  if (e.team !== 0) return;
  G.park.falls++;
  e.hp -= Math.round(e.maxHp * 0.22);
  sfx.hurt();
  say(e, 'MISSED IT', '#ff3d4a', 60, 90, true);
  if (e.hp <= 0) {
    e.hp = 0;
    e.out = true;
    G.ents = G.ents.filter(q => q !== e);
    sfx.ko();
  }
}
/** A jump, if there's anything to jump from. */
function parkJump(e) {
  const k = e.pk;
  if (!(k.g || k.coy > 0) || k.climb || k.zip || k.fall || k.trip > 8) return false;
  // is this one for a gap, and how close to the edge is it?
  const r = parkRoof(e.x),
    room = r ? r.x + r.w - e.x : 0;
  k.leapt = room < 90 ? (room < 24 ? 2 : 1) : 0;
  Object.assign(k, { g: false, coy: 0, vz: PK.jump, slide: 0, buf: 0 });
  setS(e, 'jump');
  return true;
}
function parkSlide(e) {
  const k = e.pk;
  if (!k.g || k.slide > 0 || k.trip > 8 || k.climb || k.zip || k.fall) return false;
  k.slide = 34;
  k.lunge = 0;
  setS(e, 'slide');
  return true;
}

/* ---------- the runners ---------- */
function parkRunner(p, I, c) {
  const k = p.pk;
  p.t++;
  p.face = 1;
  if (p.out) return;
  const over = G.park.done;
  if (!over && I) {
    if (I.pressed.jump) k.buf = 8; // pressed a moment early still counts
    if (k.buf > 0) {
      k.buf--;
      if (parkJump(p)) sfx.jump();
    }
    if (I.pressed.dodge && parkSlide(p)) sfx.roll();
    if ((I.pressed.punch || I.pressed.kick) && !k.lunge && !k.zip && !k.climb && !k.fall && !k.trip)
      parkLunge(p, c);
    if (I.pressed.gun) parkShoot(p, c);
    if (I.pressed.spell && p.mp >= 25 && !k.fall) {
      p.mp -= 25;
      k.v = Math.max(k.v, 6);
      parkFlow(p, 1);
      sfx.spell();
      G.fx.push({ k: 'ring', x: p.x, y: p.y, z: p.z + 20, c: '#45d2ff', life: 20, max: 20, r: 34 });
    }
    if (I.pressed.item && PARTY.med > 0 && p.hp < p.maxHp) {
      PARTY.med--;
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5));
      sfx.heal();
    }
  }
  if (k.shotT > 0) k.shotT--;
  if (p.mp < p.maxMp && G.t % 12 === 0) p.mp++;
  const lean = I && !over ? (I.held.right ? 0.18 : I.held.left ? -1.4 : 0) : 0;
  if (over && k.g) {
    // it's over: pull up, and well short of the edge
    const r = parkRoof(p.x);
    k.v = !r || r.x + r.w - p.x < 60 ? 0 : k.v * 0.9;
    if (r && (p.z = r.h) && k.v < 0.3) {
      if (p.state !== 'idle' && !k.trip) setS(p, 'idle');
      return;
    }
  }
  const past = !over && c && c.pk && !c.pk.fall ? p.x - c.x : -999;
  parkMove(p, over ? 0 : past > 30 ? 1.6 : parkTop(p) + lean);
  // on their heels, not past them: a stumble is a chance to grab them, not to overtake
  if (past > -12 - k.v && !k.fall && !k.zip && !k.climb && p.x > c.x - 12 && p.x < c.x + 40) {
    const x = Math.max(c.x - 12, p.x - k.v - 1.5);
    if (parkRoof(x) && parkRoof(p.x)) p.x = x;
    k.v = Math.min(k.v, Math.max(1.8, c.pk.v + 0.3));
  }
  // a tackle lands
  if (
    c &&
    k.lunge > 0 &&
    !over &&
    c.pk &&
    !c.pk.fall &&
    c.inv <= 0 &&
    Math.abs(c.x - p.x) < 22 &&
    Math.abs(c.z - p.z) < 34
  )
    parkTackle(p, c);
  if (!over && k.g && !k.trip && !k.slide && !k.lunge && p.state !== 'walk') setS(p, 'walk');
  if (k.slide > 0 && G.t % 3 === 0) burst(p.x - 8, p.y, p.z, '#ffe28a', 1);
}
function parkLunge(p, c) {
  const k = p.pk,
    d = c ? c.x - p.x : 999;
  k.lunge = 15;
  k.slide = 0;
  setS(p, 'lunge');
  sfx.whiff();
  // too far away: they still leave their feet, and it costs them
  if (d > PK.reach + 30 || d < -30) k.v = Math.max(2.4, k.v - 0.7);
}
function parkTackle(p, c) {
  const K = G.park;
  p.pk.lunge = 0;
  p.pk.v = 2.6;
  c.hp--;
  c.flash = 10;
  G.shake = 8;
  G.stop = 5;
  sfx.heavy();
  sfx.ko();
  buzz([20, 20, 40]);
  burst(c.x, c.y, c.z + 24, '#ffc63d', 16);
  G.fx.push({ k: 'ring', x: c.x, y: c.y, z: c.z + 20, c: '#ffc63d', life: 24, max: 24, r: 46 });
  const left = Math.max(0, c.hp);
  bump('tackles');
  if (left <= 0) {
    setS(c, 'down');
    // wherever it happened, it ends on a roof
    const r = parkRoof(c.x) || K.roofs.find(q => q.x > c.x) || K.roofs[K.roofs.length - 1];
    c.x = clamp(c.x, r.x + 40, r.x + r.w - 40);
    Object.assign(p, { x: c.x - 24, z: r.h });
    for (const e of [p, c])
      Object.assign(e.pk, { v: 0, vz: 0, g: true, zip: 0, climb: 0, fall: 0, slide: 0 });
    parkEnd(true, 'GOT THEM');
    return;
  }
  say(c, left === 2 ? 'SHOOK YOU OFF' : 'ONE MORE', '#ffc63d', 60, 76);
  // they break away, and start leaving things behind them
  c.inv = 110;
  c.pk.burst = 95;
  c.pk.v = 6.2;
  K.dropT = Math.min(K.dropT, 60);
}
function parkShoot(p, c) {
  const k = p.pk;
  if (k.shotT > 0 || p.ammo <= 0 || k.fall || !c || c.x < p.x) return;
  k.shotT = 46;
  p.ammo--;
  sfx.shot();
  const near = c.x - p.x < 330 && Math.abs(c.z - p.z) < 60;
  driveTracer(p, 1, near ? c.x : p.x + 330, '#ffe28a');
  if (!near || c.inv > 0) return;
  c.pk.slow = 44; // not to hurt them: to make them duck
  c.flash = 6;
  sfx.hit();
  say(c, 'DUCKING', '#ffe28a', 40, 66, true);
}

/* ---------- the courier ---------- */
/** What someone who knows these roofs would do next: also how the tests check a course can be run. */
function parkBrain(e) {
  const k = e.pk,
    r = parkRoof(e.x);
  if (!k.g || !r) return '';
  const edge = r.x + r.w - e.x,
    v = Math.max(2, k.v);
  const zip = G.park.zips.some(z => z.x0 > r.x && z.x0 < r.x + r.w + 20);
  if (edge < v * 3 && !zip) return 'jump';
  for (const o of G.park.things) {
    const d = o.x - e.x;
    if (d < 0 || d > 80 || o.x > r.x + r.w) continue;
    if (o.k === 'box' && d < BOX.w / 2 + v * 6.5) return 'jump';
    if (o.k === 'sign' && d < SIGN.w / 2 + v * 6.5) return 'slide';
  }
  return '';
}
function parkCourier(c, up) {
  const K = G.park,
    J = parkJob(),
    k = c.pk,
    lead = up.length ? Math.max(...up.map(p => p.x)) : 0,
    d = c.x - lead;
  c.t++;
  c.face = 1;
  if (K.done && K.win) {
    if (c.z > (parkFloor(c.x) || 0)) c.z = Math.max(parkFloor(c.x) || 0, c.z - 4);
    return;
  }
  let act = parkBrain(c);
  if (act && !K.done) {
    // nobody's perfect: once in a while they get one wrong, and that's your opening
    const o = K.things.find(q => q.x > c.x && q.x - c.x < 60),
      r = parkRoof(c.x);
    if (o && r && o.x < r.x + r.w) {
      if (o.slip === undefined) o.slip = !o.drop && !k.burst && d < 420 && Math.random() < J.slips;
      if (o.slip) act = '';
    }
  }
  if (act === 'jump') parkJump(c);
  else if (act === 'slide') parkSlide(c);
  if (k.burst > 0) k.burst--;
  if (k.slow > 0) k.slow--;
  // they never let you out of sight, and they're human: every tackle has slowed them a little
  let want = J.pace - (PK.tags - c.hp) * 0.1;
  if (k.burst > 0) want = 6;
  else if (d > 360) want -= 0.75 * J.ease;
  else if (d > 250) want -= 0.3 * J.ease;
  if (k.slow > 0) want -= 1.3;
  c.inv = Math.max(0, c.inv);
  parkMove(c, K.done ? J.pace : want);
  if (k.g && !k.trip && !k.slide && c.state !== 'walk') setS(c, 'walk');
  c.sprint = true;
  // a crate kicked over behind them
  if (!K.done && --K.dropT <= 0) {
    const r = parkRoof(c.x - 16),
      x = Math.round(c.x - 16),
      ok =
        r &&
        k.g &&
        d > 60 &&
        x - r.x > 170 &&
        r.x + r.w - x > 185 &&
        !K.things.some(o => Math.abs(o.x - x) < 200);
    if (ok) {
      K.things.push({ k: 'box', x, drop: 1 });
      sfx.clank();
    }
    K.dropT = ok ? J.crates + Math.floor(Math.random() * 160) : 20;
  }
}
/** Spotter drones over the Arcology: they mark a spot ahead of the leader, then hit it. Be in the air, or past it. */
function parkHazards(up) {
  const K = G.park;
  if (!parkJob().drones || K.done) return;
  const z = K.zap;
  if (z) {
    if (--z.t === 0) {
      from(z);
      sfx.zap();
      G.fx.push({ k: 'zap', x: z.x, y: PK.y, z: z.h + 10, c: '#ff3d4a', life: 16, max: 16, r: 0 });
      G.fx.push({ k: 'ring', x: z.x, y: PK.y, z: z.h, c: '#ff3d4a', life: 18, max: 18, r: 40 });
      for (const p of up)
        if (p.pk.g && p.inv <= 0 && Math.abs(p.x - z.x) < 26) {
          p.hp = Math.max(1, p.hp - 10);
          parkTrip(p, { k: 'zap', x: z.x });
        }
      from(null);
    }
    if (z.t < -20) K.zap = null;
    return;
  }
  if (--K.zapT > 0 || !up.length) return;
  const lead = up.reduce((a, b) => (b.x > a.x ? b : a)),
    x = Math.round(lead.x + lead.pk.v * 62),
    r = parkRoof(x);
  // only on open roof, with room to jump it
  if (!r || x - r.x < 170 || r.x + r.w - x < 170 || K.things.some(o => Math.abs(o.x - x) < 185)) {
    K.zapT = 12;
    return;
  }
  K.zap = { x, h: r.h, t: 62 };
  K.zapT = 230;
  from(K.zap);
  sfx.cue('spotted');
  from(null);
}

/* ---------- the end ---------- */
function parkEnd(win, msg) {
  const K = G.park;
  if (K.done) return;
  K.done = true;
  K.win = win;
  K.endT = win ? 130 : 110;
  G.texts.push({
    x: G.camX + W / 2,
    y: 130,
    z: 0,
    s: msg,
    c: win ? '#ffc63d' : '#ff3d4a',
    life: 110,
    big: true
  });
  (win ? sfx.level : sfx.clank)();
}
function parkFinish() {
  const K = G.park,
    J = parkJob(),
    c = courierOf(),
    tags = PK.tags - (c ? Math.max(0, c.hp) : 0),
    left = c ? clamp(1 - c.x / K.goal, 0, 1) : 0,
    clean = K.win && !K.trips && !K.falls,
    pay = K.win ? J.pay + Math.round(left * 220) + (clean ? 150 : 0) : tags * 30,
    karma = K.win ? J.karma + (clean ? 50 : 0) : tags * 10;
  PARTY.creds += pay;
  if (karma) jobKarma(karma);
  const rec = parkRec(),
    prev = isObj(rec[K.id]) ? rec[K.id] : {},
    best = K.win && (!(prev.best > 0) || G.ptime < prev.best);
  if (K.win) {
    rec[K.id] = { best: best ? G.ptime : prev.best, clean: !!(prev.clean || clean) };
    store.set('cs_park', rec);
    bump('parkours');
    feat('parkour');
    if (clean) feat('cleanrun');
  }
  logRun('Job', J.name, K.win ? 'Caught in ' + fmtTime(G.ptime) : 'Got away');
  G.presult = {
    win: K.win,
    time: G.ptime,
    tags,
    trips: K.trips,
    falls: K.falls,
    flow: Math.floor(K.best),
    clean,
    best,
    pay,
    karma,
    coop: G.coop,
    take: jobTake()
  };
  musicPlay('title');
  setMode('parkover');
}
const parkRec = () => {
  const r = store.load('cs_park');
  return isObj(r) ? r : {};
};

/* ---------- screens ---------- */
function parkJobsHtml() {
  const rec = parkRec();
  return `<h3>Rooftops</h3>
    <p style="font-size:13px">Catch a courier across the skyline. You run by yourself: <b>jump</b> gaps and boxes, <b>dodge</b> to slide under signs. Clean moves build <b>flow</b>, and flow is speed. Get close and <b>punch</b> to tackle; three bring them down. <b>Gun</b> makes them duck, <b>spell</b> is a burst of speed.</p>
    ${Object.keys(PARK_JOBS)
      .map(k => {
        const J = PARK_JOBS[k],
          r = isObj(rec[k]) ? rec[k] : {};
        return `<div class="job"><div class="row" style="justify-content:space-between"><b>${esc(J.name)}</b><span class="st" style="color:var(--ok)">Chase · ${STAGES[J.stage].name}</span></div>
    <span style="color:var(--muted);font-size:13px">${esc(J.sub)}.${r.best > 0 ? ` Your best: ${fmtTime(Number(r.best))}${r.clean ? ', and a clean run' : ''}.` : ''}</span>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-a="park:${k}:1">Run solo</button><button class="btn sm ghost" data-a="park:${k}:2">Run co-op</button></div></div>`;
      })
      .join('')}`;
}
function parkOverHtml() {
  const r = G.presult || {},
    J = parkJob(),
    row = (a, b, gold) =>
      `<div class="item"><div><div class="nm">${a}</div></div><div class="acts"${gold ? ' style="color:var(--gold)"' : ''}>${b}</div></div>`;
  return `<div class="card"><p class="eyebrow">Job · ${esc(J.name)}${r.coop ? ' · co-op' : ''}</p><h1>${r.win ? 'Caught' : 'Got away'}</h1>
    <p>${r.win ? `Down in ${fmtTime(r.time)}.${r.best ? ' Your best time yet.' : ''}` : r.tags ? `You got a hand on them ${r.tags === 1 ? 'once' : 'twice'}. Juno pays for the effort.` : 'They made their ride. Juno isn’t angry, just quiet.'}</p>
    <div class="list">
      ${row('Tackles', `${r.tags || 0} of ${PK.tags}`)}
      ${row('Trips and falls', r.trips || r.falls ? `${r.trips || 0} and ${r.falls || 0}` : r.win ? 'None: a clean run (+¥150)' : 'None')}
      ${row('Best flow', `${r.flow || 0} of ${PK.max}`)}
      ${row('Paid', `¥${r.pay || 0}${r.karma ? ` · ${r.karma} karma` : ''}`, true)}
    </div>
    ${jobEndHtml(r.take, '<button class="btn" data-a="parkagain">Run it again</button>')}</div>`;
}
