/* Cyber City Tactics · src/js/render/r3things.js
 * Painted weapons, machines and beasts for the 3D view, made the same way as the fighters in r3model.js: TRELLIS.2
 * from concept art, shrunk by tools/models/things.py. A weapon is one solid piece held at its grip. The mech walker
 * and the hellhound, the dragon and everything on wheels have bones, moved here from the same numbers that move the block models in r3beasts.js, so how
 * they walk, wind up and hit is unchanged. Until a model has arrived the old simple shape is drawn.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
// size: how long a weapon is, or how tall a machine or beast stands, in street units (a runner is about 45).
// hold: how the thing sits in the fist: [turn about its own length, lean], in radians
const R3_THINGS = {
  w_katana: { size: 27 },
  w_light: { size: 16 },
  w_pipe: { size: 19 },
  w_bat: { size: 22 },
  w_chain: { size: 21 },
  w_baton: { size: 18 },
  w_knucks: { size: 5.6 },
  w_axe: { size: 21 },
  w_hammer: { size: 21 },
  w_staff: { size: 38 },
  w_heavy: { size: 19 },
  w_smg: { size: 19 },
  w_shot: { size: 23 },
  w_rifle: { size: 28 },
  w_smart: { size: 28 },
  w_rail: { size: 31 },
  w_launcher: { size: 25 },
  hound: { size: 27 },
  mech: { size: 50 },
  // a car, a van or a bike: how long it is
  dragon: { size: 58 },
  bike: { size: 48 },
  car: { size: 70 },
  van: { size: 80 },
  drone: { size: 36 },
  turret: { size: 40 },
  forklift: { size: 84 },
  // drawn in numbers, or standing about on the pavement: see r3herd.js
  onlook1: { size: 44 },
  onlook2: { size: 43 },
  onlook3: { size: 44 },
  onlook4: { size: 40 },
  crate: { size: 16 },
  drum: { size: 18 },
  can: { size: 17 },
  vend: { size: 41 },
  chest: { size: 26 },
  dumpster: { size: 34 },
  kiosk: { size: 36 },
  hydrant: { size: 13 }
};
const R3_LOOK = { blade: 'w_katana' }; // what the gear tables call a katana's look
const R3_GUNS = ['light', 'heavy', 'smg', 'shot', 'rifle', 'smart', 'rail', 'launcher'];
/** Which weapon model goes with what a fighter is holding, or null for none (the whip is drawn, not modelled). */
function r3ToolName(e, rig, look) {
  if (rig.gun) {
    const g = e.kind === 'player' && e.eq && e.eq.gun && e.eq.gun.base;
    return 'w_' + (R3_GUNS.includes(g) ? g : 'light');
  }
  if (rig.staff) return 'w_staff';
  const n = look && (R3_LOOK[look] || 'w_' + look);
  return n && R3_THINGS[n] ? n : null;
}
/** The model for a weapon, machine or beast, or null until it's here. */
function r3Thing(name) {
  if (!R3_THINGS[name]) return null;
  if (R3M.got[name] === undefined) r3ModelAsk(name);
  return R3M.got[name] || null;
}
/* ---------- weapons in hand ---------- */
// Puts the weapon in the fist at fh, along ang. Returns how far it reaches past the hand, or 0 when there's no model.
function r3Tool(P, e, name, fh, ang) {
  const M = name && r3Thing(name),
    old = P.tool;
  if (old && old.M !== M) {
    P.body.remove(old.mesh);
    old.mt.dispose();
    old.mesh.customDepthMaterial.dispose();
    P.tool = null;
  }
  if (!M) return 0;
  if (!P.tool) {
    P.tool = r3ModelMesh(M);
    P.tool.mt.userData.rim = P.rim;
    P.body.add(P.tool.mesh);
  }
  const o = P.tool,
    w =
      e.kind === 'player' &&
      e.eq &&
      (e.state === 'shoot' || name.slice(2) === 'light' ? e.eq.gun : e.eq.weapon),
    fx = w && w.mod && AFX_COL[w.mod];
  o.mesh.visible = true;
  o.mesh.position.set(fh[0], fh[1], 4.6);
  o.mesh.rotation.set(0, 0, ang);
  o.U.uFlash.value = e.flash > 0 && e.flash % 2 ? 0.3 : 0;
  // an affix flickers its colour along whatever is lit on the weapon
  o.U.uOwn.value = fx && (G.t >> 3) % 3 === 0 ? 0 : 1;
  if (fx) o.U.uLit.value.set(afxCol(w.mod));
  return M.reach;
}
// A monowhip: a glowing line that curls off the handle and lashes straight out on a swing, as in 2D
function r3Whip(P, on, fh, ang, swing) {
  if (!on) {
    if (P.whip) P.whip.g.visible = false;
    return;
  }
  const T = THREE;
  if (!P.whip) {
    const g = new T.Group(),
      m = new T.MeshBasicMaterial({ color: new T.Color('#ff3d8b').multiplyScalar(2.4), toneMapped: false }),
      seg = [];
    for (let i = 0; i < 10; i++) {
      seg.push(new T.Mesh(R3.geo.cyl, m));
      g.add(seg[i]);
    }
    P.body.add(g);
    P.whip = { g, m, seg };
  }
  const reach = swing ? 26 : 16,
    wave = swing ? 0.6 : 3.5,
    c = Math.cos(ang),
    s = Math.sin(ang);
  P.whip.g.visible = true;
  P.whip.g.position.set(fh[0], fh[1], 4.6);
  let ax = c * 4,
    ay = s * 4;
  P.whip.seg.forEach((q, i) => {
    const u = (i + 1) / 10,
      x = 4 + u * reach,
      y = -Math.sin(u * 5 + G.t * 0.25) * wave * u - (swing ? 0 : u * u * 14),
      bx = x * c - y * s,
      by = x * s + y * c;
    r3Seg(q, ax, ay, 0, bx, by, 0, 0.55 - u * 0.25);
    ax = bx;
    ay = by;
  });
}
function r3ToolDrop(P) {
  if (P.tool) {
    P.body.remove(P.tool.mesh);
    P.tool.mt.dispose();
    P.tool.mesh.customDepthMaterial.dispose();
    P.tool = null;
  }
  if (P.whip) P.whip.m.dispose();
}
/* ---------- machines and beasts ---------- */
// Builds one from its model: the same shape of object r3Beast() makes, with a skinned mesh in place of the parts
function r3ThingBeast(K, o, M) {
  const q = r3ModelMesh(M);
  o.mdl = q;
  o.parts = {};
  K.body.add(q.mesh);
  for (const id in M.B) r3ModelBone(o, id, M.B[id].a, M.B[id].b); // standing as it was painted
  if (R3_EXTRA[o.beast]) R3_EXTRA[o.beast](K, o);
}
function r3ThingDrop(o) {
  for (const q of [o.mdl, o.man]) {
    if (!q) continue;
    q.mesh.parent.remove(q.mesh); // before r3Dispose(): its geometry and pictures belong to every one of its kind
    q.mt.dispose();
    q.mesh.customDepthMaterial.dispose();
  }
}
const r3Off = (p, dx, dy) => [p[0] + dx, p[1] + dy, p[2]];
// swing the segment from a to b about a by an angle in the plane of the picture
function r3Swing(a, b, t) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    c = Math.cos(t),
    s = Math.sin(t);
  return [a[0] + x * c - y * s, a[1] + x * s + y * c, b[2]];
}
// Turn a part about its own joint, from how it was painted, on top of whatever the part it hangs from is doing
function r3Turn(o, id, of, rx, ry, rz, dx, dy) {
  const B = o.mdl.M.B,
    uB = o.mdl.U.uB.value,
    m = uB[B[id].i],
    p = B[id].a,
    a = Math.cos(rx),
    b = Math.sin(rx),
    c = Math.cos(ry),
    d = Math.sin(ry),
    e = Math.cos(rz),
    f = Math.sin(rz),
    r = [
      c * e,
      -c * f,
      d,
      a * f + b * e * d,
      a * e - b * f * d,
      -b * c,
      b * f - a * e * d,
      b * e + a * f * d,
      a * c
    ],
    t = [dx || 0, dy || 0, 0].map(
      (v, k) => v + p[k] - r[k * 3] * p[0] - r[k * 3 + 1] * p[1] - r[k * 3 + 2] * p[2]
    );
  m.set(r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2], 0, 0, 0, 1);
  if (of) m.premultiply(uB[B[of].i]);
}
// a vehicle's two axles, and the colour it left the factory in
function r3Drive(o, e, k, col, dye) {
  const a = -(((e.walk || 0) * k) % (Math.PI * 2));
  r3Turn(o, 'wheelF', 'body', 0, 0, a);
  r3Turn(o, 'wheelB', 'body', 0, 0, a);
  if (o.dye !== col) {
    o.dye = col;
    o.mdl.U.uCoatK.value = col ? 1 : 0;
    if (col) o.mdl.U.uCoat.value.set(col).multiplyScalar(dye);
  }
}
// what's still drawn by code on top of a model
const R3_EXTRA = {
  // the light inside a loot chest
  chest(K, o) {
    o.P.gold = K.part(K.G3.box, K.glow('#ffc63d', 2.4), 21, 0.6, 16, 0, 14.2, 0);
    o.P.gold.visible = false;
    o.mdl.mt.side = THREE.DoubleSide; // an open lid is seen from inside
  },
  forklift(K, o) {
    o.P.eyes = [-10.5, 10.5].map(z => K.part(K.G3.box, K.glow('#ffe28a', 2.6), 1.6, 3, 3, 2.4, 37, z));
    o.P.lamp = K.part(K.G3.gem, K.glow('#ff8a3d', 3), 2.4, 2.6, 2.4, -7.9, 43.6, 0);
  },
  turret(K, o) {
    o.body.position.x = 4; // its post stands behind the middle of the model
    o.P.flash = K.part(K.G3.gem, K.glow('#ffe28a', 3), 3.4, 3.4, 3.4, 22, 31.6, 0);
  },
  // the blur over a drone's four fans
  drone(K, o) {
    const m = new THREE.MeshBasicMaterial({
      color: '#c8dcff',
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      toneMapped: false
    });
    o.P.rotors = [];
    for (const x of [-12.4, 12.4])
      for (const z of [-13.5, 13.5]) o.P.rotors.push(K.part(K.G3.box, m, 7.6, 0.3, 1.5, x, 7.1, z));
  },
  // the fire gathering in Ssareth's throat
  dragon(K, o) {
    o.P.fire = K.part(K.G3.head, K.glow('#ff8a3d', 3), 3, 3, 3);
    o.P.fire.visible = false;
  },
  van(K, o) {
    o.P.bar = [5.5, -5.5].map(z => K.part(K.G3.box, K.glow('#ff3d4a'), 4.4, 4.2, 10.8, 8.4, 45.7, z));
  }
};
// one of the painted dockers, sat at the wheel
function r3Driver(o) {
  const M = R3M.got.docker;
  if (!M) return R3M.got.docker === undefined && r3ModelAsk('docker');
  const q = (o.man = r3ModelMesh(M)),
    at = { mdl: q },
    sit = (id, of, a, x, y) => r3Turn(at, id, of, 0, 0, a, x, y);
  sit('hips', null, 0);
  sit('chest', 'hips', -0.08);
  sit('head', 'chest', 0.05);
  for (const t of ['F', 'B']) {
    sit('armU' + t, 'chest', 0.75);
    sit('armL' + t, 'armU' + t, 0.75);
    sit('thigh' + t, 'hips', 1.35);
    sit('shin' + t, 'thigh' + t, -1.15);
    sit('foot' + t, 'shin' + t, -0.2);
  }
  q.mesh.scale.setScalar(0.62);
  q.mesh.position.set(-11, 23.5 - M.B.hips.a[1] * 0.62, 0);
  o.body.add(q.mesh);
}
const R3_MOVE = {
  vend(o, e) {
    o.mdl.U.uGlow.value = e.state === 'dead' ? 0.1 : 1.3 + 0.25 * Math.sin(G.t * 0.1 + e.x);
  },
  // a loot chest: lit in its tier's colour, and its lid falls back when it's opened
  chest(o, e) {
    const open = e.state === 'dead' ? Math.min(1.7, e.t * 0.12) : 0,
      U = o.mdl.U;
    r3Turn(o, 'lid', 'base', -open, 0, 0);
    U.uOwn.value = 0;
    U.uLit.value.set(G.dun ? ['#efe9ff', '#efe9ff', '#45d2ff', '#ffc63d'][G.dun.b.tier] : '#ffc63d');
    o.P.gold.visible = open > 0;
    o.P.gold.material.color.copy(U.uLit.value).multiplyScalar(2.4);
    U.uGlow.value = open ? 2.4 : 1.5 + 0.3 * Math.sin(G.t * 0.08 + e.x);
  },
  // the docks' forklift: the forks lift while it lines up, the lamp turns, it shudders as it sounds its horn
  forklift(o, e) {
    const P = o.P,
      dead = e.state === 'dead',
      hot = e.fs === 'horn' || e.fs === 'ram';
    if (!o.man) r3Driver(o);
    if (o.man) o.man.mesh.visible = !dead;
    r3Drive(o, e, 0.13);
    o.lift = o.lift === undefined ? 0 : o.lift + ((e.fs === 'line' ? 13 : 0) - o.lift) * 0.15;
    r3Turn(o, 'forks', 'body', 0, 0, 0, 0, o.lift);
    P.lamp.visible = !dead && (G.t >> 3) % 2 === 0;
    for (const m of P.eyes) {
      m.visible = !dead;
      m.scale.set(1.6, hot ? 5 : 3, hot ? 5 : 3);
    }
    o.body.position.x = e.fs === 'horn' && !RM ? Math.sin(G.t * 1.6) * 1.2 : 0;
    o.body.position.y = dead ? 9 : 0;
    o.body.rotation.z = dead ? 0.3 : e.fs === 'ram' ? 0.05 : 0;
    o.mdl.U.uGlow.value = dead ? 0.2 : 1.3;
  },
  // a sentry turret: its eyes say whose side it's on, and a dead one hangs its gun
  turret(o, e) {
    const dead = e.state === 'dead',
      off = dead || (e.stunT > 0 && !((G.t >> 2) % 2)),
      U = o.mdl.U;
    U.uOwn.value = 0;
    U.uLit.value.set(off ? '#1c1626' : e.stunT > 0 ? '#45d2ff' : e.team === 0 ? '#7dffb0' : '#ff3d4a');
    U.uGlow.value = off ? 1 : 1.7;
    o.P.flash.visible = e.flash > 0 && !dead;
    o.drop = o.drop === undefined ? 0 : o.drop + ((dead ? -0.42 : 0) - o.drop) * 0.15;
    r3Turn(o, 'head', 'base', 0, 0, o.drop, e.flash > 0 && !dead ? -1.2 : 0);
  },
  drone(o, e) {
    const dead = e.state === 'dead';
    o.P.rotors.forEach((r, i) => {
      r.visible = !dead;
      r.rotation.y = (i % 2 ? -1 : 1) * G.t * 0.9 + i;
    });
    o.body.rotation.z = dead ? -e.t * 0.2 : e.state === 'walk' ? -0.12 : 0;
    o.body.position.y = -5.5 + Math.sin(G.t * 0.12 + e.x) * 1.2;
    o.mdl.U.uGlow.value = dead ? 0.3 : e.state === 'aim' && e.t % 6 < 3 ? 4 : 1.6;
  },
  car(o, e) {
    r3Drive(o, e, 0.22, e.col, 0.9);
  },
  bike(o, e) {
    r3Drive(o, e, 0.28, e.pal && e.pal.acc, 0.6);
  },
  van(o, e) {
    r3Drive(o, e, 0.22);
    o.body.rotation.x = e.ramT > 0 ? Math.sign(e.ramY - e.y) * 0.04 : 0;
    // the light bar: one side, then the other
    o.P.bar.forEach((q, i) => {
      const on = e.state !== 'dead' && (G.t >> 3) % 2 === i;
      q.material.color.set(i ? '#45d2ff' : '#ff3d4a').multiplyScalar(on ? 3.4 : 0.25);
    });
  },
  // Ssareth: wings that beat in the air and fold on the ground, a neck that rears back to breathe and strikes to bite
  dragon(o, e) {
    const st = e.state,
      dead = st === 'dead',
      air = e.ph === 'air' || e.ph === 'takeoff' || e.ph === 'dive',
      flap = air ? Math.sin(G.t * 0.22) : Math.sin(G.t * 0.04) * 0.12,
      lag = air ? Math.sin(G.t * 0.22 - 0.9) : flap,
      breath = st === 'breath' || !!(e.br && e.br.t > 0),
      swipe = st === 'swipe' && e.t >= 12 && e.t <= 22,
      walk = st === 'walk' ? e.walk * 0.15 : 0,
      to = (k, v) => (o.ease[k] = o.ease[k] === undefined ? v : o.ease[k] + (v - o.ease[k]) * 0.22);
    if (!o.ease) o.ease = {};
    o.body.rotation.z = dead ? -Math.min(0.12, e.t * 0.01) : 0;
    const dip = dead
      ? -Math.min(9, e.t * 0.4)
      : air
        ? -flap * 1.6
        : st === 'walk'
          ? -Math.abs(Math.sin(walk)) * 1.5
          : Math.sin(G.t * 0.05) * 0.5;
    r3Turn(o, 'body', null, 0, 0, 0, 0, dip);
    const nod = Math.sin(G.t * 0.05 + 1) * 0.03,
      neck = to('neck', dead ? -0.75 : breath ? 0.16 : swipe ? -0.5 : nod),
      head = to('head', dead ? 0.3 : breath ? 0.12 : swipe ? 0.25 : -nod),
      jaw = to('jaw', dead ? 0.1 : breath ? -0.12 : swipe ? 0 : 0.42);
    r3Turn(o, 'neck', 'body', 0, 0, neck);
    r3Turn(o, 'head', 'neck', 0, 0, head);
    r3Turn(o, 'jaw', 'head', 0, 0, jaw);
    const fire = o.P.fire,
      F = o.mdl.M.B.jaw;
    fire.visible = breath;
    if (breath) {
      fire.position.set(F.a[0] + 5, F.a[1] - 1.5, 0).applyMatrix4(o.mdl.U.uB.value[F.i]);
      fire.scale.setScalar(2.6 + Math.sin(G.t * 0.5) * 0.7);
    }
    const lash = st === 'tail' && e.t > 16 && e.t < 30;
    r3Turn(
      o,
      'tail',
      'body',
      0,
      to('sweep', lash ? Math.sin((e.t - 16) * 0.45) * 1.1 : Math.sin(G.t * 0.05) * 0.22),
      to('tail', lash ? 0.3 : dead ? 0.25 : Math.sin(G.t * 0.07) * 0.06)
    );
    for (const [id, ph] of [
      ['hindF', 0],
      ['foreF', Math.PI],
      ['hindB', Math.PI],
      ['foreB', 0]
    ])
      r3Turn(
        o,
        id,
        'body',
        0,
        0,
        to(id, dead ? (id[0] === 'h' ? 0.5 : -0.5) : air ? -0.55 : 0) +
          (walk ? Math.sin(walk + ph) * 0.32 : 0)
      );
    // out wide to fly, swept back along its flanks to walk
    const back = to('back', air ? 0 : dead ? 0.9 : 0.5),
      drop = to('drop', air ? 0.15 : dead ? 0.8 : 0.1);
    for (const [id, s] of [
      ['F', 1],
      ['B', -1]
    ]) {
      r3Turn(o, 'wing' + id, 'body', s * (drop - flap * 0.62), -s * back, 0);
      r3Turn(o, 'wtip' + id, 'wing' + id, s * (-lag * 0.45 + (air ? 0 : 0.25)), -s * back * 0.5, 0);
    }
    o.mdl.U.uGlow.value = dead ? 0.2 : breath ? 3 + Math.sin(G.t * 0.5) : swipe ? 1.8 : 0.9;
  },
  // four legs that gallop, a head that leads, jaws that open for the bite, a tail that wags
  hound(o, e) {
    const B = o.mdl.M.B,
      st = e.state,
      run = st === 'walk' || st === 'lunge',
      leap = st === 'lunge' && e.z > 0,
      wind = st === 'windup',
      ph = e.walk * 0.35,
      lying = st === 'down' || st === 'dead';
    // knocked down it rolls onto its side, legs out
    const fell = lying && !(e.z > 0) ? Math.min(1, (e.t + 1) / 9) : 0;
    o.body.rotation.x = -1.35 * fell;
    o.body.rotation.z = lying && !fell ? 0.6 : run && !leap ? -Math.sin(ph) * 0.07 : wind ? 0.1 : 0;
    o.body.position.y = 8 * fell;
    o.body.position.z = 14 * fell;
    const dip = wind ? -2.2 : run && !leap ? Math.sin(ph * 2) * 0.7 : Math.sin(G.t * 0.06 + e.x) * 0.25;
    r3ModelBone(o, 'body', r3Off(B.body.a, 0, dip), r3Off(B.body.b, 0, dip));
    const ha = r3Off(B.head.a, 0, dip),
      nod = leap
        ? 0.22
        : wind
          ? -0.22
          : run
            ? Math.sin(ph * 2 + 0.6) * 0.07
            : Math.sin(G.t * 0.045 + e.x) * 0.05,
      hb = r3Swing(ha, r3Off(B.head.b, 0, dip), nod);
    r3ModelBone(o, 'head', ha, hb);
    if (B.jaw) {
      // the jaw hangs from the head: turn its rest place with the nod, then let it drop open
      const rest = r3Off(B.jaw.a, 0, dip),
        ja = r3Swing(ha, rest, nod),
        jb = r3Swing(ha, r3Off(B.jaw.b, 0, dip), nod),
        open = leap ? 0.5 : wind ? 0.3 : lying ? 0.1 : 0.06 + 0.06 * Math.sin(G.t * 0.3 + e.x);
      r3ModelBone(o, 'jaw', ja, r3Swing(ja, jb, -open));
    }
    const ta = r3Off(B.tail.a, 0, dip);
    r3ModelBone(
      o,
      'tail',
      ta,
      r3Swing(ta, r3Off(B.tail.b, 0, dip), Math.sin(G.t * 0.4 + e.x) * 0.25 + (run ? -0.25 : 0))
    );
    for (const [id, off] of [
      ['fl', 0],
      ['fr', Math.PI * 0.85],
      ['bl', Math.PI],
      ['br', Math.PI * 1.85]
    ]) {
      const U = B[id + 'U'],
        L = B[id + 'L'],
        back = id[0] === 'b',
        a = r3Off(U.a, 0, dip),
        sw = leap ? (back ? -8 : 8) : run ? Math.sin(ph + off) * 6.5 : lying ? (back ? -4 : 4) : 0,
        up = leap ? 5 : run ? Math.max(0, Math.cos(ph + off)) * 4 : 0,
        f = r3Off(L.b, sw, up),
        // the way each knee is painted decides the way it bends
        side = (U.b[0] - U.a[0]) * (L.b[1] - U.a[1]) - (U.b[1] - U.a[1]) * (L.b[0] - U.a[0]) > 0 ? 1 : -1,
        k = r3Joint(a, f, U.L, L.L, side);
      r3ModelBone(o, id + 'U', a, k);
      r3ModelBone(o, id + 'L', k, f);
    }
    o.mdl.U.uGlow.value = wind || leap ? 2 : 1.1 + 0.35 * Math.sin(G.t * 0.21 + e.x);
  },
  // a hull that rides on two legs, rocks back when it fires and sinks for the stomp
  mech(o, e) {
    const B = o.mdl.M.B,
      st = e.state,
      ph = e.walk * 0.18,
      bob = st === 'walk' ? -Math.abs(Math.cos(ph)) * 1.6 : Math.sin(G.t * 0.05 + e.x) * 0.3,
      sink = (st === 'slam' && e.t < 24 ? -Math.min(6, e.t * 0.5) : 0) + bob,
      kick = st === 'shoot' || (st === 'aim' && e.t % 10 < 2) ? -2 : 0;
    o.body.rotation.z = st === 'dead' ? -Math.min(0.5, e.t * 0.02) : 0;
    const ha = r3Off(B.hull.a, kick, sink),
      hb = r3Off(B.hull.b, kick, sink);
    r3ModelBone(o, 'hull', ha, r3Swing(ha, hb, st === 'walk' ? Math.sin(ph) * 0.03 : kick ? 0.05 : 0));
    for (const [id, a0] of [
      ['F', 0],
      ['B', Math.PI]
    ]) {
      const TH = B['thigh' + id],
        SH = B['shin' + id],
        FT = B['foot' + id],
        sw = st === 'walk' ? Math.sin(ph + a0) * 6 : 0,
        up = st === 'walk' ? Math.max(0, Math.cos(ph + a0)) * 4 : 0,
        a = r3Off(TH.a, 0, sink),
        an = r3Off(SH.b, sw, up),
        side =
          (TH.b[0] - TH.a[0]) * (SH.b[1] - TH.a[1]) - (TH.b[1] - TH.a[1]) * (SH.b[0] - TH.a[0]) > 0 ? 1 : -1,
        k = r3Joint(a, an, TH.L, SH.L, side);
      r3ModelBone(o, 'thigh' + id, a, k);
      r3ModelBone(o, 'shin' + id, k, an);
      r3ModelBone(
        o,
        'foot' + id,
        r3Off(FT.a, sw, up),
        r3Swing(r3Off(FT.a, sw, up), r3Off(FT.b, sw, up), up * 0.05)
      );
    }
    const turning = (e.turnT || 0) > 0;
    o.mdl.U.uGlow.value =
      st === 'aim' ? ((e.t >> 1) % 2 ? 3 : 1) : 1.15 + 0.25 * Math.sin(G.t * 0.2) + (turning ? 0.6 : 0);
  }
};
