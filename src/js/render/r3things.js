/* Cyber City Tactics · src/js/render/r3things.js
 * Painted weapons, machines and beasts for the 3D view, made the same way as the fighters in r3model.js: TRELLIS.2
 * from concept art, shrunk by tools/models/things.py. A weapon is one solid piece held at its grip. The mech walker
 * and the hellhound have bones, moved here from the same numbers that move the block models in r3beasts.js, so how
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
  mech: { size: 50 }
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
}
function r3ThingDrop(o) {
  if (!o.mdl) return;
  o.mdl.mesh.parent.remove(o.mdl.mesh); // before r3Dispose(): its geometry and pictures belong to every one of its kind
  o.mdl.mt.dispose();
  o.mdl.mesh.customDepthMaterial.dispose();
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
const R3_MOVE = {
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
