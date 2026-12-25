/* Cyber City Tactics · src/js/game/enemies.js
 * Enemy AI: targeting, every attack pattern, boss rage phases.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ================= enemies ================= */
function pickTarget(e) {
  const a = alive(),
    br = G.ents.find(x => x.kind === 'ally' && x.ally === 'brick' && x.state !== 'dead');
  if (!a.length && !br) return null;
  if (e.tgt && (a.includes(e.tgt) || e.tgt === br) && e.tgt.state !== 'dead' && G.t % 30 !== 0) return e.tgt;
  let best = null,
    bd = 1e9;
  for (const p of a) {
    const d = Math.abs(p.x - e.x) + Math.abs(p.y - e.y) * 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (br && !e.d.boss) {
    const d = (Math.abs(br.x - e.x) + Math.abs(br.y - e.y) * 2) * 0.65;
    if (d < bd) best = br;
  } // Brick draws aggro
  return best;
}

function upEnemy(e) {
  e.t++;
  if (e.flash > 0) e.flash--;
  if (e.thrown && e.z > 0) {
    envTick(e); // a barrel, a drum or a live floor on the way down
    if (e.state === 'dead') return;
    if (e.laneV) e.y = clamp(e.y + e.laneV, FY0 + 6, FY1); // thrown across the lanes
    for (const o of G.ents) {
      if (o === e || o.team !== 1 || o.state === 'dead' || e.thrownHit.includes(o)) continue;
      if (Math.abs(o.x - e.x) < 16 && Math.abs(o.y - e.y) < 10) {
        e.thrownHit.push(o);
        const tm = (has(e.thrown, 'brute') ? 1.5 : 1) * (hasTech(e.thrown, 'gyro') ? 2 : 1);
        hurt(o, (10 + e.thrown.D.melee * 0.6) * tm, Math.sign(e.vx) || 1, {
          kd: true,
          big: true,
          src: e.thrown,
          ax: e.x
        });
      }
    }
  }
  physics(e);
  if (e.state === 'grabbed') {
    // nobody holding them any more (a grab that ended some other way): back on their feet
    if (!PL.some(p => p.grab === e)) setS(e, 'idle');
    return;
  }
  if (e.d.passive) {
    if (e.state === 'dead') {
      if (e.t > 40) e.gone = true;
    }
    return;
  }
  if (e.state === 'dead') {
    if (e.d.fly && e.z <= 0) e.z = 0;
    // a fireteam member lies there a while longer if their medic is still up to come for them
    if (e.t > (e.unit && !e.revived && unitMedic(e) ? 420 : 70)) e.gone = true;
    return;
  }
  // the Docks' machines run their own step, whatever has just hit them (game/docks.js)
  if (e.d.crane) return craneTick(e, e.d.cool * (e.coolMul || 1));
  if (e.d.forklift) {
    if (e.inv > 0) e.inv--;
    if (e.stunT > 0) e.stunT--;
    return forkTick(e, e.d.cool * (e.coolMul || 1));
  }
  if (e.inv > 0 && (e.state === 'down' || e.state === 'hurt')) e.inv--; // a release's grace runs out on the floor too
  if (e.state === 'down') {
    if (e.t > 58 && (e.z === 0 || (e.d.fly && e.t > 80))) {
      setS(e, 'idle');
      e.inv = 24;
      e.hauled = false;
      e.bounced = false;
      e.juggles = 0;
    }
    return;
  }
  if (e.state === 'hurt') {
    // a jab's flinch is short and on the spot; a heavy blow's stagger is longer and slides them back
    if (e.slide) {
      e.x += e.slide;
      e.slide = Math.abs(e.slide) < 0.1 ? 0 : e.slide * 0.8;
    }
    if (e.t > (e.stagger ? 24 : 14)) {
      e.stagger = false;
      e.slide = 0;
      setS(e, 'idle');
    }
    e.healT = 0; // a medic hit mid-revive starts over
    return;
  }
  if (e.inv > 0) e.inv--;
  if (e.stunT > 0) {
    // shorted out by a Short Circuit: sparking, frozen in place
    e.stunT--;
    if (e.stunT % 12 === 0) burst(e.x, e.y, e.z + 30, '#45d2ff', 3);
    return;
  }
  if (e.state === 'beg') {
    // on their knees: leave them be and they pay you off
    if (e.t >= 150) spare(e);
    return;
  }
  if (e.state === 'flee') {
    // running for it: away from the nearest runner, off the edge of the screen and gone
    const p = pickTarget(e),
      away = p ? (e.x >= p.x ? 1 : -1) : e.face || 1;
    e.face = away;
    e.x += away * e.d.spd * 1.5;
    e.walk += 1;
    if (e.x < G.camX - 40 || e.x > G.camX + W + 40 || e.t > 400) e.gone = true;
    return;
  }
  const d = e.d,
    cd = d.cool * (e.coolMul || 1);
  if (d.fly && isTech(e) && wxWet()) wxShort(e); // rain gets into the works
  if (d.turret) return turretTick(e);
  if (d.dragon) return dragonTick(e, cd);
  if (d.stealth) {
    // shadows cloak whenever they aren't attacking, and drop the cloak for a while when hit
    if (e.recloakT > 0) e.recloakT--;
    e.cloaked = !(e.recloakT > 0) && !['windup', 'ftell', 'dragon'].includes(e.state);
  }
  if (d.pack) {
    const n = G.ents.filter(x => x.kind === e.kind && x.state !== 'dead').length;
    e.spdMul = (e.enraged ? 1.3 : 1) * (1 + 0.12 * Math.min(4, n - 1));
  }
  e.tgt = pickTarget(e);
  const p = e.tgt;
  if (e.unit && p && unitTick(e, d, p)) return;
  if (e.painter && painterTick(e)) return; // on their way to paint over a tag
  if (d.rival && p && rivalTick(e, p)) return;
  if (d.fly && e.state !== 'vent') {
    e.hover += 0.08;
    const zt = (d.spirit ? 18 : d.ice ? 20 : 24) + Math.sin(e.hover) * 3;
    e.z += (zt - e.z) * 0.15;
  }
  if (e.state === 'windup') {
    const C = e.club && CLUBS[e.club.kind];
    if (e.t === 16) {
      const hit = C
        ? strike(e, d.reach + C.reach, Math.round(e.dmg * C.edmg), { kd: !!C.kd, kb: C.kb })
        : strike(e, d.reach, e.dmg, { kd: d.boss, kb: d.boss ? 8 : 4, big: d.boss });
      if (hit && C) clubWear(e);
      else if (!hit) A.noise(0.04, 0.04, 3000);
    }
    if (e.t >= 28) {
      setS(e, 'idle');
      e.cool = cd * rand(0.7, 1.3);
    }
    return;
  }
  if (streetTick(e, d, cd)) return;
  if (e.state === 'slam') {
    if (e.t === 24) {
      for (const s of [-1, 1])
        G.projs.push({
          k: 'wave',
          team: 1,
          x: e.x + s * 16,
          y: e.y,
          z: 3,
          vx: s * 3.2,
          dmg: e.dmg,
          life: 110,
          wide: true
        });
      sfx.boom();
      G.shake = 9;
      burst(e.x, e.y, 2, '#8a7a9a', 16);
    }
    if (e.t >= 40) {
      setS(e, 'idle');
      e.cool = cd * rand(0.8, 1.2);
    }
    return;
  }
  if (e.state === 'aim') {
    if (e.t === 22) {
      // a fan of shots is one attack: it can land on a runner once, not once per shot
      const vol = [];
      if (d.ranged === 'laser') {
        for (const oy of [-10, 0, 10])
          G.projs.push({
            k: 'laser',
            team: 1,
            x: e.x + e.face * 10,
            y: e.y + oy,
            z: e.z + 4,
            vx: e.face * 4.4,
            dmg: e.dmg,
            life: 110,
            vol
          });
        sfx.zap();
      } else if (d.mimic) echoSpell(e);
      else if (d.ranged === 'bullet') fireBullet(e, e.dmg, e.z + (d.fly ? 0 : 27));
      else {
        const n = d.ranged === 'hex3' ? (e.enraged ? 5 : 3) : 1;
        for (let i = 0; i < n; i++)
          G.projs.push({
            k: 'hex',
            team: 1,
            x: e.x + e.face * 16,
            y: e.y + (n > 1 ? (i - (n - 1) / 2) * 13 : 0),
            z: e.z + 30,
            vx: e.face * 2.4,
            dmg: n > 1 ? Math.round(e.dmg * 0.75) : e.dmg, // a fan covers more lanes, so each shot hits lighter
            life: 170,
            r: 5,
            vol
          });
        sfx.zap();
      }
    }
    if (d.burst && (e.t === 26 || e.t === 30)) fireBullet(e, e.dmg, e.z + 27 * (d.scale || 1));
    if (e.t >= 34) {
      setS(e, 'idle');
      e.cool = cd * rand(0.7, 1.3);
    }
    return;
  }
  if (e.state === 'charge') {
    e.x += e.face * d.charge;
    e.walk += 2;
    if (!e.didHit && strike(e, 22, e.dmg + 4, { kd: true, kb: 10, big: true })) e.didHit = true;
    if (e.t > 48 || e.x < G.camX - 30 || e.x > G.camX + W + 30) {
      e.x = clamp(e.x, G.camX - 10, G.camX + W + 10);
      if (e.enraged && (e.chain || 0) < 2 && p) {
        e.chain = (e.chain || 0) + 1;
        e.face = p.x >= e.x ? 1 : -1;
        e.y += clamp(p.y - e.y, -12, 12);
        setS(e, 'charge');
        sfx.heavy();
      } else {
        e.chain = 0;
        setS(e, 'idle');
        e.cool = cd;
      }
    }
    if (G.t % 3 === 0) burst(e.x - e.face * 10, e.y, 4, '#8a7a9a', 1);
    return;
  }
  if (e.state === 'lunge') {
    if (!e.didHit && e.z > 0 && strike(e, 18, e.dmg + 2, { kd: d.boss, kb: 6 })) e.didHit = true;
    if (e.z === 0 && e.t > 4) {
      setS(e, 'idle');
      e.cool = cd * rand(0.8, 1.2);
    }
    return;
  }
  if (e.state === 'beam') {
    if (e.t >= 45 && e.t < 57) {
      for (const q of alive()) {
        if (e.beamHit.includes(q)) continue;
        if (
          e.beamYs.some(by => Math.abs(q.y - by) < 10) &&
          q.z < 26 &&
          !(q.state === 'roll' && q.t < 15) &&
          q.inv <= 0
        ) {
          e.beamHit.push(q);
          // telegraphed for most of a second, so it hurts, but never more than a third of anyone's health
          hurt(q, Math.min(e.dmg, (q.maxHp || 100) * 0.35), q.x >= e.x ? 1 : -1, {
            kd: true,
            big: true,
            col: '#45d2ff',
            ax: e.x
          });
        }
      }
    }
    if (e.t === 45) {
      sfx.boom();
      G.shake = 6;
    }
    if (e.t >= 72) {
      setS(e, 'vent');
      e.cool = cd * rand(0.8, 1.2);
      e.anchor = undefined;
      G.texts.push({ x: e.x, y: e.y, z: 50, s: 'CORE EXPOSED', c: '#ff3d8b', life: 60, sm: true });
    }
    return;
  }
  if (e.state === 'vent') {
    e.z = Math.max(4, e.z - 1);
    if (G.t % 4 === 0)
      G.parts.push({
        x: e.x + rand(-10, 10),
        y: e.y,
        z: e.z + 10,
        vx: 0,
        vy: 0,
        vz: 1,
        life: 16,
        c: '#45d2ff',
        sz: 2
      });
    if (e.t >= 110) setS(e, 'idle');
    return;
  }
  if (e.state === 'summon') {
    if (e.t === 24) {
      for (const s of [-1, 1]) {
        const g = spawnEnemy(e.kind === 'blackice' ? 'ice' : e.enraged && s > 0 ? 'spirit' : 'ghoul', s);
        g.inv = 20;
      }
      G.texts.push({ x: e.x, y: e.y, z: 80, s: 'RISE', c: '#ff4a4a', life: 50 });
      sfx.spell();
    }
    if (e.t >= 40) setS(e, 'idle');
    return;
  }
  if (e.state === 'blink' && p) {
    if (e.t === 10 && e.d.ice) burst(e.x, e.y, e.z, '#45d2ff', 10);
    if (e.t === 20) {
      e.x = clamp(p.x + (Math.random() < 0.5 ? -1 : 1) * rand(110, 150), G.camX + 20, G.camX + W - 20);
      e.y = clamp(p.y + rand(-12, 12), FY0 + 8, FY1);
      burst(e.x, e.y, 30, '#ffc63d', 12);
    }
    if (e.t >= 34) setS(e, 'idle');
    return;
  }
  e.cool--;
  if (e.trainee) {
    if (p) e.face = p.x >= e.x ? 1 : -1;
    if (e.state !== 'idle') setS(e, 'idle');
    return;
  }
  if (!p) {
    if (e.state !== 'idle') setS(e, 'idle');
    return;
  }
  const dx = p.x - e.x,
    dy = p.y - e.y,
    adx = Math.abs(dx),
    ady = Math.abs(dy);
  if (d.slowTurn) {
    // walkers take a full second to turn around: that's the window to hit the back
    const want = dx >= 0 ? 1 : -1;
    if (want !== e.face) {
      e.turnT = (e.turnT || 0) + 1;
      if (e.turnT > 60) {
        e.face = want;
        e.turnT = 0;
      }
    } else e.turnT = 0;
  } else e.face = dx >= 0 ? 1 : -1;
  if (!d.ranged && streetChoose(e, d, p, adx, ady)) return;
  if (d.mech && e.cool <= 0 && adx < 46 && ady < 14 && Math.random() < 0.05) {
    setS(e, 'slam');
    sfx.heavy();
    return;
  }
  if (d.mimic) {
    // feral spirits hang back and cast your own last spell at you
    const s = d.spd * e.spdMul,
      tx = clamp(p.x - Math.sign(dx || 1) * d.range, G.camX + 24, G.camX + W - 24); // never flee off-screen
    e.x += clamp(tx - e.x, -s, s);
    e.y += clamp(p.y - e.y, -s * 0.7, s * 0.7);
    e.y = clamp(e.y, FY0 + 6, FY1);
    if (e.cool <= 0 && ady < 12 && adx < 200) {
      setS(e, 'aim');
      e.echo = G.lastSpell || 'fire';
    }
    return;
  }
  if (d.spirit) {
    const s = d.spd * e.spdMul;
    e.x += clamp(dx, -s, s);
    e.y += clamp(dy, -s * 0.7, s * 0.7);
    e.y = clamp(e.y, FY0 + 6, FY1);
    if (adx < 18 && ady < 9 && e.cool <= 0) {
      hurt(p, e.dmg, e.face, { col: '#ff6a3d', ax: e.x, att: e });
      e.cool = cd;
      burst(e.x, e.y, e.z, '#ff6a3d', 8);
    }
    return;
  }
  if (d.vesper && vesperTick(e, p, adx, ady)) return;
  if (d.summon) {
    e.sumT--;
    if (e.sumT <= 0 && G.ents.filter(x => x.kind === 'ghoul' && x.state !== 'dead').length < 3) {
      e.sumT = ri(e.enraged ? 260 : 360, e.enraged ? 340 : 480);
      setS(e, 'summon');
      return;
    }
  }
  if (
    e.enraged &&
    (e.kind === 'troll' || e.kind === 'saint' || e.kind === 'avatar' || e.kind === 'rook') &&
    e.cool <= 0 &&
    ady < 40 &&
    adx < 200 &&
    Math.random() < 0.02
  ) {
    setS(e, 'slam');
    sfx.spell();
    return;
  }
  let tx,
    ty = p.y;
  if (d.beam) {
    if (e.anchor === undefined || (Math.abs(e.anchor - e.x) < 3 && Math.random() < 0.01))
      e.anchor = G.camX + 60 + Math.random() * (W - 120);
    const s2 = d.spd * e.spdMul;
    e.x += clamp(e.anchor - e.x, -s2, s2);
    e.y += clamp(p.y - e.y, -s2 * 0.5, s2 * 0.5);
    if (e.cool <= 0) {
      const ices = G.ents.filter(x => x.kind === 'ice' && x.state !== 'dead').length;
      if (ices < 2 && Math.random() < 0.35) {
        setS(e, 'summon');
        e.cool = cd;
        G.texts.push({ x: e.x, y: e.y, z: 70, s: 'SPAWNING ICE', c: '#45d2ff', life: 40, sm: true });
        return;
      }
      setS(e, 'beam');
      e.beamHit = [];
      e.beamYs = [p.y];
      if (e.enraged) e.beamYs.push(clamp(p.y + (p.y > 216 ? -26 : 26), FY0 + 8, FY1));
      sfx.spell();
    }
    return;
  }
  if (d.ice && e.cool <= 0 && Math.random() < 0.006) {
    setS(e, 'blink');
    e.cool = cd;
    sfx.zap();
    return;
  }
  if (d.ranged) {
    if (
      d.teleport &&
      e.cool <= 0 &&
      adx < (e.enraged ? 90 : 60) &&
      Math.random() < (e.enraged ? 0.08 : 0.04)
    ) {
      setS(e, 'blink');
      e.cool = cd;
      sfx.spell();
      return;
    }
    if (adx < d.reach + 4 && ady < 8 && e.cool <= 0 && !d.fly) {
      setS(e, 'windup');
      return;
    }
    if (ady < 7 && adx < 230 * wxSight() && adx > 50 && e.cool <= 0) {
      setS(e, 'aim');
      return;
    }
    tx = clamp(p.x - Math.sign(dx || 1) * d.range, G.camX + 24, G.camX + W - 24);
  } else {
    if (d.charge && e.cool <= 0 && ady < 8 && adx > 80 && adx < 220 && Math.random() < 0.03) {
      setS(e, 'charge');
      sfx.heavy();
      return;
    }
    if (d.lunge && e.cool <= 0 && ady < 8 && adx > 30 && adx < 90 && Math.random() < 0.05) {
      setS(e, 'lunge');
      e.vz = 3;
      e.vx = e.face * Math.min(4, adx / 16);
      sfx.whiff();
      return;
    }
    if (adx < d.reach + 2 && ady < 7 && e.cool <= 0) {
      setS(e, 'windup');
      if (d.stealth) {
        e.cloaked = false;
        e.recloakT = 90;
        e.t = 8; // a shadow's strike comes fast
        G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 26, c: '#ff3d4a', life: 10, max: 10, r: 18 });
      }
      return;
    }
    const near = (e.slot || 0) < 2 || d.boss;
    tx = p.x - Math.sign(dx || 1) * (near ? d.reach - 4 : 70 + (e.slot || 0) * 14);
    if (!near) tx = clamp(tx, G.camX + 16, G.camX + W - 16);
    ty = near ? p.y : p.y + e.yoff * 4;
  }
  const s = d.spd * e.spdMul;
  let mx = clamp(tx - e.x, -s, s),
    my = clamp(ty - e.y, -s * 0.7, s * 0.7);
  if (Math.abs(tx - e.x) < 1.2) mx = 0;
  if (Math.abs(ty - e.y) < 1) my = 0;
  e.x += mx;
  e.y += my;
  e.y = clamp(e.y, FY0 + 6, FY1);
  if (mx || my) {
    if (e.state !== 'walk') setS(e, 'walk');
    e.walk += 1;
  } else if (e.state !== 'idle') setS(e, 'idle');
}

/* ---------- Kagemori fireteams ----------
 * A unit (e.unit) of four that fights together: the spotter marks a runner (everything hits them a quarter
 * harder while the spotter stands), the riot trooper plants itself between the runners and the gunner, and the
 * medic walks to anyone on the team who drops and gets them back up once. */
const TEAM_KINDS = ['spotter', 'riot', 'sec', 'medic'];
const MARK_T = 300; // how long a mark lasts, in steps
const HEAL_T = 90; // how long a medic works on a downed teammate
const unitOf = e => G.ents.filter(o => o !== e && o.unit === e.unit && o.team === 1);
const unitMedic = e =>
  G.ents.find(o => o.unit === e.unit && o.d && o.d.role === 'medic' && o.state !== 'dead' && o !== e);
const marked = p => p && p.markT > G.t && p.markBy && p.markBy.state !== 'dead' && !p.markBy.gone;
/** A wave's spawn list with 'team' expanded into a fireteam, each entry [kind, unit id or 0]. */
function teamSpawnList(list) {
  const out = [];
  for (const k of list)
    if (k === 'team') {
      G.unitN = (G.unitN || 0) + 1;
      for (const t of TEAM_KINDS) out.push([t, G.unitN]);
    } else out.push([k, 0]);
  return out;
}
function spawnTeam(side) {
  G.unitN = (G.unitN || 0) + 1;
  return TEAM_KINDS.map((k, i) => {
    const e = spawnEnemy(k, side);
    e.unit = G.unitN;
    e.x += side * i * 16;
    return e;
  });
}
function walkTo(e, tx, ty) {
  const s = e.d.spd * e.spdMul;
  let mx = clamp(tx - e.x, -s, s),
    my = clamp(ty - e.y, -s * 0.7, s * 0.7);
  if (Math.abs(tx - e.x) < 1.2) mx = 0;
  if (Math.abs(ty - e.y) < 1) my = 0;
  e.x += mx;
  e.y = clamp(e.y + my, FY0 + 6, FY1);
  if (mx || my) {
    if (e.state !== 'walk') setS(e, 'walk');
    e.walk += 1;
  } else if (e.state !== 'idle') setS(e, 'idle');
}
/** The role's own step; true when it took the step (the usual AI is skipped). */
function unitTick(e, d, p) {
  if (d.role === 'spot') {
    // keep the laser on whoever's closest: a fresh mark at most every three seconds while they're in sight
    if (!marked(p) && Math.abs(p.x - e.x) < 260 && !(e.markCD > G.t)) {
      p.markT = G.t + MARK_T;
      p.markBy = e;
      e.markCD = G.t + 360; // and a breather between marks
      say(p, 'MARKED', '#ff6a3d', 70, 40, true);
      sfx.click();
    }
    return false; // then shoot and keep distance like any gunner
  }
  if (!['idle', 'walk'].includes(e.state)) return false;
  if (d.role === 'medic') {
    const down = unitOf(e).find(o => o.state === 'dead' && !o.revived && !o.gone && !(o.d && o.d.boss));
    if (!down) {
      e.healT = 0;
      // nobody to patch up: hang back behind the team, and fight if a runner walks up
      if (Math.abs(p.x - e.x) < d.reach + 2 && Math.abs(p.y - e.y) < 7) return false;
      const mates = unitOf(e).filter(o => o.state !== 'dead');
      if (!mates.length) return false;
      const mx = mates.reduce((t, o) => t + o.x, 0) / mates.length;
      walkTo(e, clamp(mx - Math.sign(p.x - mx || 1) * 40, G.camX + 16, G.camX + W - 16), mates[0].y);
      return true;
    }
    if (Math.abs(down.x - e.x) > 14 || Math.abs(down.y - e.y) > 6) {
      e.healT = 0;
      walkTo(e, down.x, down.y);
      return true;
    }
    e.face = down.x >= e.x ? 1 : -1;
    if (e.state !== 'idle') setS(e, 'idle');
    e.healT = (e.healT || 0) + 1;
    if (e.healT % 15 === 0) burst(down.x, down.y, 14, '#7dffb0', 3);
    if (e.healT >= HEAL_T) {
      e.healT = 0;
      down.revived = true;
      down.hp = Math.round(down.maxHp * 0.5);
      down.gone = false;
      down.inv = 40;
      down.vx = down.vz = 0;
      setS(down, 'idle');
      G.texts.push({ x: down.x, y: down.y, z: 70, s: 'BACK UP', c: '#ff3d4a', life: 50, sm: true });
    }
    return true;
  }
  if (d.shield) {
    // stand between the closest runner and the gunner, unless a runner is already in reach
    const g = unitOf(e).find(o => o.d && o.d.ranged && o.state !== 'dead');
    if (!g || (Math.abs(p.x - e.x) < d.reach + 10 && Math.abs(p.y - e.y) < 8)) return false;
    const side = Math.sign(p.x - g.x) || 1;
    e.face = side;
    walkTo(e, clamp(g.x + side * 26, G.camX + 16, G.camX + W - 16), g.y);
    if (e.state === 'walk') e.face = side;
    return true;
  }
  return false;
}

/* Ssareth. Two phases, run on e.ph rather than the animation state:
 *  ground  - stalks you, claws in front (both claws at once), sweeps its tail into shockwaves behind and ahead
 *  takeoff - rises over 40 frames; when enraged, two fire spirits come with it
 *  air     - hovers out of reach (bullets, spells and jump-kicks still land) and breathes fire down lanes:
 *            a lane flickers orange for a second, then burns for 0.75 s; it always leaves one lane dark
 *  dive    - after its breaths it dives at a runner and lands with a shockwave, back to the ground phase
 * It takes off every 12 s on the ground, and straight away when it drops below 70% and 40% health. */
const DRAGON_Z = 46;
function dragonTick(e, cd) {
  const p = (e.tgt = pickTarget(e));
  e.ph = e.ph || 'ground';
  e.pt = (e.pt || 0) + 1;
  if (e.ph === 'ground') {
    e.flyCD = (e.flyCD === undefined ? 720 : e.flyCD) - 1;
    const frac = e.hp / e.maxHp,
      mark = frac < 0.4 ? 2 : frac < 0.7 ? 1 : 0;
    if ((e.flyCD <= 0 || mark > (e.marks || 0)) && e.state !== 'swipe' && e.state !== 'tail') {
      e.marks = Math.max(e.marks || 0, mark);
      e.ph = 'takeoff';
      e.pt = 0;
      setS(e, 'idle');
      sfx.boom();
      G.shake = Math.max(G.shake, 6);
      if (e.enraged) for (let i = 0; i < 2; i++) spawnEnemy('spirit', i ? -1 : 1);
      return;
    }
    if (!p) return;
    const dx = p.x - e.x,
      adx = Math.abs(dx),
      ady = Math.abs(p.y - e.y);
    if (e.state === 'swipe') {
      if (e.t === 18) {
        if (!strike(e, d0(e).reach, e.dmg, { kd: true, kb: 8, big: true })) sfx.whiff();
        G.shake = Math.max(G.shake, 4);
      }
      if (e.t >= 34) {
        setS(e, 'idle');
        e.cool = cd * rand(0.7, 1.2);
      }
      return;
    }
    if (e.state === 'tail') {
      if (e.t === 26) {
        for (const s of [-1, 1])
          G.projs.push({
            k: 'wave',
            team: 1,
            x: e.x + s * 30,
            y: e.y,
            z: 3,
            vx: s * 3.4,
            dmg: e.dmg * 0.8,
            life: 110,
            wide: true
          });
        sfx.boom();
        G.shake = 9;
      }
      if (e.t >= 44) {
        setS(e, 'idle');
        e.cool = cd * rand(0.8, 1.3);
      }
      return;
    }
    e.face = dx >= 0 ? 1 : -1;
    if (e.cool > 0) e.cool--;
    if (e.cool <= 0 && adx < 74 && ady < 22) {
      setS(e, 'swipe');
      sfx.heavy();
      return;
    }
    if (e.cool <= 0 && Math.random() < 0.012) {
      setS(e, 'tail');
      sfx.spell();
      return;
    }
    const s = d0(e).spd * e.spdMul,
      tx = p.x - e.face * 58;
    const mx = clamp(tx - e.x, -s, s),
      my = clamp(p.y - e.y, -s * 0.6, s * 0.6);
    e.x = clamp(e.x + mx, G.camX + 40, G.camX + W - 40);
    e.y = clamp(e.y + my, FY0 + 10, FY1 - 4);
    if (Math.abs(mx) > 0.1 || Math.abs(my) > 0.1) {
      if (e.state !== 'walk') setS(e, 'walk');
      e.walk += 1;
    } else if (e.state !== 'idle') setS(e, 'idle');
    return;
  }
  if (e.ph === 'takeoff') {
    e.z = Math.min(DRAGON_Z, e.z + DRAGON_Z / 40);
    e.x += clamp(G.camX + W / 2 - e.x, -1.5, 1.5);
    if (e.pt >= 40) {
      e.ph = 'air';
      e.pt = 0;
      e.breaths = 0;
    }
    return;
  }
  if (e.ph === 'air') {
    e.z = DRAGON_Z + Math.sin(G.t * 0.06) * 3;
    if (p) e.face = p.x >= e.x ? 1 : -1;
    e.x += clamp(G.camX + W / 2 + Math.sin(G.t * 0.01) * 60 - e.x, -0.8, 0.8);
    const br = e.br;
    if (!br && e.pt > 30) {
      // pick the burning lanes: two of three, or all but one when enraged and late in the fight
      const safe = Math.floor(Math.random() * LANES);
      e.br = { t: 0, lanes: [0, 1, 2].filter(l => l !== safe) };
      setS(e, 'breath');
      sfx.cue('breath');
      return;
    }
    if (br) {
      br.t++;
      const warn = e.enraged ? 48 : 60;
      if (br.t === warn) sfx.boom();
      if (br.t >= warn && br.t < warn + 45 && (br.t - warn) % 10 === 0) {
        for (const q of G.ents) {
          if (q.state === 'dead' || q.out || q.team === 1 || q.z > 22) continue;
          if (q.team === 0 && q.state === 'roll' && q.t < 15) continue;
          const lane = Math.min(
            LANES - 1,
            Math.max(0, Math.floor(((q.y - FY0 - 6) * LANES) / (FY1 - FY0 - 6)))
          );
          if (br.lanes.includes(lane))
            hurt(q, e.dmg * 0.45, q.x >= e.x ? 1 : -1, { col: '#ff6a3d', fire: true, kb: 2, ax: e.x });
        }
      }
      if (br.t >= warn + 45) {
        e.br = null;
        e.pt = 0;
        e.breaths++;
        setS(e, 'idle');
        if (e.breaths >= (e.enraged ? 4 : 3)) {
          e.ph = 'dive';
          e.pt = 0;
          e.diveX = p ? p.x : e.x;
          e.diveY = p ? p.y : e.y;
        }
      }
    }
    return;
  }
  if (e.ph === 'dive') {
    e.x += clamp(e.diveX - e.x, -4, 4);
    e.y += clamp(e.diveY - e.y, -2, 2);
    e.z = Math.max(0, e.z - DRAGON_Z / 28);
    if (e.z <= 0) {
      for (const q of alive())
        if (Math.abs(q.x - e.x) < 46 && Math.abs(q.y - e.y) < 16)
          hurt(q, e.dmg * 0.8, q.x >= e.x ? 1 : -1, { kd: true, big: true, col: '#ffc63d', ax: e.x });
      for (const s of [-1, 1])
        G.projs.push({
          k: 'wave',
          team: 1,
          x: e.x + s * 30,
          y: e.y,
          z: 3,
          vx: s * 3,
          dmg: e.dmg * 0.6,
          life: 90,
          wide: true
        });
      G.shake = 12;
      sfx.boom();
      burst(e.x, e.y, 4, '#ff6a3d', 24);
      e.ph = 'ground';
      e.pt = 0;
      e.flyCD = 720;
      e.cool = 70;
      setS(e, 'idle');
    }
  }
}
const d0 = e => e.d;
// A feral spirit's echo of the last spell any runner cast
const ECHO_NAME = {
  fire: 'FIREBALL',
  bolt: 'BOLT',
  heal: 'HEAL',
  barrier: 'BARRIER',
  chain: 'CHAIN',
  frost: 'FROST',
  drain: 'DRAIN'
};
function echoSpell(e) {
  const k = e.echo || 'fire';
  G.texts.push({ x: e.x, y: e.y, z: e.z + 40, s: 'ECHO: ' + ECHO_NAME[k], c: '#b98cff', life: 40, sm: true });
  sfx.spell();
  if (k === 'heal') {
    for (const o of G.ents)
      if (o.team === 1 && o.state !== 'dead' && Math.hypot(o.x - e.x, o.y - e.y) < 90)
        o.hp = Math.min(o.maxHp, o.hp + Math.round(o.maxHp * 0.25));
    G.fx.push({ k: 'ring', x: e.x, y: e.y, z: e.z, c: '#7dffb0', life: 18, max: 18, r: 60 });
    return;
  }
  if (k === 'barrier') {
    e.shield = Math.round(e.maxHp * 0.6);
    G.fx.push({ k: 'ring', x: e.x, y: e.y, z: e.z, c: '#45d2ff', life: 18, max: 18, r: 24 });
    return;
  }
  const n = k === 'chain' ? 3 : 1,
    vol = [];
  for (let i = 0; i < n; i++)
    G.projs.push({
      k: 'hex',
      tint: k === 'fire' ? 'fire' : 'bolt',
      team: 1,
      x: e.x + e.face * 12,
      y: e.y + (n > 1 ? (i - 1) * 13 : 0),
      z: e.z + 6,
      vx: e.face * (k === 'bolt' ? 3.6 : 2.6),
      dmg: e.dmg * (k === 'fire' ? 1.3 : 1),
      life: 170,
      r: 5,
      vol
    });
}
/* ---------- sentry turrets ---------- */
// A turret turns to the nearest target in reach (runners, or once hacked, foes), and fires down that lane.
// A hacked one fights for the runners until its hijack runs out, then shuts down.
function turretTick(e) {
  if (e.flash > 0) e.flash--;
  if (e.state === 'dead') {
    // a wrecked hacked turret isn't run by upEnemy: clear it away here
    if (e.team === 0 && ++e.t > 40) e.gone = true;
    return;
  }
  if (e.team === 0) {
    e.hackedT--;
    if (e.hackedT <= 0) {
      burst(e.x, e.y, 30, '#a79dc2', 12);
      G.texts.push({ x: e.x, y: e.y, z: 50, s: 'HIJACK ENDED', c: '#a79dc2', life: 50, sm: true });
      e.gone = true;
      return;
    }
  }
  if (e.stunT > 0) return; // shorted out (enemies.js upEnemy counts it down for foes)
  const foes =
    e.team === 0 ? G.ents.filter(x => x.team === 1 && x.state !== 'dead' && !(x.d && x.d.passive)) : alive();
  let tgt = null,
    bd = 1e9;
  for (const x of foes) {
    const dx = Math.abs(x.x - e.x);
    if (dx > e.d.range) continue;
    const dd = dx + Math.abs(x.y - e.y) * 3;
    if (dd < bd) {
      bd = dd;
      tgt = x;
    }
  }
  if (!tgt) return;
  e.face = tgt.x >= e.x ? 1 : -1;
  // it tracks along the back wall toward the target's lane, slowly
  e.y = clamp(e.y + clamp(tgt.y - e.y, -0.4, 0.4), FY0 + 6, FY1);
  if (e.cool > 0) {
    e.cool--;
    return;
  }
  if (Math.abs(tgt.y - e.y) > 10) return;
  e.cool = e.d.cool * (e.coolMul || 1) * (e.team === 0 ? 0.7 : 1);
  e.flash = 2;
  G.projs.push({
    k: 'bullet',
    team: e.team,
    src: e.team === 0 ? e.owner || null : null,
    x: e.x + e.face * 14,
    y: e.y,
    z: 30,
    gk: 'heavy',
    vx: e.face * 6.4,
    dmg: e.team === 0 ? Math.round(10 + (e.owner ? e.owner.D.gun * 0.6 : 0)) : e.dmg,
    life: 70,
    hit: []
  });
  sfx.zap();
}
function enrage(e) {
  e.enraged = true;
  e.spdMul = 1.3;
  e.coolMul *= 0.7;
  e.inv = 50;
  e.cool = 40;
  setS(e, 'idle');
  G.texts.push({ x: e.x, y: e.y, z: e.z + 80, s: 'ENRAGED', c: '#ff4a4a', life: 70, big: true });
  taunt(e, 0);
  G.flash = 0.35;
  G.shake = 10;
  sfx.boom();
  buzz([40, 30, 60]);
  tip(
    'rage',
    'Enraged bosses learn new moves. Jump over shockwaves.',
    'Enraged bosses learn new moves. Jump (Space) over shockwaves.'
  );
  G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 30, c: '#ff4a4a', life: 26, max: 26, r: 80 });
  burst(e.x, e.y, 30, '#ff4a4a', 24);
}

/* Mother Vesper: mist steps and thralls
 * Every few seconds she dissolves into mist (untouchable for about half a second), drifts, and reforms behind
 * the nearest runner already swinging. Once enraged she calls two thralls whenever fewer than two remain.
 * Everything she hits heals her (d.drain, shared with her thralls and vampiric elites). */
function vesperTick(e, p, adx, ady) {
  e.mistCD = (e.mistCD === undefined ? 240 : e.mistCD) - 1;
  if (e.mist > 0) {
    e.mist--;
    e.inv = 2;
    const s = 2.4;
    e.x += clamp(p.x - e.x, -s, s);
    e.y += clamp(p.y - e.y, -s * 0.6, s * 0.6);
    if (e.mist === 0) {
      e.x = clamp(p.x - (p.face || 1) * 26, G.camX + 20, G.camX + W - 20);
      e.y = clamp(p.y, FY0 + 6, FY1);
      e.face = p.x >= e.x ? 1 : -1;
      e.inv = 0;
      setS(e, 'windup');
      e.t = 6; // she comes out of the mist already swinging
      burst(e.x, e.y, 26, '#b98cff', 10);
      G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 20, c: '#b98cff', life: 14, max: 14, r: 30 });
      sfx.whiff();
    }
    return true;
  }
  if (e.mistCD <= 0 && (e.state === 'idle' || e.state === 'walk') && adx < 180) {
    e.mist = 34;
    e.inv = 2;
    e.mistCD = e.enraged ? 200 : 320;
    sfx.spell();
    burst(e.x, e.y, 26, '#b98cff', 12);
    return true;
  }
  if (e.enraged) {
    e.thrT = (e.thrT === undefined ? 0 : e.thrT) - 1;
    const n = G.ents.filter(x => x.kind === 'thrall' && x.state !== 'dead').length;
    if (e.thrT <= 0 && n < 2) {
      e.thrT = 480;
      for (const side of [-1, 1]) {
        const t = spawnEnemy('thrall', side);
        t.elite = null;
      }
      G.texts.push({ x: e.x, y: e.y, z: 80, s: 'THRALLS, TO ME', c: '#ff3d4a', life: 50, sm: true });
    }
  }
  return false;
}

/* ---------- River City moves, the other way round ----------
 * Some foes fight the way the runners do. Grabbers (gangers, orc bruisers, the Gutter King) reach out and
 * catch a runner: mash any button to break free, or get kneed and thrown. A partner's hit frees you too.
 * Razor Mei and Kagemori shadows wind up a flurry (a ring and "!!" warn you; roll through it or parry).
 * Gangers and orcs pick up cans, crates and drums and throw them. */
const heldOK = p =>
  p &&
  p.kind === 'player' &&
  !p.out &&
  p.z === 0 &&
  !(p.inv > 0) &&
  ['idle', 'walk', 'hurt', 'punch', 'kick', 'shoot', 'cast'].includes(p.state);
// what a foe decides to do this step instead of walking up and swinging; true when it started something
function streetChoose(e, d, p, adx, ady) {
  if (e.cool > 0 || G.den || G.training) return false;
  // a prop in hand: throw it once there's a lane to the runner
  if (e.holding) {
    if (ady < 10 && adx > 24 && adx < 220 && Math.random() < 0.08) {
      setS(e, 'ethrow');
      return true;
    }
    return false;
  }
  // a street weapon lying nearby: gangers go and get it
  if (CLUB_FOES[e.kind] !== undefined && !e.club && adx > 30) {
    const cl = G.props.find(o => isClub(o) && Math.abs(o.x - e.x) < 80 && Math.abs(o.y - e.y) < 30);
    if (cl) {
      const px = cl.x - e.x,
        py = cl.y - e.y;
      if (Math.abs(px) < 12 && Math.abs(py) < 8) {
        takeClub(e, cl);
        setS(e, 'lift');
        return true;
      }
      const s = d.spd * e.spdMul;
      e.x += clamp(px, -s, s);
      e.y = clamp(e.y + clamp(py, -s * 0.7, s * 0.7), FY0 + 6, FY1);
      e.face = px >= 0 ? 1 : -1;
      if (e.state !== 'walk') setS(e, 'walk');
      e.walk += 1;
      return true;
    }
  }
  // a street weapon in hand and the runner out of reach in the same lane: throw it
  if (e.club && ady < 10 && adx > 50 && adx < 200 && Math.random() < 0.012) {
    throwClub(e);
    e.cool = d.cool;
    return true;
  }
  // a runner out of reach and something to throw close by: go and get it
  if (d.thrower && adx > 60) {
    const pr = G.props.find(o => !isClub(o) && Math.abs(o.x - e.x) < 90 && Math.abs(o.y - e.y) < 30);
    if (pr) {
      const px = pr.x - e.x,
        py = pr.y - e.y;
      if (Math.abs(px) < 14 && Math.abs(py) < 8) {
        G.props.splice(G.props.indexOf(pr), 1);
        e.holding = pr;
        setS(e, 'lift');
        sfx.grab();
        return true;
      }
      const s = d.spd * e.spdMul;
      e.x += clamp(px, -s, s);
      e.y = clamp(e.y + clamp(py, -s * 0.7, s * 0.7), FY0 + 6, FY1);
      e.face = px >= 0 ? 1 : -1;
      if (e.state !== 'walk') setS(e, 'walk');
      e.walk += 1;
      return true;
    }
  }
  if (d.grab && adx < 22 && ady < 7 && heldOK(p) && Math.random() < d.grab) {
    setS(e, 'grabtry');
    G.texts.push({ x: e.x, y: e.y, z: 70 * (d.scale || 1), s: '!', c: '#ffc63d', life: 20 });
    return true;
  }
  if (d.flurry && adx < d.reach + 10 && ady < 7 && Math.random() < (d.flurryP || 0.25)) {
    setS(e, 'ftell');
    G.fx.push({ k: 'ring', x: e.x, y: e.y, z: 26, c: '#ffc63d', life: 14, max: 14, r: 22 });
    G.texts.push({ x: e.x, y: e.y, z: 70 * (d.scale || 1), s: '!!', c: '#ffc63d', life: 24 });
    sfx.zap();
    tip(
      'flurry',
      'A ring and !! mean a flurry is coming: DODGE through it, or dodge just as it lands to parry.',
      'A ring and !! mean a flurry is coming: roll through it (O), or roll just as it lands to parry.'
    );
    return true;
  }
  return false;
}
// the steps of those moves; true when the foe is busy with one
function streetTick(e, d, cd) {
  const st = e.state;
  if (st === 'lift') {
    if (e.t >= 12) setS(e, 'idle');
    return true;
  }
  if (st === 'ethrow') {
    if (e.t === 6 && e.holding) {
      const pr = e.holding;
      e.holding = null;
      G.projs.push({
        k: 'prop',
        kind: pr.kind,
        team: 1,
        x: e.x + e.face * 10,
        y: e.y,
        z: e.z + 40,
        vx: e.face * 4.6,
        vz: 0.9,
        dmg: Math.round(e.dmg * (pr.kind === 'drum' ? 2.4 : 1.6)),
        life: 120
      });
      sfx.whiff();
    }
    if (e.t >= 16) {
      setS(e, 'idle');
      e.cool = cd * rand(0.8, 1.2);
    }
    return true;
  }
  if (st === 'grabtry') {
    if (e.t === 14) {
      const p = e.tgt;
      if (
        heldOK(p) &&
        (p.x - e.x) * e.face > -4 &&
        (p.x - e.x) * e.face < 24 * (d.scale || 1) &&
        Math.abs(p.y - e.y) < 9
      ) {
        if (p.holding) dropProp(p);
        if (p.grab) releaseGrab(p);
        p.chargeT = 0;
        setS(p, 'held');
        p.heldBy = e;
        p.struggle = 0;
        e.holdP = p;
        setS(e, 'hold');
        sfx.cue('grabbed');
        say(
          p,
          G.mode === 'play' && isTouch() ? 'TAP TO BREAK FREE' : 'MASH TO BREAK FREE',
          '#ffc63d',
          60,
          50
        );
        tip(
          'held',
          'Grabbed! Mash any button to break free, then hit them back while they reel.',
          'Grabbed! Mash any key (J, K, Space, A/D) to break free, then hit them back while they reel.'
        );
        return true;
      }
      sfx.whiff();
    }
    if (e.t >= 26) {
      setS(e, 'idle');
      e.cool = cd * rand(0.8, 1.2);
    }
    return true;
  }
  if (st === 'hold') {
    const p = e.holdP;
    if (!p || p.state !== 'held' || p.out) {
      enemyRelease(e);
      return true;
    }
    const sc = d.scale || 1;
    p.x = e.x + e.face * 13 * sc;
    p.y = e.y;
    p.z = 0;
    p.face = -e.face;
    if (e.kneeT > 0) e.kneeT--;
    if (e.t % 28 === 20) {
      e.kneeT = 8;
      hurt(p, e.dmg * 0.6, e.face, { att: e, held: true });
    }
    if (e.t >= 104 && p.state === 'held') {
      // held too long: thrown down the street
      enemyRelease(e);
      p.inv = 0;
      hurt(p, e.dmg * 1.2, e.face, { att: e, kd: true, big: true, kb: 9 });
      sfx.heavy();
      G.shake = Math.max(G.shake, 5);
      e.cool = cd;
    }
    return true;
  }
  if (st === 'ftell') {
    if (e.t >= 14) {
      setS(e, d.flurry);
      sfx.whiff();
    }
    return true;
  }
  if ((st === 'mach' || st === 'dragon') && d.flurry === st) {
    const kick = st === 'dragon';
    if (e.t % 5 === 2 && e.t < 36) strike(e, d.reach + (kick ? 8 : 4), e.dmg * 0.35, { kb: 1, flurry: true });
    if (e.t === 38) strike(e, d.reach + 6, e.dmg, { kd: true, kb: 8, big: true });
    e.x += e.face * 0.3;
    if (e.t >= 46) {
      setS(e, 'idle');
      e.cool = cd * rand(1, 1.4);
    }
    return true;
  }
  return false;
}
// let go of a held runner: on its own terms, or because someone hit it (broke = the runner broke free)
function enemyRelease(e, broke) {
  const p = e.holdP;
  e.holdP = null;
  e.cool = Math.max(e.cool, e.d.cool * (e.coolMul || 1));
  if (p && p.heldBy === e) {
    p.heldBy = null;
    if (p.state === 'held') {
      setS(p, 'idle');
      p.inv = 40;
    }
  }
  if (broke) {
    setS(e, 'hurt');
    e.t = -16; // reeling: a longer stagger than a flinch
    if (grabbable(e)) e.dazeUntil = G.t + 60; // and dazed: grab them back
    if (p) say(p, 'BROKE FREE', '#7dffb0', 50, 40);
    if (G.training) G.tf.broke = true;
    sfx.hit();
  } else if (e.state === 'hold') setS(e, 'idle');
}
// a held runner: every press is a struggle, and enough of them breaks the hold
function heldTick(p, I) {
  const e = p.heldBy;
  if (!e || e.state !== 'hold' || e.holdP !== p || !G.ents.includes(e)) {
    p.heldBy = null;
    setS(p, 'idle');
    return;
  }
  const dx = (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0);
  let n = 0;
  for (const k of ['punch', 'kick', 'jump', 'dodge', 'gun', 'spell']) if (I.pressed[k]) n++;
  if (dx && dx !== p.lastDx) n++;
  p.lastDx = dx;
  if (n) {
    p.struggle += n;
    p.flash = 2;
  }
  const need = e.d.boss ? 10 : e.d.holdNeed || 6;
  if (p.struggle >= need) enemyRelease(e, true);
}
