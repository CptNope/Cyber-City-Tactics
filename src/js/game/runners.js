/* Cyber City Tactics · src/js/game/runners.js
 * Runner update: movement, combos, heavy blows, grabs, dodges, guns, spells, specials, medkits and respawning.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= runners ================= */
function physics(e) {
  if (e.d && (e.d.fly || e.d.crane) && e.state !== 'dead') return;
  if (e.z > 0 || e.vz !== 0) {
    e.vz -= 0.28;
    e.z += e.vz;
    e.x += e.vx;
    wallBounce(e);
    // a foe slammed down hard (off a launch, a slam) bounces once off the street, still juggleable
    if (
      e.z <= 0 &&
      e.team === 1 &&
      e.state === 'down' &&
      !e.thrown &&
      e.vz < -4.6 &&
      e.hp > 0 &&
      !(e.d && e.d.boss) &&
      G.t - (e.gbT === undefined ? -99 : e.gbT) > 45
    ) {
      e.gbT = G.t;
      e.z = 0;
      e.vz = 2.1;
      e.vx *= 0.5;
      e.bounced = true;
      e.landAt = G.t;
      burst(e.x, e.y, 4, '#a79dc2', 8);
      G.shake = Math.max(G.shake, 3);
      sfx.heavy();
      return;
    }
    if (e.z <= 0) {
      if (e.vz < -2) e.landAt = G.t; // a real drop, not a hop: the renderer squashes on landing
      e.z = 0;
      e.vz = 0;
      const landDir = Math.sign(e.vx) || 1;
      e.vx = 0;
      if (e.bounced && e.team === 1) e.bounced = false; // landed: the juggle window closes
      if (e.thrown) {
        const src = e.thrown;
        e.thrown = null;
        if (e.state !== 'dead') {
          const dmg =
            (8 + src.D.melee * 0.7) *
            (hasTech(src, 'gyro') ? 2 : 1) *
            (has(src, 'brute') ? 1.5 : 1) *
            (e.hardLand || 1);
          e.hardLand = 1;
          e.laneV = 0;
          e.state = 'down';
          // Vane notes a throw like any other hit, and slips the ones it's ready for
          const land = Math.round(e.d && e.d.rival ? rivalHit(e, { thrownBy: src }, dmg) : dmg);
          e.hp -= land;
          G.texts.push({ x: e.x, y: e.y, z: 40, s: '' + land, c: '#efe9ff', life: 30 });
          burst(e.x, e.y, 4, '#a79dc2', 10);
          sfx.heavy();
          G.shake = 5;
          if (e.hp <= 0) {
            e.state = 'down';
            kill(e, landDir, { src: src.kind === 'player' ? src : null });
          }
        }
      }
    }
  }
}
// River City wall bounce: a foe knocked flying into the edge of the screen comes back off it, still in the air,
// and can be juggled (see canJuggle) until it lands
function wallBounce(e) {
  if (e.team !== 1 || e.state !== 'down' || e.bounced || e.z < 6 || Math.abs(e.vx) < 1.5 || !e.d || e.d.boss)
    return;
  if (G.mode !== 'play' || G.den || G.drive || G.flight || G.stealth || G.park) return;
  // the walls: the screen's edges while a fight holds the camera, else the street's own ends
  const S = curS(),
    held = G.lock != null || G.arena || G.dun || G.training,
    open = G.world && !G.dun,
    lo = open ? 10 : G.camX + 10,
    hi = held ? G.camX + W - 10 : (S && S.len ? S.len : G.camX + W) - 10;
  if (e.x > lo && e.x < hi) return;
  e.x = clamp(e.x, lo, hi);
  e.vx = -e.vx * 0.75;
  e.vz = Math.max(e.vz, 3);
  e.bounced = true;
  const dmg = Math.round(3 + e.maxHp * 0.05);
  e.hp -= dmg;
  G.shake = Math.max(G.shake, 5);
  burst(e.x, e.y, e.z + 20, '#a79dc2', 10);
  sfx.heavy();
  G.texts.push({ x: e.x, y: e.y, z: e.z + 50, s: 'WALL! ' + dmg, c: '#ffc63d', life: 34, sm: true });
  bump('walls');
  if (G.training) G.tf.wall = true;
  if (e.hp <= 0) kill(e, Math.sign(e.vx) || 1, {});
}
function spGain(p, n) {
  if (!p || p.team !== 0 || G.den) return;
  const was = p.sp || 0;
  p.sp = Math.min(100, was + n * (legOf(p, 'armor') === 'wyrmheart' ? 1.25 : 1));
  if (was < 100 && p.sp >= 100) {
    say(p, '★ SPECIAL READY', '#ffc63d', 80, 60);
    sfx.loot();
    tip(
      'special',
      'Your special is ready. Tap ★ to unleash it.',
      'Your special is ready. Press F (or punch and kick together) to unleash it.'
    );
  }
}
function doSpecial(p) {
  if (G.training) G.tf.special = true;
  const A0 = ARCH[p.arch] || ARCH.runner;
  p.sp = 0;
  sfx.level();
  bump('specials');
  buzz([30, 30, 60]);
  G.flash = Math.max(G.flash, 0.25);
  G.texts.push({ x: p.x, y: p.y, z: 84, s: spName(p).toUpperCase(), c: '#ffc63d', life: 70, big: true });
  G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 20, c: '#ffc63d', life: 22, max: 22, r: 70 });
  const ak = spKey(p);
  if (ak !== 'arch') {
    doActive(p, ak);
    return;
  }
  const mp = masteryPow(p),
    m3 = masteryTier(p) >= 3; // archetype mastery (systems/skills.js)
  if (masteryTier(p)) say(p, 'MASTERY ' + ['', 'I', 'II', 'III'][masteryTier(p)], '#ffc63d', 40, 60, true);
  if (p.arch === 'samurai') {
    p.danceHit = [];
    p.danceMul = mp;
    p.inv = Math.max(p.inv, Math.round(36 * mp));
    setS(p, 'dance');
    if (m3)
      for (const s of [-1, 1])
        G.projs.push({
          k: 'wave',
          team: 0,
          src: p,
          x: p.x + s * 12,
          y: p.y,
          z: 0,
          vx: s * 4.4,
          dmg: Math.round(16 + p.D.melee),
          life: 30
        });
  } else if (p.arch === 'mage') {
    setS(p, 'cast');
    p.t = 10;
    const foes = G.ents
      .filter(e => e.team === 1 && e.state !== 'dead' && e.x > G.camX - 8 && e.x < G.camX + W + 8)
      .sort(() => Math.random() - 0.5)
      .slice(0, 6 + 2 * Math.min(2, masteryTier(p)));
    foes.forEach((e, i) => {
      G.zaps.push({ tg: e, delay: 8 + i * 7, dmg: (18 + p.D.spell * 1.7) * mp, src: p });
      if (m3) {
        e.burnT = 120;
        e.burnDmg = Math.max(2, Math.round(3 + p.D.spell * 0.3));
        e.burnSrc = p;
      }
    });
    if (!foes.length) say(p, 'NO TARGETS', '#a79dc2', 60, 40, true);
  } else if (p.arch === 'gunslinger') {
    G.slowFoes = Math.round(240 * mp);
    p.freeAmmo = Math.round(240 * mp);
    p.bulletPierce = m3; // mastery III: Bullet Time rounds pierce
    sfx.spell();
  } else if (p.arch === 'shaman') {
    setS(p, 'cast');
    p.t = 10;
    for (let i = 0; i < (m3 ? 3 : 2); i++)
      spawnSummon('ember', p, Math.round(900 * mp), i === 2 ? 0 : i ? -1 : 1);
  } else if (p.arch === 'rigger') {
    sfx.zap();
    for (let i = 0; i < (m3 ? 4 : 3); i++) spawnSummon('drone', p, Math.round(720 * mp), i - 1);
  } else if (p.arch === 'medic') {
    // Triage: heal everyone by half, a moment of invulnerability, and a downed partner gets back up
    sfx.heal();
    for (const q of PL) {
      if (q.out && q.outX != null) revive(q, p);
      if (q.out) continue;
      q.hp = Math.min(q.maxHp, q.hp + Math.round(q.maxHp * (0.5 + 0.1 * Math.min(2, masteryTier(p)))));
      q.inv = Math.max(q.inv, Math.round(120 * mp));
      if (m3) {
        q.ammo += 8;
        q.burnT = 0;
      }
      burst(q.x, q.y, 30, '#7dffb0', 16);
      say(q, 'PATCHED UP', '#7dffb0', 64, 44, true);
    }
    G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 20, c: '#7dffb0', life: 26, max: 26, r: 90 });
  } else if (p.arch === 'adept') {
    p.chiT = Math.round(360 * mp);
    p.chiPunch = m3; // mastery III: a chi blast with every punch
    sfx.spell();
    burst(p.x, p.y, 30, '#ffc63d', 20);
  } else if (p.arch === 'decker') {
    sfx.zap();
    G.flash = Math.max(G.flash, 0.35);
    const hk = p.D.a.hak || 1;
    for (const e of G.ents) {
      if (
        e.team !== 1 ||
        e.state === 'dead' ||
        e.x < G.camX - 8 ||
        e.x > G.camX + W + 8 ||
        (e.d && e.d.passive && e.kind !== 'node')
      )
        continue;
      G.fx.push({ k: 'zap', x: e.x, y: e.y, z: e.z + 20, c: '#45d2ff', life: 12, max: 12, r: 0 });
      const tech =
        (e.d && e.d.fly && !e.d.spirit) ||
        ['ice', 'blackice', 'glitch', 'node', 'cop', 'sec', 'riot'].includes(e.kind);
      if (tech)
        G.zaps.push({
          tg: e,
          delay: 4 + Math.floor(Math.random() * 10),
          dmg: (20 + hk * 7) * mp,
          src: p,
          bul: true
        });
      e.cool = Math.max(e.cool || 0, Math.round(240 * mp));
      if (tech && !e.d.boss) e.stunT = Math.max(e.stunT || 0, Math.round(120 * mp)); // shorted out: open to a hack
      if (!e.d.boss && !e.d.fly && !e.d.passive && e.state !== 'down') setS(e, 'hurt');
    }
    if (m3) {
      // mastery III: the nearest shorted-out drone or turret is hacked for free
      const near = G.ents
        .filter(e => hackOpen(e))
        .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      if (near) hackFoe(p, near, true);
    }
  } else {
    const n = Math.round(p.maxHp * 0.3 * mp);
    p.hp = Math.min(p.maxHp, p.hp + n);
    p.buffT = Math.round(300 * mp);
    if (m3) {
      p.burnT = 0;
      p.inv = Math.max(p.inv, 120);
    }
    say(p, '+' + n + ' HP', '#7dffb0', 60, 40);
  }
}
// the five trees' active skills (systems/skills.js ACTIVES), on the ★ button in place of the special
function doActive(p, k) {
  bump('actives');
  if (k === 'brawler') {
    // Ground Slam: a hop, then the street cracks both ways
    p.vz = 3.2;
    setS(p, 'jump');
    G.shake = 10;
    sfx.boom();
    const dmg = Math.round(14 + p.D.melee * 1.2);
    for (const s of [-1, 1])
      G.projs.push({ k: 'wave', team: 0, src: p, x: p.x + s * 12, y: p.y, z: 0, vx: s * 4.2, dmg, life: 28 });
    for (const e of G.ents) {
      if (e.team !== 1 || e.state === 'dead' || (e.d && (e.d.passive || e.d.fly))) continue;
      if (Math.abs(e.x - p.x) < 44 && Math.abs(e.y - p.y) < 16)
        hurt(e, dmg, e.x >= p.x ? 1 : -1, { kd: true, big: true, src: p, ax: p.x, melee: true });
    }
    burst(p.x, p.y, 2, '#ff3d8b', 18);
  } else if (k === 'gunner') {
    // Fan the Hammer: six rounds across the lanes, no ammo spent
    const g = p.eq.gun,
      dmg = Math.max(8, p.D.gun || 10);
    setS(p, 'shoot');
    for (let i = 0; i < 6; i++)
      G.projs.push({
        k: 'bullet',
        team: 0,
        src: p,
        z: p.z + 30,
        gk: 'pistol',
        x: p.x + p.face * (18 - i * 9),
        y: clamp(p.y + (i - 2.5) * 5, FY0 + 6, FY1),
        vx: p.face * 6.6,
        dmg,
        life: 90,
        x0: p.x + p.face * 18,
        pierce: has(p, 'pierce') ? 1 : 0,
        hit: []
      });
    sfx.shot();
    if (!g) say(p, 'BARE HANDS? STILL COUNTS', '#ffe28a', 40, 30, true);
  } else if (k === 'mage') {
    // Summon Spirit: a fire spirit for 15 seconds
    setS(p, 'cast');
    p.t = 10;
    spawnSummon('ember', p, 900, 1);
    sfx.spell();
  } else if (k === 'shaman') {
    // Totem: a spirit totem that heals runners and curses foes around it
    setS(p, 'cast');
    p.t = 10;
    plantTotem(p, true);
  } else if (k === 'decker') {
    // Short Circuit: everything electronic on screen shorts out
    sfx.zap();
    G.flash = Math.max(G.flash, 0.4);
    const hk = p.D.a.hak || 1; // Hacking already counts the cyberdeck
    let n = 0;
    for (const e of G.ents) {
      if (e.team !== 1 || e.state === 'dead' || e.x < G.camX - 8 || e.x > G.camX + W + 8) continue;
      if (!isTech(e)) continue;
      n++;
      if (!e.d.boss) e.stunT = 180; // bosses take the shock but never freeze
      e.cool = Math.max(e.cool || 0, e.d.boss ? 90 : 180);
      G.fx.push({ k: 'zap', x: e.x, y: e.y, z: e.z + 20, c: '#45d2ff', life: 14, max: 14, r: 0 });
      G.zaps.push({ tg: e, delay: 4 + Math.floor(Math.random() * 10), dmg: 12 + hk * 5, src: p, bul: true });
    }
    if (!n) say(p, 'NOTHING TO SHORT OUT', '#a79dc2', 60, 40, true);
  }
}
/* ---------- hacking in a fight ---------- */
// A drone or sentry turret that's shorted out (Short Circuit, the decker's Overload, a shock hit) or badly
// damaged has a window open: PUNCH beside it to hack it. Drones turn into your own for 20 seconds; turrets
// fight for you until their hijack runs out. Hacking (and a cyberdeck) raises the odds; a miss zaps you.
const hackOpen = e =>
  e.team === 1 &&
  e.state !== 'dead' &&
  !e.courier &&
  !(e.d && e.d.boss) &&
  (e.kind === 'drone' || (e.d && e.d.turret)) &&
  G.t >= (e.hackLock || 0) &&
  (e.stunT > 0 || e.hp < e.maxHp * 0.4 || (e.state === 'hurt' && e.elem === 'shock'));
function hackTarget(p) {
  if (G.mode !== 'play' || G.drive || G.flight || G.stealth || G.park) return null;
  return G.ents.find(e => hackOpen(e) && Math.abs(e.x - p.x) < 36 && Math.abs(e.y - p.y) < 16) || null;
}
const hackChance = p => clamp(0.45 + (p.D.a.hak || 1) * 0.06 + (p.arch === 'decker' ? 0.15 : 0), 0.45, 0.95);
function hackFoe(p, e, sure) {
  setS(p, 'cast');
  p.t = 12;
  sfx.zap();
  G.fx.push({ k: 'zap', x: e.x, y: e.y, z: e.z + 20, c: '#7dffb0', life: 14, max: 14, r: 0 });
  if (G.training) G.tf.qhack = true;
  if (!sure && Math.random() >= hackChance(p)) {
    e.hackLock = G.t + 90;
    e.stunT = 0;
    hurt(p, 3, e.x >= p.x ? -1 : 1, { col: '#45d2ff', att: e });
    say(p, 'HACK FAILED', '#ff3d8b', 40, 30, true);
    return false;
  }
  bump('qhacks');
  if (e.d.turret) {
    e.team = 0;
    e.owner = p;
    e.D = { armor: 6, crit: 0, melee: 0, spd: 0 }; // team-0 targets read their stats from D when hit
    e.hackedT = 1200;
    e.stunT = 0;
    e.cool = 20;
    e.name = 'Hacked turret';
  } else {
    // a drone: it drops out of the fight and comes back on your side
    const a = spawnSummon('drone', p, 1200, 0);
    a.x = e.x;
    a.y = e.y;
    a.z = e.z;
    a.name = 'Hacked drone';
    e.gone = true;
  }
  G.texts.push({ x: e.x, y: e.y, z: e.z + 46, s: 'HACKED', c: '#7dffb0', life: 60 });
  tip(
    'qhack',
    'Hacked! Shorted-out or badly damaged drones and turrets can be turned. Your Hacking raises the odds.'
  );
  return true;
}
// drones, ICE, mechs, cops and corp guards: what the Decker tree's Short Circuit can short out
const isTech = e =>
  !!e.d &&
  ((e.d.fly && !e.d.spirit) ||
    e.d.mech ||
    e.d.ice ||
    e.d.turret ||
    ['ice', 'blackice', 'glitch', 'cop', 'sec', 'riot', 'interceptor', 'drone'].includes(e.kind));
function useItem(p) {
  if (PARTY.med > 0 && p.hp < p.maxHp) {
    PARTY.med--;
    const n = Math.round(p.maxHp * 0.45);
    p.hp = Math.min(p.maxHp, p.hp + n);
    sfx.heal();
    burst(p.x, p.y, 30, '#7dffb0', 12);
    say(p, '+' + n + ' HP', '#7dffb0', 60, 40);
    if (has(p, 'ward') && !G.den) plantTotem(p, false); // the Shaman tree's Ward Totem
  } else {
    sfx.click();
    say(p, PARTY.med ? 'HP FULL' : 'NO MEDKITS', '#a79dc2', 60, 40, true);
  }
}
function nearNPC(p) {
  if (!G.den) return null;
  for (const n of NPCS) if (Math.abs(n.x - p.x) < 24 && Math.abs(208 - p.y) < 26) return n;
  return null;
}
function upRunner(p) {
  const I = INP[p.idx] || INP[0],
    D = p.D;
  p.t++;
  if (p.inv > 0) p.inv--;
  if (p.flash > 0) p.flash--;
  const wasAir = p.z > 0;
  physics(p);
  const rg = has(p, 'swalk') && spiritNear(p) ? Math.max(1, Math.round(D.regen / 1.5)) : D.regen; // Spirit Walk
  if (p.mp < p.maxMp && G.t % rg === 0) p.mp++;
  // say so when a passive skill switches on (the HUD frames the health bar while it lasts)
  if (G.t % 6 === 0 && p.state !== 'dead') {
    const tags = skillTags(p),
      was = p.tagsOn || '';
    for (const t of tags) if (!was.split(',').includes(t.k)) say(p, t.n, t.col, 70, 40, true);
    p.tagsOn = tags.map(t => t.k).join(',');
  }
  if (p.state === 'dead') {
    if (p.t > 100) respawn(p);
    return;
  }
  if (p.state === 'held') return heldTick(p, I);
  if (p.state === 'down') {
    if (p.t > (hasTech(p, 'recoil') ? 25 : 50)) {
      setS(p, 'idle');
      p.inv = 60;
    }
    return;
  }
  if (p.state === 'hurt') {
    if (p.t > 15) setS(p, 'idle');
    return;
  }
  if ((p.state === 'jump' || p.state === 'jkick') && wasAir && p.z === 0) setS(p, 'idle');
  if (I.pressed.item) useItem(p);
  if (p.buffT > 0) {
    p.buffT--;
    if (G.t % 4 === 0)
      G.parts.push({
        x: p.x + rand(-8, 8),
        y: p.y,
        z: rand(5, 40),
        vx: 0,
        vy: 0,
        vz: 0.6,
        life: 14,
        c: '#ff6a3d',
        sz: 2
      });
  }
  if (p.freeAmmo > 0) p.freeAmmo--;
  if (p.shieldT > 0) {
    p.shieldT--;
    if (p.shieldT === 0) p.shield = 0;
  }
  // hold PUNCH to charge a heavy blow; release to swing
  const canCharge = !G.den && !p.holding && p.state !== 'grab' && p.z === 0;
  // Settings → Heavy blow: Double-tap. Two quick punches start the charge without holding; the next punch swings
  if (prefs.heavyTap) {
    if (I.pressed.punch && p.tapCharge) {
      p.tapCharge = false;
      I.pressed.punch = false; // this press is the release, not another jab
    } else if (I.pressed.punch && canCharge) {
      if (G.t - (p.lastTapP === undefined ? -99 : p.lastTapP) < 16) p.tapCharge = true;
      p.lastTapP = G.t;
    }
    if (!canCharge) p.tapCharge = false;
  } else p.tapCharge = false;
  if ((prefs.heavyTap ? p.tapCharge : I.held.punch) && canCharge) {
    const c0 = p.chargeT || 0;
    p.chargeT = c0 + (setOn(p, 'rustline', 3) ? 1.5 : 1); // the Rustline set charges faster
    if (c0 < 32 && p.chargeT >= 32) {
      sfx.zap();
      G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 2, c: '#ff3d8b', life: 14, max: 14, r: 22 });
    }
  } else {
    if ((p.chargeT || 0) >= 32 && canCharge && ['idle', 'walk', 'punch'].includes(p.state)) {
      setS(p, 'heavy');
      tip('charge2', 'Heavy blows break guards and knock everyone in front of you down.');
    }
    p.chargeT = 0;
  }
  if (I.pressed.swap && p.spells.length > 1) {
    p.spell = (p.spell + 1) % p.spells.length;
    sfx.click();
    say(p, SPELLS[p.spells[p.spell]].name.toUpperCase(), '#45d2ff', 60, 40, true);
  }
  // grab
  if (p.state === 'grab') {
    const e = p.grab;
    if (!e || e.state !== 'grabbed') {
      releaseGrab(p);
      return;
    }
    e.x = p.x + p.face * 12;
    e.y = p.y;
    e.face = -p.face;
    if (p.t > (hasTech(p, 'grip') ? 180 : 100)) {
      releaseGrab(p);
      return;
    }
    // Double Dragon's grab. With no direction pushed, punch only punches (jab, jab, hook) and kick only uses
    // the legs (knee, knee, knee lift). Push a direction and either one throws that way. Jump takes them up
    // with you. The direction you walked in with doesn't count until you let go of it or change it.
    const hx = (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0),
      hy = (I.held.down ? 1 : 0) - (I.held.up ? 1 : 0);
    if (!hx && !hy) p.grabArmed = true;
    const pushed = (hx || hy) && (p.grabArmed || hx !== p.grabLockX || hy !== p.grabLockY);
    p.grabDir = !!pushed;
    const gm = (has(p, 'brute') ? 1.5 : 1) * (hasTech(p, 'grip') ? 1.4 : 1);
    if ((I.pressed.punch || I.pressed.kick) && pushed) {
      throwGrabbed(p, e, hx, hy, false);
    } else if (I.pressed.punch) {
      p.gp = (p.gp || 0) + 1;
      p.grabHit = 'punch';
      p.kneeT = 8;
      if (p.gp >= 3) {
        // the hook: down they go
        hurt(e, (6 + D.melee * 0.7) * gm, p.face, { kd: true, kb: 7, src: p, ax: p.x, melee: true });
        p.grab = null;
        setS(p, 'idle');
      } else hurt(e, (3 + D.melee * 0.4) * gm, p.face, { src: p, ax: p.x, melee: true });
    } else if (I.pressed.kick) {
      p.knees++;
      p.grabHit = 'knee';
      p.kneeT = 8;
      if (p.knees >= 3) {
        // the knee lift: up into the air, ready for a jump kick on the way down
        hurt(e, (7 + D.melee * 0.7) * gm, p.face, { kd: true, kb: 2, src: p, ax: p.x });
        if (e.state === 'down') {
          e.vz = 4.6;
          e.vx = p.face * 0.8;
          e.react = 'launch';
        }
        p.grab = null;
        setS(p, 'idle');
      } else hurt(e, (4 + D.melee * 0.45) * gm, p.face, { src: p, ax: p.x, melee: true });
    } else if (I.pressed.dodge && hasTech(p, 'slam')) {
      // Grand slam: swing them round by the collar through everyone close, then let go
      p.slamHit = [];
      setS(p, 'gslam');
      sfx.heavy();
      return;
    } else if (I.pressed.jump) {
      // up with them: push a direction in the air to throw that way; land without one to pile drive
      // (for those who can) or body slam
      p.gjDir = pushed ? [hx, hy] : null;
      p.vz = canPile(p) ? 5 : 4.4;
      p.z = 1;
      setS(p, canPile(p) ? 'pdrive' : 'jthrow');
      sfx.jump();
      return;
    }
    if (p.kneeT > 0) p.kneeT--;
    return;
  }
  if (p.state === 'mach' || p.state === 'dragon') return flurryTick(p, I, D);
  if (p.state === 'gslam') return slamTick(p, D);
  if (p.state === 'jthrow' || p.state === 'pdrive') return grabJumpTick(p, I, D);
  const busy = {
    stomp: 20,
    dashp: 22,
    slide: 24,
    punch: 13,
    upper: 20,
    kick: 20,
    shoot: 13,
    cast: 24,
    lift: 10,
    throw: 16,
    roll: 22,
    heavy: 24,
    dance: 26
  };
  if (busy[p.state]) {
    const t = p.t,
      m = D.melee,
      R = D.reach;
    const C = p.club && CLUBS[p.club.kind];
    if (
      !C &&
      !G.den &&
      heavyLook(p) === 'blade' &&
      t === (p.state === 'punch' ? 4 : p.state === 'upper' ? 6 : -1)
    )
      sfx.slash();
    if (p.state === 'punch' && t === 4 && !G.den) {
      if (C) {
        if (strike(p, 22 + R + C.reach, 4 + m * 0.65 + C.dmg, { kb: C.kb, club: true })) clubWear(p);
        else sfx.whiff();
      } else if (!strike(p, 22 + R, 4 + m * 0.65, { breaker: has(p, 'breaker') || D.breaker })) sfx.whiff();
    }
    if (p.state === 'upper' && t === 6 && !G.den && p.arch === 'adept') chiBlast(p);
    if (p.state === 'punch' && t === 4 && !G.den && p.chiT > 0 && p.chiPunch) chiBlast(p); // adept mastery III
    if (p.state === 'upper' && t === 6 && !G.den) {
      if (C) {
        if (strike(p, 24 + R + C.reach, 8 + m * 0.9 + C.dmg * 1.3, { kd: true, kb: C.kb + 2, club: true }))
          clubWear(p);
        else sfx.whiff();
      } else if (
        !strike(p, 24 + R, 8 + m * 0.9, { kd: true, kb: 6, breaker: has(p, 'breaker') || D.breaker })
      )
        sfx.whiff();
    }
    if (p.state === 'kick' && t === 7 && !G.den) {
      if (!strike(p, 30 + R * 0.6, 6 + m * 0.8, { kb: hasTech(p, 'piston') ? 11 : 7, breaker: true }))
        sfx.whiff();
    }
    if (p.state === 'shoot') {
      const g = p.eq.gun,
        q = (has(p, 'quick') ? 0.7 : 1) * (g ? g.speed || 1 : 1), // Quickdraw and Swift fire every round, sooner
        T = n => t === Math.round(n * q);
      if (g) {
        if (g.fire === 'burst') {
          if (T(2) || T(6) || T(10)) fireBullet(p, D.gun, p.z + 27);
        } else if (g.fire === 'auto') {
          if (T(2) || T(5) || T(8) || T(11)) fireBullet(p, D.gun, p.z + 27);
        } else if (T(3)) fireBullet(p, D.gun, p.z + 27, g.fire);
        if (T(3) && g.gmod === 'ugl' && G.t - (p.uglT === undefined ? -9999 : p.uglT) >= 1200) {
          p.uglT = G.t;
          if (!(p.freeAmmo > 0)) p.ammo++; // the launcher has its own round
          fireBullet(p, D.gun * 1.3 + 10, p.z + 30, 'grenade');
          say(p, 'GRENADE OUT', '#ff6a3d', 60, 30, true);
        }
      }
    }
    if (p.state === 'cast' && t === 10) castSpell(p);
    if (p.state === 'stomp' && t === 7) stompHit(p, D);
    // off a sprint: a shoulder charge, or a slide along the ground; each lands once
    if (p.state === 'dashp' || p.state === 'slide') {
      const sl = p.state === 'slide';
      if (t < (sl ? 16 : 12)) p.x += p.face * (sl ? 3.6 - t * 0.15 : 3.3);
      if (!p.didHit && t >= 3 && t <= (sl ? 16 : 12))
        if (
          strike(p, (sl ? 26 : 22) + D.reach * 0.5, (sl ? 6 : 7) + D.melee * (sl ? 0.8 : 0.95), {
            kd: true,
            kb: sl ? 7 : 10,
            big: !sl,
            breaker: true
          })
        )
          p.didHit = true;
    }
    if (p.state === 'throw' && t === 4 && p.holding) throwProp(p);
    if (p.state === 'roll') {
      p.x += p.rdx * 3.3;
      p.y += p.rdy * 1.8;
    }
    if (p.state === 'heavy') heavyMove(p, t, m, R);
    if (p.state === 'heavy' && t === 9 && !HEAVY_OWN[heavyLook(p)]) {
      let hh = strike(p, 34 + R, 14 + m * 1.4, { kd: true, kb: 10, breaker: true, big: true });
      if (has(p, 'whirl')) {
        p.face *= -1;
        hh = strike(p, 30 + R, 12 + m * 1.2, { kd: true, kb: 8, breaker: true, big: true }) || hh;
        p.face *= -1;
        G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 20, c: '#ff3d8b', life: 12, max: 12, r: 34 });
      }
      if (legOf(p, 'weapon') === 'maul')
        explode({ x: p.x + p.face * 34, y: p.y, z: 4, dmg: 12 + m * 0.8, src: p }, { gun: true });
      if (p.eq.weapon && p.eq.weapon.look === 'hammer') {
        G.fx.push({ k: 'ring', x: p.x + p.face * 30, y: p.y, z: 2, c: '#b98cff', life: 16, max: 16, r: 46 });
        for (const e of G.ents)
          if (
            e.team === 1 &&
            e.state !== 'dead' &&
            !e.d.fly &&
            !e.d.boss &&
            !e.d.heavy && // walkers never fall
            !e.d.passive &&
            e.state !== 'down' &&
            Math.abs(e.x - p.x - p.face * 30) < 50 &&
            Math.abs(e.y - p.y) < 22
          ) {
            setS(e, 'down');
            e.vz = 2.4;
            e.vx = Math.sign(e.x - p.x) * 1.5;
          }
      }
      if (!hh) sfx.whiff();
      G.shake = Math.max(G.shake, 4);
    }
    if (p.state === 'dance') {
      p.x += p.face * 6.5;
      if (t % 2 === 0)
        G.parts.push({
          x: p.x - p.face * 8,
          y: p.y,
          z: rand(10, 40),
          vx: -p.face,
          vy: 0,
          vz: 0,
          life: 12,
          c: '#e9f6ff',
          sz: 2.5
        });
      for (const e of G.ents) {
        if (e.team !== 1 || e.state === 'dead' || p.danceHit.includes(e)) continue;
        if (Math.abs(e.x - p.x) < 24 && Math.abs(e.y - p.y) < 14) {
          p.danceHit.push(e);
          hurt(e, (20 + D.melee * 1.2) * (p.danceMul || 1), p.face, {
            kd: true,
            big: true,
            src: p,
            ax: p.x,
            breaker: true,
            air: true,
            col: '#e9f6ff'
          });
        }
      }
    }
    if (t >= busyFor(p, busy)) setS(p, 'idle');
    p.y = clamp(p.y, FY0 + 6, FY1);
    clampX(p);
    return;
  }
  let dx = (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0),
    dy = (I.held.down ? 1 : 0) - (I.held.up ? 1 : 0);
  // Turbo calves: tap a direction twice to sprint, for as long as you hold it
  if (hasTech(p, 'turbo') && !p.holding) {
    if (dx && dx !== p.lastDx) {
      if (dx === p.tapDx && G.t - (p.tapT || -99) < 15 && !G.den) {
        p.sprint = true;
        sfx.roll();
      }
      p.tapDx = dx;
      p.tapT = G.t;
    }
    if (!dx || (p.sprint && dx !== p.face)) p.sprint = false;
  } else p.sprint = false;
  p.lastDx = dx;
  const air = p.z > 0 || p.vz > 0,
    spd =
      D.spd *
      (p.holding ? 0.75 : 1) *
      ((p.chargeT || 0) > 12 ? 0.5 : 1) *
      (p.buffT > 0 ? 1.2 : 1) *
      (p.sprint ? 1.85 : 1);
  p.x += dx * (air ? spd + 0.15 : spd);
  p.y += dy * (air ? 0.6 : spd * 0.63);
  if (dx) p.face = dx;
  // a flying kick lands once (twice with spring tendons, a moment apart)
  if (p.state === 'jkick' && (p.didHit || 0) < (hasTech(p, 'spring') ? 2 : 1) && G.t - (p.jkT || -99) > 10) {
    if (strike(p, 26 + D.reach * 0.5, 7 + D.melee * 0.9, { kd: true, air: true, kb: 6 })) {
      p.didHit = (p.didHit || 0) + 1;
      p.jkT = G.t;
    }
  }
  if (!air) {
    if (p.holding) {
      if (I.pressed.punch || I.pressed.gun) {
        setS(p, 'throw');
      } else if (I.pressed.kick) {
        dropProp(p);
      } else {
        const mv = dx || dy;
        if (mv) {
          if (p.state !== 'walk') setS(p, 'walk');
          p.walk += spd / 1.75;
        } else if (p.state !== 'idle') setS(p, 'idle');
      }
    } else if ((I.pressed.special || (I.pressed.punch && I.pressed.kick)) && (p.sp || 0) >= 100 && !G.den) {
      doSpecial(p);
    } else if (I.pressed.special && !G.den) {
      sfx.click();
      say(p, '★ ' + Math.floor(p.sp || 0) + '%', '#ffc63d', 56, 30, true);
    } else if (I.pressed.dodge) {
      p.rdx = dx || (dy ? 0 : p.face);
      p.rdy = dy;
      if (p.rdx) p.face = p.rdx;
      setS(p, 'roll');
      sfx.roll();
    } else if (I.pressed.jump) {
      p.vz = hasTech(p, 'spring') ? 5.6 : 4.7;
      setS(p, 'jump');
      sfx.jump();
    } else if (I.pressed.punch) {
      const npc = nearNPC(p);
      if (npc) {
        openNPC(npc.id);
        return;
      }
      const door = nearDoor(p);
      if (
        door &&
        !G.ents.some(e => e.team === 1 && e.state !== 'dead' && !e.d.passive && Math.abs(e.x - p.x) < 70)
      ) {
        openDoor(door);
        return;
      }
      if (
        nearTrader(p) &&
        !G.ents.some(e => e.team === 1 && e.state !== 'dead' && !e.d.passive && Math.abs(e.x - p.x) < 70)
      ) {
        openTrader();
        return;
      }
      if (heistPunch(p)) return; // the vault's lock
      const prop = !G.den && G.props.find(o => Math.abs(o.x - p.x) < 16 && Math.abs(o.y - p.y) < 9);
      const foeNear = G.ents.some(
        e =>
          e.team === 1 &&
          !e.d.passive &&
          e.state !== 'dead' &&
          Math.abs(e.y - p.y) < 10 &&
          (e.x - p.x) * p.face > -4 &&
          (e.x - p.x) * p.face < 30
      );
      const downed = !G.den && !prop && haulTarget(p);
      const hk = !G.den && hackTarget(p);
      if (hk) {
        hackFoe(p, hk); // a shorted-out drone or turret: turn it
        return;
      }
      if (prop && isClub(prop) && !p.sprint && (!foeNear || !p.club)) {
        // (out of a sprint, PUNCH is always the shoulder charge)
        takeClub(p, prop); // a street weapon: grab it even mid-fight
        setS(p, 'lift');
        p.t = 8; // a quick scoop, not a two-handed lift
        return;
      }
      if (downed) {
        haulUp(p, downed);
        return;
      } else if (p.sprint && !prop) {
        p.sprint = false;
        p.didHit = false;
        setS(p, 'dashp');
        sfx.heavy();
      } else if (prop && !foeNear && !isClub(prop)) {
        G.props.splice(G.props.indexOf(prop), 1);
        p.holding = prop;
        setS(p, 'lift');
        sfx.grab();
      } else {
        if (G.t - p.lastPunch < (hasTech(p, 'servo') ? 42 : 30)) p.combo++;
        else p.combo = 1;
        p.lastPunch = G.t;
        if (p.combo >= 3) {
          p.combo = 0;
          if (hasTech(p, 'mach') && !G.den && !p.club) startFlurry(p, 'mach');
          else setS(p, 'upper');
        } else setS(p, 'punch');
      }
    } else if (I.pressed.kick) {
      const down = hasTech(p, 'heel') && !G.den && downedNear(p);
      if (G.t - (p.lastKick || -99) < 34) p.kcombo = (p.kcombo || 0) + 1;
      else p.kcombo = 1;
      p.lastKick = G.t;
      if (p.sprint) {
        p.sprint = false;
        p.didHit = false;
        setS(p, 'slide');
        sfx.roll();
      } else if (down) setS(p, 'stomp');
      else if (p.kcombo >= 3 && hasTech(p, 'dragon') && !G.den) {
        p.kcombo = 0;
        startFlurry(p, 'dragon');
      } else setS(p, 'kick');
    } else if (I.pressed.gun && !G.den && ARCH[p.arch] && ARCH[p.arch].noGun) {
      sfx.click();
      say(p, 'ADEPTS FIGHT BARE', '#ffc63d', 56, 40, true);
    } else if (I.pressed.gun && !G.den && modOn('brawl')) {
      sfx.click();
      say(p, 'GUNS LOCKED', '#ffc63d', 56, 40, true);
    } else if (I.pressed.gun && !G.den) {
      if (!p.eq.gun) {
        sfx.click();
        say(p, 'NO GUN', '#ffc63d', 56, 40, true);
      } else if (p.ammo > 0 || p.freeAmmo > 0) {
        G.gunUsed = true;
        setS(p, 'shoot');
      } else {
        sfx.click();
        say(p, 'NO AMMO', '#ffc63d', 56, 40, true);
      }
    } else if (I.pressed.spell && !G.den) {
      const sp = SPELLS[p.spells[p.spell]],
        cst = spellCost(p, sp),
        free = has(p, 'archon') && (p.casts || 0) % 4 === 3;
      if (free || p.mp >= cst) {
        if (!free) p.mp -= cst;
        p.casts = (p.casts || 0) + 1;
        p.archonNow = free;
        if (free) say(p, 'ARCHON', '#b98cff', 70, 34, true);
        setS(p, 'cast');
        sfx.spell();
      } else {
        sfx.click();
        say(p, 'NO MANA', '#45d2ff', 56, 40, true);
      }
    } else {
      if (!G.den && tryGrab(p, dx)) return;
      const mv = dx || dy;
      if (mv) {
        if (p.state !== 'walk') setS(p, 'walk');
        p.walk += spd / 1.75;
      } else if (p.state !== 'idle') setS(p, 'idle');
    }
  } else if (p.state === 'jump' && I.pressed.punch && p.club && !G.den) {
    throwClub(p); // a street weapon thrown from the air
  } else if (p.state === 'jump' && (I.pressed.punch || I.pressed.kick)) {
    p.state = 'jkick';
    p.didHit = 0;
  }
  p.y = clamp(p.y, FY0 + 6, FY1);
  clampX(p);
}
/* ---------- River City moves from Doc's chrome ---------- */
// Mach fists and dragon feet: the third quick punch (or kick) becomes a flurry that lasts as long as you
// keep mashing, with a finisher when you stop. Flurry hits daze but never knock down on their own.
function startFlurry(p, st) {
  p.flurT = 30;
  setS(p, st);
  say(p, st === 'mach' ? 'MACH FISTS' : 'DRAGON FEET', '#45d2ff', 40, 30, true);
}
function flurryTick(p, I, D) {
  const kick = p.state === 'dragon';
  if (I.pressed[kick ? 'kick' : 'punch']) p.flurT = Math.min(72, p.flurT + 11);
  p.flurT--;
  if (p.t % (kick ? 5 : 4) === 2) {
    const R = D.reach,
      m = D.melee,
      hit = kick
        ? strike(p, 30 + R * 0.6, 3.4 + m * 0.4, { flurry: true, kb: 1.5, breaker: true })
        : strike(p, 22 + R, 2.5 + m * 0.33, { flurry: true, kb: 1 });
    if (!hit && p.t % 8 === 2) sfx.whiff();
  }
  p.x += p.face * 0.3; // stepping in after them, so the flurry doesn't push them out of reach
  if (p.flurT <= 0) setS(p, kick ? 'kick' : 'upper'); // the finisher
  p.y = clamp(p.y, FY0 + 6, FY1);
  clampX(p);
}
// Grand slam: the held foe swings round once, flattening everyone it passes through, then flies off
function slamTick(p, D) {
  const e = p.grab,
    T = 30;
  if (!e || e.state !== 'grabbed') {
    p.grab = null;
    setS(p, 'idle');
    return;
  }
  const a = (p.t / T) * Math.PI * 2;
  e.x = p.x + Math.cos(a) * 18 * p.face;
  e.y = clamp(p.y + Math.sin(a) * 7, FY0 + 6, FY1);
  e.z = 10 + Math.sin(a) * 4;
  for (const o of G.ents) {
    if (o === e || o.team !== 1 || o.state === 'dead' || p.slamHit.includes(o)) continue;
    if (Math.abs(o.x - e.x) < 20 && Math.abs(o.y - e.y) < 12) {
      p.slamHit.push(o);
      hurt(o, (10 + D.melee * 0.8) * (hasTech(p, 'gyro') ? 1.5 : 1), Math.sign(o.x - p.x) || p.face, {
        kd: true,
        big: true,
        src: p,
        ax: p.x
      });
    }
  }
  if (p.t >= T) {
    p.grab = null;
    setS(p, 'throw');
    setS(e, 'down');
    e.vz = 3.6;
    e.vx = p.face * (hasTech(p, 'gyro') ? 6.4 : 5);
    e.x = p.x + p.face * 10;
    e.thrown = p;
    e.thrownHit = p.slamHit.slice();
    sfx.heavy();
    G.shake = Math.max(G.shake, 5);
  }
}
// who can pile drive: street samurai and adepts know how; anyone else needs the implant
const canPile = p => p.arch === 'samurai' || p.arch === 'adept' || hasTech(p, 'pile');
// up with them, and down: a jump throw hurls them at the street ahead; a pile driver takes them up and over
// and drives them head-first into the street, with a shockwave for anyone close
function grabJumpTick(p, I, D) {
  const e = p.grab,
    pile = p.state === 'pdrive';
  if (!e || e.state !== 'grabbed') {
    if (e) e.flip = false;
    p.grab = null;
    if (p.z <= 0) setS(p, 'idle');
    return;
  }
  const gm = (has(p, 'brute') ? 1.5 : 1) * (hasTech(p, 'gyro') ? 1.5 : 1);
  // carried: upside down overhead for a pile driver, out in front otherwise
  e.x = p.x + p.face * (pile ? 3 : 10);
  e.y = p.y;
  e.z = p.z + (pile ? 68 : 8); // a flipped figure turns about its waist: this puts their head over your hands
  e.flip = pile;
  // a direction in the air throws them that way (one pushed before the jump, at the top of it)
  const hx = (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0),
    hy = (I.held.down ? 1 : 0) - (I.held.up ? 1 : 0);
  const dir = p.t > 2 && (hx || hy) ? [hx, hy] : p.gjDir && p.vz <= 0.4 ? p.gjDir : null;
  if (dir) {
    e.flip = false;
    e.z = p.z + 8;
    throwGrabbed(p, e, dir[0], dir[1], true);
    setS(p, 'jump');
    return;
  }
  if (p.t > 4 && p.z <= 0) {
    e.flip = false;
    e.z = 0;
    p.grab = null;
    if (pile) {
      // head-first into the street, with a shockwave for anyone close
      hurt(e, (16 + D.melee * 1.5) * gm, p.face, { kd: true, big: true, air: true, src: p, ax: p.x, kb: 2 });
      for (const o of G.ents)
        if (
          o !== e &&
          o.team === 1 &&
          o.state !== 'dead' &&
          Math.abs(o.x - p.x) < 40 &&
          Math.abs(o.y - p.y) < 14
        )
          hurt(o, (6 + D.melee * 0.5) * gm, Math.sign(o.x - p.x) || 1, {
            kd: true,
            air: true,
            src: p,
            ax: p.x
          });
      G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 2, c: '#ffc63d', life: 18, max: 18, r: 44 });
      burst(p.x, p.y, 2, '#8a7a9a', 16);
      G.shake = Math.max(G.shake, 9);
      sfx.boom();
      say(p, 'PILE DRIVER', '#ffc63d', 50, 40, true);
      if (G.training) G.tf.slam = true;
    } else {
      // a body slam on the street in front of you
      e.x = p.x + p.face * 14;
      hurt(e, (10 + D.melee * 0.9) * gm, p.face, { kd: true, big: true, air: true, src: p, ax: p.x, kb: 2 });
      G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 2, c: '#a79dc2', life: 14, max: 14, r: 26 });
      G.shake = Math.max(G.shake, 6);
      sfx.heavy();
      say(p, 'BODY SLAM', '#ffc63d', 40, 30, true);
      if (G.training) G.tf.slam = true;
    }
    setS(p, 'idle');
    p.inv = Math.max(p.inv, 12);
  }
}
// a throw from a grab, on the ground or from the air: forward, back over the shoulder (lands harder),
// up or down into another lane (bowling over whoever stands there), or a diagonal of those
function throwGrabbed(p, e, hx, hy, air) {
  const gy = hasTech(p, 'gyro');
  p.grab = null;
  if (G.training) G.tf.threw = true;
  if (!air) setS(p, 'throw');
  setS(e, 'down');
  e.thrown = p;
  e.thrownHit = [];
  e.laneV = 0;
  e.hardLand = air ? 1.4 : 1;
  e.z = Math.max(e.z, 8);
  if (hx === -p.face) {
    e.x = p.x - p.face * 6;
    e.z = Math.max(e.z, 16);
    e.vz = air ? 1.5 : 4.2;
    e.vx = -p.face * (gy ? 4.6 : 3.2);
    e.laneV = hy * 1.4;
    e.hardLand *= 1.6;
    p.face = -p.face;
    say(p, 'OVER THE SHOULDER', '#ffc63d', 40, 30, true);
  } else if (hy && !hx) {
    e.x = p.x + p.face * 6;
    e.z = Math.max(e.z, 10);
    e.vz = air ? 1.5 : 3.6;
    e.vx = p.face * 1.2;
    e.laneV = hy * (gy ? 2.8 : 2.1);
  } else {
    e.x = p.x + p.face * 8;
    e.vz = air ? -0.5 : gy ? 3.9 : 3.4;
    e.vx = p.face * (gy ? 6.4 : 4.6) * (hy ? 0.8 : 1);
    e.laneV = hy * 1.6;
  }
  sfx.heavy();
}
// Heel stomp: a kick aimed at someone on the ground
const downedNear = p =>
  G.ents.find(
    e =>
      e.team === 1 &&
      e.state === 'down' &&
      !e.d.passive &&
      e.z <= 2 &&
      Math.abs(e.x - (p.x + p.face * 10)) < 20 &&
      Math.abs(e.y - p.y) < 10
  );
function stompHit(p, D) {
  const e = downedNear(p);
  if (!e) return sfx.whiff();
  hurt(e, 9 + D.melee * 1.1, p.face, { air: true, kd: true, src: p, ax: p.x, melee: true, kb: 1 });
  G.shake = Math.max(G.shake, 4);
  burst(e.x, e.y, 2, '#ffe28a', 8);
  sfx.heavy();
}
// how long a busy move keeps you busy: guns with Quickdraw, and fists and feet with chrome, recover sooner
function busyFor(p, busy) {
  const s = p.state;
  if (s === 'shoot' && has(p, 'quick'))
    return Math.round(busy.shoot * 0.7 * ((p.eq.gun && p.eq.gun.speed) || 1));
  const w = p.eq && p.eq.weapon,
    g = p.eq && p.eq.gun;
  let n = busy[s];
  if ((s === 'punch' || s === 'upper') && hasTech(p, 'servo')) n *= 0.66;
  if (s === 'kick' && hasTech(p, 'piston')) n *= 0.66;
  if ((s === 'punch' || s === 'upper') && w && w.speed && !p.club) n *= w.speed; // a Swift weapon
  if ((s === 'punch' || s === 'upper') && p.club) n *= 1.15; // a street weapon swings a little slower
  if (s === 'shoot' && g && g.speed) n *= g.speed; // a Swift gun
  return Math.round(n);
}
// Weapon-specific heavy blows. Looks listed in HEAVY_OWN replace the standard swing at frame 9; the rest
// (baton, axe, hammer) add their effect on top of it.
const HEAVY_OWN = { blade: 1, knucks: 1, whip: 1 };
const heavyLook = p => (p.eq.weapon && p.eq.weapon.look) || null;
function heavyMove(p, t, m, R) {
  const look = heavyLook(p),
    big = { kd: true, kb: 10, breaker: true, big: true };
  if (look === 'blade') {
    // dash forward through the crowd, cutting twice
    if (t >= 3 && t <= 12) {
      p.x += p.face * 5.5;
      clampX(p);
      if (t % 2)
        G.parts.push({
          x: p.x - p.face * 10,
          y: p.y,
          z: rand(14, 36),
          vx: -p.face,
          vy: 0,
          vz: 0,
          life: 10,
          c: '#45d2ff',
          sz: 2
        });
    }
    if (t === 6 || t === 12) {
      if (strike(p, 30 + R, 10 + m * 1.1, big)) p.hvHit = true;
      if (t === 12) {
        if (!p.hvHit) sfx.whiff();
        p.hvHit = false;
        G.shake = Math.max(G.shake, 3);
      }
    }
  } else if (look === 'knucks') {
    // three fast hits, the last one knocks down
    if (t === 5 || t === 9) strike(p, 24 + R, 6 + m * 0.6, { breaker: true, kb: 2 });
    if (t === 13) {
      if (!strike(p, 26 + R, 10 + m * 0.9, Object.assign({}, big, { kb: 8 }))) sfx.whiff();
      G.shake = Math.max(G.shake, 3);
    }
  } else if (look === 'whip' && t === 9) {
    // yank the nearest enemy in your lane from up to 130 px away, then hit it
    let best = null;
    for (const e of G.ents) {
      if (e.team !== 1 || e.state === 'dead' || e.state === 'down' || e.d.boss || e.d.passive || e.d.fly)
        continue;
      const dx = (e.x - p.x) * p.face;
      if (dx < 20 || dx > 130 || Math.abs(e.y - p.y) > 16) continue;
      if (!best || dx < (best.x - p.x) * p.face) best = e;
    }
    if (best) {
      best.x = p.x + p.face * 24;
      best.y = p.y;
      G.fx.push({ k: 'ring', x: best.x, y: best.y, z: 24, c: '#b98cff', life: 10, max: 10, r: 18 });
      say(p, 'GET OVER HERE', '#b98cff', 60, 30, true);
    }
    if (!strike(p, 34 + R, 13 + m * 1.3, big)) sfx.whiff();
    G.shake = Math.max(G.shake, 4);
  } else if (look === 'baton' && t === 9) {
    for (const e of G.ents) {
      if (e.team !== 1 || e.state === 'dead' || (e.d && e.d.passive)) continue;
      const dx = (e.x - p.x) * p.face;
      if (dx < -6 || dx > 40 + R || Math.abs(e.y - p.y) > 12) continue;
      e.cool = Math.max(e.cool || 0, 150);
      G.texts.push({ x: e.x, y: e.y, z: e.z + 62, s: 'STUN', c: '#45d2ff', life: 28, sm: true });
    }
    G.fx.push({ k: 'ring', x: p.x + p.face * 26, y: p.y, z: 20, c: '#45d2ff', life: 12, max: 12, r: 30 });
  } else if (look === 'axe' && t === 9 && !has(p, 'whirl')) {
    // a full swing that also catches anyone behind you
    p.face *= -1;
    strike(p, 28 + R, 10 + m * 1.0, { kd: true, kb: 8, breaker: true, big: true });
    p.face *= -1;
    G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 20, c: '#ff6a3d', life: 12, max: 12, r: 34 });
  }
}
// Adept: every uppercut throws a short-range blast of chi down the lane
function chiBlast(p) {
  G.projs.push({
    k: 'bolt',
    tint: 'chi',
    team: 0,
    src: p,
    x: p.x + p.face * 14,
    y: p.y,
    z: p.z + 26,
    vx: p.face * 5.5,
    dmg: 6 + (p.D.a.mag || 0) * 2,
    life: 26,
    r: 5,
    kd: true
  });
}
// Co-op revive: stand next to where your partner fell for 2.5 seconds without getting hit
const REVIVE_T = 150;
function reviveTick() {
  for (const q of PL) {
    if (!q.out || q.outX == null) continue;
    const h = alive().find(p => Math.abs(p.x - q.outX) < 26 && Math.abs(p.y - q.outY) < 14);
    if (!h || h.state === 'hurt' || h.state === 'down') {
      q.revT = Math.max(0, (q.revT || 0) - 2);
      continue;
    }
    q.revT = (q.revT || 0) + 1;
    if (q.revT === 1) tip('revive', 'Stay next to your partner to bring them back.');
    if (q.revT >= REVIVE_T) revive(q, h);
  }
}
function revive(q, h) {
  q.out = false;
  q.dead = false;
  q.lives = 0;
  q.hp = Math.round(q.maxHp * 0.4);
  q.mp = Math.max(q.mp, Math.round(q.maxMp / 3));
  q.x = q.outX;
  q.y = q.outY;
  q.z = 0;
  q.vx = q.vz = 0;
  q.inv = 120;
  q.outX = null;
  q.revT = 0;
  setS(q, 'idle');
  G.ents.push(q);
  feat('revive');
  sfx.level();
  buzz(30);
  G.fx.push({ k: 'ring', x: q.x, y: q.y, z: 20, c: '#7dffb0', life: 24, max: 24, r: 40 });
  say(q, 'BACK IN IT', '#7dffb0', 80, 70);
  if (h) say(h, 'GOT YOU', '#7dffb0', 60, 50, true);
}
function clampX(p) {
  if (G.den || (G.world && !G.dun) || shiftOn())
    p.x = clamp(p.x, G.camX + 10, Math.min(curS().len - 10, G.camX + W - 10));
  else p.x = clamp(p.x, G.camX + 10, G.camX + W - 10);
}
function respawn(p) {
  if (G.training) {
    p.hp = p.maxHp;
    setS(p, 'idle');
    p.dead = false;
    p.inv = 90;
    return;
  }
  p.lives--;
  G.stageLost = (G.stageLost || 0) + 1;
  if (PARTY.contract && PARTY.contract.key === 'ghost' && !PARTY.contract.done) PARTY.contract.failed = true;
  if (p.lives < 0) {
    p.lives = 0;
    p.out = true;
    if (!G.training && active().length) {
      p.outX = p.x;
      p.outY = p.y;
      p.revT = 0;
    }
    G.ents = G.ents.filter(e => e !== p);
    if (!active().length) {
      if (G.flight && G.flight.roof) {
        roofEnd(false);
        return;
      }
      if (heistRoom()) {
        heistDown();
        return;
      }
      if (G.arena) {
        arenaOver();
        return;
      }
      if (G.world) {
        worldWipe();
        return;
      }
      if (gauntOn()) {
        gauntEnd(false);
        return;
      }
      logRun(
        'Campaign',
        'Flatlined',
        'district ' +
          (G.stage + 1) +
          (G.muts && G.muts.length ? ' · ' + G.muts.map(k => MUTS[k]).join(', ') : '')
      );
      musicPlay(null);
      M.cur = null;
      setMode('over');
    } else say(active()[0], p.name + ' IS OUT', '#ff3d8b', 80, 90);
    return;
  }
  p.hp = p.maxHp;
  p.mp = Math.max(p.mp, Math.round(p.maxMp / 2));
  setS(p, 'idle');
  p.dead = false;
  p.inv = 120;
  p.z = 30;
  p.vz = 0;
  p.vx = 0;
  for (const e of G.ents)
    if (e.team === 1 && e.state !== 'dead' && Math.abs(e.x - p.x) < 70)
      hurt(e, 4, e.x > p.x ? 1 : -1, { kd: true, kb: 16 });
  say(p, 'BACK IN', '#45d2ff', 70, 60);
}
function fireBullet(src, dmg, z, spread) {
  const fire = typeof spread === 'string' ? spread : spread ? 'spread' : 'single';
  spread = fire === 'spread';
  if (G.training && src.team === 0) G.tf.shot = true;
  if (src.team === 0) {
    if (src.freeAmmo > 0) sfx.shot();
    else {
      if (src.ammo <= 0) return;
      if (!(legOf(src, 'gun') === 'wyrmfang' && Math.random() < 0.5)) src.ammo--;
      sfx.shot();
    }
  } else sfx.zap();
  const gb = src.team === 0 && src.eq && src.eq.gun ? src.eq.gun.base : null,
    gk = gb === 'rifle' ? 'rifle' : gb === 'smg' ? 'auto' : gb === 'heavy' ? 'heavy' : 'pistol',
    base = { team: src.team, src: src.team === 0 ? src : null, z, gk };
  if (spread) {
    // buckshot: a fan of pellets, each a share of the shot, with sparks and smoke out of the barrel
    const bs = legOf(src, 'gun') === 'boomstick',
      n = bs ? 7 : 5,
      per = (dmg * (bs ? 2.75 : 1.65)) / n;
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      G.projs.push(
        Object.assign(
          {
            k: 'bullet',
            pellet: true,
            x: src.x + src.face * (16 + Math.random() * 6),
            y: src.y + u * 12,
            vx: src.face * (6.2 + Math.random() * 0.8),
            dmg: per,
            life: 18 + Math.floor(Math.random() * 4),
            kd: bs
          },
          base
        )
      );
    }
    for (let i = 0; i < 9; i++)
      G.parts.push({
        x: src.x + src.face * 22,
        y: src.y,
        z,
        vx: src.face * (1.5 + Math.random() * 3),
        vy: (Math.random() - 0.5) * 2.2,
        vz: (Math.random() - 0.5) * 1.6,
        life: 6 + Math.floor(Math.random() * 6),
        c: i % 3 ? '#ffb347' : '#fff3c4',
        sz: 1.6
      });
    for (let i = 0; i < 3; i++)
      G.parts.push({
        x: src.x + src.face * 24,
        y: src.y,
        z: z + 1,
        vx: src.face * 0.5,
        vy: 0,
        vz: 0.3,
        life: 22,
        c: '#5a5468',
        sz: 3
      });
  } else if (fire === 'grenade')
    G.projs.push(
      Object.assign(
        { k: 'nade', x: src.x + src.face * 18, y: src.y, vx: src.face * 3.6, vz: 2.6, dmg, life: 120, r: 4 },
        base,
        { z: z + 2 }
      )
    );
  else
    G.projs.push(
      Object.assign(
        {
          k: 'bullet',
          x: src.x + src.face * 18,
          y: src.y,
          vx: src.face * (fire === 'pierce' ? 9 : 6.2),
          dmg,
          life: 90,
          rail: fire === 'pierce',
          x0: src.x + src.face * 18,
          seek: fire === 'seek',
          pierce:
            fire === 'pierce' || (src.team === 0 && src.bulletPierce && src.freeAmmo > 0)
              ? 99
              : src.team === 0 && has(src, 'pierce')
                ? 1
                : 0,
          hit: []
        },
        base
      )
    );
  if (!spread)
    burst(
      src.x + src.face * 20,
      src.y,
      z,
      fire === 'pierce' ? '#9fe9ff' : '#ffe28a',
      fire === 'pierce' ? 7 : 4
    );
}
function castSpell(p) {
  if (G.training) G.tf.cast = true;
  const id = p.spells[p.spell],
    pw0 = p.D.spell,
    am = p.archonNow ? 2 : 1;
  G.lastSpell = id; // feral spirits echo this back
  p.archonNow = false;
  const pw = pw0 * am + (am > 1 ? 14 : 0);
  const fm = p.D.spellMul || 1;
  if (id === 'fire')
    G.projs.push({
      k: 'fire',
      team: 0,
      src: p,
      x: p.x + p.face * 16,
      y: p.y,
      z: p.z + 28,
      vx: p.face * 3.8,
      dmg: 14 + pw,
      life: 130,
      r: 6
    });
  if (id === 'bolt')
    G.projs.push({
      k: 'bolt',
      team: 0,
      src: p,
      x: p.x + p.face * 16,
      y: p.y,
      z: p.z + 28,
      vx: p.face * 7,
      dmg: 10 + pw * 1.25,
      life: 80,
      r: 4
    });
  if (id === 'barrier') {
    p.shield = Math.round((30 + pw * 2.2) * fm);
    p.shieldT = 360;
    sfx.heal();
    say(p, 'BARRIER ' + p.shield, '#45d2ff', 64, 44);
  }
  if (id === 'chain') {
    let from = p,
      hit = [];
    const first = G.ents
      .filter(
        e =>
          e.team === 1 &&
          e.state !== 'dead' &&
          (e.x - p.x) * p.face > 0 &&
          Math.abs(e.x - p.x) < 170 &&
          Math.abs(e.y - p.y) < 30
      )
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (!first) {
      say(p, 'NO TARGET', '#a79dc2', 60, 30, true);
    }
    let cur = first;
    for (let i = 0; cur && i < 3; i++) {
      hit.push(cur);
      G.zaps.push({ tg: cur, delay: 2 + i * 5, dmg: 12 + pw * 1.1, src: p });
      const c = cur;
      cur = G.ents
        .filter(
          e => e.team === 1 && e.state !== 'dead' && !hit.includes(e) && Math.hypot(e.x - c.x, e.y - c.y) < 80
        )
        .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    }
  }
  if (id === 'frost') {
    for (const e of G.ents)
      if (
        e.team === 1 &&
        e.state !== 'dead' &&
        !(e.d && e.d.passive) &&
        Math.hypot(e.x - p.x, (e.y - p.y) * 2) < 70
      )
        hurt(e, 10 + pw * 0.8, e.x >= p.x ? 1 : -1, { src: p, magic: true, col: '#bfefff', ax: p.x });
    G.slowFoes = Math.max(G.slowFoes, 180);
    G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 10, c: '#bfefff', life: 22, max: 22, r: 70 });
    burst(p.x, p.y, 20, '#bfefff', 18);
    sfx.spell();
  }
  if (id === 'drain')
    G.projs.push({
      k: 'bolt',
      tint: 'drain',
      drain: true,
      team: 0,
      src: p,
      x: p.x + p.face * 16,
      y: p.y,
      z: p.z + 28,
      vx: p.face * 5,
      dmg: 9 + pw * 1.1,
      life: 90,
      r: 4
    });
  if (id === 'heal') {
    const n = Math.round((20 + pw * 1.6) * fm);
    for (const q of alive())
      if (q === p || Math.hypot(q.x - p.x, q.y - p.y) < 60) {
        q.hp = Math.min(q.maxHp, q.hp + n);
        burst(q.x, q.y, 30, '#7dffb0', 14);
        say(q, '+' + n + ' HP', '#7dffb0', 64, 44);
      }
    sfx.heal();
    G.fx.push({ k: 'ring', x: p.x, y: p.y, z: 20, c: '#7dffb0', life: 20, max: 20, r: 60 });
  }
}
