/* Cyber City Tactics · src/js/render/r3figs.js
 * Everyone in the 3D view. Fighters are low-poly puppets driven by the same pose the 2D figure eases toward
 * every frame (hips, shoulders, hands, feet, knee bend, lean), so every punch, throw and stagger is the one the
 * game already animates. Creatures and machines without a puppet (drones, mechs, hounds, the dragon, vending
 * machines, bikes) are their 2D drawings on camera-facing cards, so nothing is ever missing. Also here: ground
 * shadows, elite rings, street props, and particles as glowing points.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
// a 2D context that draws nothing: running drawFig against it keeps each fighter's pose current without
// painting anything
const R3NULL = (() => {
  const o = {},
    grad = { addColorStop() {} };
  const P = typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype : {};
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (d && typeof d.value === 'function') o[k] = () => {};
  }
  o.measureText = () => ({ width: 0 });
  o.createLinearGradient = o.createRadialGradient = o.createConicGradient = () => grad;
  o.createPattern = () => null;
  o.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
  o.globalAlpha = 1;
  return o;
})();
const R3_PROPS = { can: 1, crate: 1, drum: 1 };
/* ---------- shared pieces ---------- */
function r3InitFigs() {
  const T = THREE,
    F = R3;
  F.figs = new T.Group();
  F.scene.add(F.figs);
  F.geo = {
    cyl: new T.CylinderGeometry(1, 1, 1, 6),
    tor: new T.CylinderGeometry(1, 0.86, 1, 4, 1),
    head: new T.IcosahedronGeometry(1, 1),
    gem: new T.IcosahedronGeometry(1, 0),
    box: new T.BoxGeometry(1, 1, 1),
    cap: new T.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    ring: new T.TorusGeometry(1, 0.08, 4, 24),
    disc: new T.PlaneGeometry(1, 1)
  };
  F.geo.tor.rotateY(Math.PI / 4);
  F.geo.ring.rotateX(Math.PI / 2);
  F.geo.disc.rotateX(-Math.PI / 2);
  // a soft round shadow
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  const g = sc.getContext('2d'),
    gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.35)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  F.shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(sc),
    transparent: true,
    depthWrite: false,
    toneMapped: false
  });
  F.pool = new Map(); // entity → its 3D object
  F.propPool = new Map();
  F.tmpQ = new T.Quaternion();
  F.up = new T.Vector3(0, 1, 0);
  F.a = new T.Vector3();
  F.b = new T.Vector3();
  F.col = new T.Color();
  r3InitParts();
  // one puppet and one card kept far below the street, so their shaders compile with each district
  const warm = r3Puppet();
  warm.root.position.y = warm.shadow.position.y = warm.ring.position.y = -5000;
  r3ModelWarm();
  const wc = r3Card({ d: {} });
  wc.card.position.y = -5000;
}
// a limb segment from a to b: a stretched cylinder
function r3Seg(m, ax, ay, az, bx, by, bz, r) {
  const F = R3,
    a = F.a.set(ax, ay, az),
    d = F.b.set(bx - ax, by - ay, bz - az),
    L = d.length() || 0.001;
  m.position.set(ax + d.x / 2, ay + d.y / 2, az + d.z / 2);
  m.quaternion.setFromUnitVectors(F.up, d.multiplyScalar(1 / L));
  m.scale.set(r, L, r);
  return a;
}
function r3Mat(hex, rough, emis) {
  const m = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: rough === undefined ? 0.62 : rough,
    metalness: 0.05,
    flatShading: true,
    envMapIntensity: 0.6
  });
  if (emis) {
    m.emissive.set(emis);
    m.emissiveIntensity = 2.2;
  }
  m.userData.base = hex;
  m.onBeforeCompile = r3Rim;
  return m;
}
const R3ROLES = ['skin', 'coat', 'coat2', 'pants', 'boot', 'hair', 'acc', 'arm', 'dark'];
const R3_NOSHADOW = [
  'bHand',
  'bKnee',
  'fKnee',
  'neck',
  'eyes',
  'fElbow',
  'fHand',
  'wpn2',
  'orb',
  'shield',
  'belt',
  'buckle',
  'collar',
  'padF',
  'padB',
  'spine',
  'pipe',
  'cuff'
];
/* ---------- the puppet ---------- */
function r3Puppet() {
  const T = THREE,
    G3 = R3.geo,
    root = new T.Group(),
    pivot = new T.Group(),
    inner = new T.Group(),
    body = new T.Group();
  root.add(pivot);
  pivot.add(inner);
  inner.add(body);
  const mats = {};
  for (const r of R3ROLES) mats[r] = r3Mat('#888888', r === 'skin' ? 0.55 : r === 'boot' ? 0.4 : 0.7);
  mats.glow = new T.MeshBasicMaterial({ color: '#45d2ff', toneMapped: false });
  mats.metal = r3Mat('#8a8f9c', 0.3);
  mats.metal.metalness = 0.7;
  const m = (geo, mat) => {
    const x = new T.Mesh(geo, mat);
    x.castShadow = true;
    body.add(x);
    return x;
  };
  const P = {
    root,
    pivot,
    inner,
    body,
    mats,
    // back limbs first, in their colours; the front set gets its colours each frame
    bArmU: m(G3.cyl, mats.coat2),
    bArmL: m(G3.cyl, mats.coat2),
    bHand: m(G3.gem, mats.skin),
    bThigh: m(G3.cyl, mats.pants),
    bShin: m(G3.cyl, mats.pants),
    bKnee: m(G3.gem, mats.pants),
    bBoot: m(G3.box, mats.boot),
    hips: m(G3.box, mats.pants),
    torso: m(G3.tor, mats.coat),
    tails: m(G3.box, mats.coat2),
    fThigh: m(G3.cyl, mats.pants),
    fShin: m(G3.cyl, mats.pants),
    fKnee: m(G3.gem, mats.pants),
    fBoot: m(G3.box, mats.boot),
    neck: m(G3.cyl, mats.skin),
    head: m(G3.head, mats.skin),
    hair: m(G3.cap, mats.hair),
    helm: m(G3.box, mats.acc),
    eyes: m(G3.box, mats.glow),
    fArmU: m(G3.cyl, mats.arm),
    fArmL: m(G3.cyl, mats.arm),
    fElbow: m(G3.gem, mats.arm),
    fHand: m(G3.gem, mats.skin),
    wpn: m(G3.box, mats.metal),
    wpn2: m(G3.box, mats.dark),
    orb: m(G3.gem, new T.MeshBasicMaterial({ color: '#ff6a3d', toneMapped: false, transparent: true })),
    shield: m(G3.box, new T.MeshStandardMaterial({ color: '#9fb4d8', transparent: true, opacity: 0.45 })),
    // detail: a belt with a lit buckle, a raised collar, shoulder plates for the armoured, gloves
    belt: m(G3.box, mats.dark),
    buckle: m(G3.box, new T.MeshBasicMaterial({ color: '#45d2ff', toneMapped: false })),
    collar: m(G3.tor, mats.coat2),
    padF: m(G3.gem, mats.acc),
    padB: m(G3.gem, mats.acc),
    spine: m(G3.box, new T.MeshBasicMaterial({ color: '#45d2ff', toneMapped: false }))
  };
  P.pipe = m(G3.box, P.spine.material);
  P.cuff = m(G3.cyl, P.spine.material);
  // only the limbs, body, head and weapon cast shadows: the small parts (joints, hands, eyes, belt, buckle,
  // collar, pads, glows) lie inside the limbs' own shadow, and each caster is one more draw call in the
  // shadow pass, about half of each puppet's
  for (const k of R3_NOSHADOW) P[k].castShadow = false;
  P.sec = { tail: 0, hair: 0, recoil: 0, px: null, pz: 0, fl: 0 };
  const shadow = new T.Mesh(G3.disc, R3.shadowMat);
  shadow.renderOrder = 1;
  const ring = new T.Mesh(G3.ring, new T.MeshBasicMaterial({ color: '#ff3d4a', toneMapped: false }));
  P.shadow = shadow;
  P.ring = ring;
  R3.figs.add(root, shadow, ring);
  return P;
}
// colour every role from the fighter's palette; a hit flash turns them all white for a frame
function r3Paint(P, e, rig) {
  const pal = e.pal || {},
    fl = e.flash > 0 && e.flash % 2,
    isP = e.kind === 'player',
    armor =
      isP && e.eq && e.eq.armor && e.eq.armor.rar
        ? ['', e.idx ? '#6a2f80' : '#1d3f63', '#4a3a18', '#3a2a50', '#4a3010'][e.eq.armor.rar]
        : null,
    cyb = isP && e.cy && e.cy.arm > 0,
    elem = e.state === 'dead' ? e.elem : null,
    ch = elem === 'fire' ? Math.min(0.8, e.t / 30) : 0,
    style = rig.style;
  const want = {
    skin: pal.skin || '#c98a6b',
    coat: armor || pal.coat || '#3a3048',
    coat2: pal.coat2 || pal.coat || '#2a2236',
    pants: pal.pants || '#22202c',
    boot: pal.boot || '#141018',
    hair: pal.hair || '#1b1520',
    acc: pal.acc || '#45d2ff',
    arm:
      style === 'runner'
        ? cyb
          ? pal.cyber || '#c9f4ff'
          : armor || pal.coat || '#3a3048'
        : style === 'blade'
          ? '#c9d2e6'
          : pal.coat || '#3a3048',
    dark: '#1a1622'
  };
  const key = (fl ? 'F' : '') + ch.toFixed(2) + want.coat + want.arm + want.skin;
  if (P.paintKey === key && P.palRef === pal) return;
  P.paintKey = key;
  P.palRef = pal;
  for (const r of R3ROLES) {
    const mt = P.mats[r];
    if (fl) {
      // a warm flash, not a blinding one: the punch that caused it has to stay visible
      mt.color.set('#ffe9d8');
      mt.emissive.set('#ff9a6a');
      mt.emissiveIntensity = 0.42;
    } else {
      mt.color.set(want[r]);
      if (ch) mt.color.lerp(R3.col.set('#1a1418'), ch);
      mt.emissive.set('#000000');
      mt.emissiveIntensity = 1;
    }
  }
  // cyber arms and runner accents glow faintly
  if (!fl && cyb) {
    P.mats.arm.emissive.set(pal.acc || '#45d2ff');
    P.mats.arm.emissiveIntensity = 0.25;
  }
  // eyes: a visor in the runner's accent, elites' eyes in their colour, everyone else dark
  const eye = e.elite === 'berserk' || e.elite === 'vampiric' ? ELITES[e.elite].col : isP ? pal.acc : null;
  P.mats.glow.color.set(eye || '#120c18');
  if (eye) P.mats.glow.color.multiplyScalar(2.2);
}
const HAIRLESS = { helmet: 1, riot: 1, ghoul: 1, sec: 1 };
const LONGCOAT = { runner: 1, mage: 1, doc: 1, beard: 1, vamp: 1 };
// Pose the puppet from the 2D figure's eased pose (local 2D coordinates: x forward, y down)
function r3Pose(P, e) {
  const p = e._pose,
    rig = e._rig || {},
    st = e.state,
    t = e.t;
  if (!p) return false;
  if (r3ModelDress(P, e)) {
    r3ModelPose(P, e);
    const [h, el] = P.mdl.hand;
    r3Held(P, e, rig, h, el, st, t);
    for (const k of ['wpn', 'wpn2', 'orb']) P[k].position.z = h[2];
    if (P.tool) P.tool.mesh.position.z = h[2];
    if (P.whip) P.whip.g.position.z = h[2];
    return true;
  }
  const style = rig.style || 'runner';
  r3Paint(P, e, rig);
  const hip = [p[0], -p[1]],
    sh0 = [p[2] + p[14], -p[3]],
    ff = [p[4], -p[5]],
    bf = [p[6], -p[7]],
    fh = [p[8], -p[9]],
    bh = [p[10], -p[11]],
    fkb = p[12],
    bkb = p[13];
  const knee = (a, c, bend) => {
    // the 2D joint(): bend sideways from the a→c line (flipped for y up)
    const mx = (a[0] + c[0]) / 2,
      my = (a[1] + c[1]) / 2,
      dx = c[0] - a[0],
      dy = c[1] - a[1],
      L = Math.hypot(dx, dy) || 1;
    return [mx + (dy / L) * bend, my - (dx / L) * bend];
  };
  const ZF = 3.2,
    ZB = -3.2;
  // legs
  const hb = [hip[0] - 2, hip[1]],
    hf = [hip[0] + 2, hip[1]],
    kb = knee(hb, bf, -bkb),
    kf = knee(hf, ff, -fkb);
  r3Seg(P.bThigh, hb[0], hb[1], ZB, kb[0], kb[1], ZB, 3);
  r3Seg(P.bShin, kb[0], kb[1], ZB, bf[0], bf[1] + 1.5, ZB, 2.6);
  P.bKnee.position.set(kb[0], kb[1], ZB);
  P.bKnee.scale.setScalar(3);
  P.bBoot.position.set(bf[0] + 0.8, bf[1] + 1.4, ZB);
  P.bBoot.scale.set(8.4, 3.8, 5.4);
  r3Seg(P.fThigh, hf[0], hf[1], ZF, kf[0], kf[1], ZF, 3);
  r3Seg(P.fShin, kf[0], kf[1], ZF, ff[0], ff[1] + 1.5, ZF, 2.6);
  P.fKnee.position.set(kf[0], kf[1], ZF);
  P.fKnee.scale.setScalar(3);
  P.fBoot.position.set(ff[0] + 0.8, ff[1] + 1.4, ZF);
  P.fBoot.scale.set(8.4, 3.8, 5.4);
  // hips and torso: a tapered block from the hips to the shoulders
  P.hips.position.set(hip[0], hip[1] - 1, 0);
  P.hips.scale.set(11, 5, 9);
  P.hips.rotation.set(0, 0, 0);
  const tx = sh0[0] - hip[0],
    ty = sh0[1] - hip[1];
  r3Seg(P.torso, hip[0], hip[1] - 1, 0, sh0[0], sh0[1] + 1, 0, 1);
  const breathe = st === 'idle' ? 1 + 0.025 * Math.sin(G.t * 0.07 + (e.x || 0)) : 1;
  P.torso.scale.set(7.6 * breathe, Math.hypot(tx, ty) + 2, 6.4 * breathe);
  // belt and buckle at the hips, a collar at the neck, plates on the shoulders of the armoured
  const isP = e.kind === 'player',
    acc = (e.pal && e.pal.acc) || '#45d2ff';
  P.belt.position.set(hip[0], hip[1] + 1.6, 0);
  P.belt.rotation.z = P.torso.rotation.z;
  P.belt.scale.set(12, 1.8, 10);
  P.buckle.position.set(hip[0] + 6.4, hip[1] + 1.6, 0);
  P.buckle.scale.set(0.8, 1.6, 3);
  if (P.bucKey !== acc) {
    P.bucKey = acc;
    P.buckle.material.color.set(acc).multiplyScalar(isP ? 2.4 : 0.9);
    P.spine.material.color.set(acc).multiplyScalar(2);
  }
  const collar = style === 'runner' || style === 'mage' || style === 'vamp' || style === 'doc';
  P.collar.visible = collar;
  if (collar) {
    P.collar.position.set(sh0[0] - 0.5, sh0[1] + 1.5, 0);
    P.collar.scale.set(4.2, 3, 4.6);
    P.collar.rotation.z = P.torso.rotation.z;
  }
  const pads = style === 'riot' || style === 'sec' || style === 'helmet' || style === 'horns';
  P.padF.visible = P.padB.visible = pads;
  if (pads) {
    P.padF.position.set(sh0[0] + 1.5, sh0[1] - 1, 3.6);
    P.padB.position.set(sh0[0] + 1.5, sh0[1] - 1, -3.6);
    P.padF.scale.set(3.6, 2.6, 3);
    P.padB.scale.set(3.6, 2.6, 3);
  }
  // a runner's cyberware: a lit line down the spine
  P.spine.visible = P.pipe.visible = P.cuff.visible = isP;
  if (isP) {
    P.spine.position.set((hip[0] + sh0[0]) / 2 - 6.4, (hip[1] + sh0[1]) / 2, 0);
    P.spine.rotation.z = P.torso.rotation.z;
    P.spine.scale.set(0.8, Math.hypot(tx, ty) * 0.7, 1.4);
    // and lit piping down the front of the jacket
    P.pipe.position.set((hip[0] + sh0[0]) / 2 + 5.1, (hip[1] + sh0[1]) / 2 + 1, 2.4);
    P.pipe.rotation.z = P.torso.rotation.z;
    P.pipe.scale.set(0.8, Math.hypot(tx, ty) * 0.75, 0.9);
  }
  // a long coat's tails, swinging with the stride
  P.tails.visible = !!LONGCOAT[style];
  if (P.tails.visible) {
    const sw =
      (st === 'walk' ? Math.sin(e.walk * 0.2) * 2 : 0) - (p[14] || 0) * 0.5 + clamp(P.sec.tail, -9, 9);
    r3Seg(P.tails, hip[0] - 1, hip[1] + 4, -1.5, hip[0] - 3 + sw, hip[1] - 12, -2.5, 1);
    P.tails.scale.set(12, P.tails.scale.y, 7.5);
  }
  // head
  const hd = [sh0[0] + 1, sh0[1] + 7.5];
  r3Seg(P.neck, sh0[0], sh0[1], 0, hd[0], hd[1] - 3, 0, 1.8);
  P.head.position.set(hd[0], hd[1], 0);
  P.head.scale.set(5.3, 5.8, 5);
  P.head.rotation.y = st === 'idle' ? -0.35 : 0;
  const helm = HAIRLESS[style];
  P.hair.visible = !helm;
  P.hair.position.set(hd[0] - 0.8, hd[1] + 0.6, 0);
  P.hair.scale.set(5.9, 5.6, 5.5);
  P.hair.rotation.set(0, 0, 0.22 + P.sec.hair);
  P.helm.visible = style === 'helmet' || style === 'riot' || style === 'sec';
  if (P.helm.visible) {
    P.helm.position.set(hd[0], hd[1] + 1.5, 0);
    P.helm.scale.set(12, 9.5, 11);
  }
  r3Extras(P, e, hd, sh0, hip, fh);
  P.eyes.position.set(hd[0] + 4.2, hd[1] + 0.6, 0.6);
  P.eyes.scale.set(1.6, e.kind === 'player' || helm ? 1.5 : 1, e.kind === 'player' || helm ? 5.4 : 4.2);
  // arms: elbows bend back, as in 2D. knee() already flips joint() for y up, so the bend keeps joint()'s
  // sign: the 2D figure's +3 (knees pass -bkb to both). A -3 here bent every elbow forward and up.
  const shF = [sh0[0] + 2, sh0[1] - 1],
    shB = [sh0[0] - 2, sh0[1] - 1],
    eb = knee(shB, bh, 3),
    ef = knee(shF, fh, 3);
  r3Seg(P.bArmU, shB[0], shB[1], ZB - 1, eb[0], eb[1], ZB - 1, 2.6);
  r3Seg(P.bArmL, eb[0], eb[1], ZB - 1, bh[0], bh[1], ZB - 1, 2.3);
  P.bHand.position.set(bh[0], bh[1], ZB - 1);
  P.bHand.scale.setScalar(2.9);
  r3Seg(P.fArmU, shF[0], shF[1], ZF + 1, ef[0], ef[1], ZF + 1, 2.8);
  r3Seg(P.fArmL, ef[0], ef[1], ZF + 1, fh[0], fh[1], ZF + 1, 2.4);
  P.fElbow.position.set(ef[0], ef[1], ZF + 1);
  P.fElbow.scale.setScalar(2.7);
  P.fHand.position.set(fh[0], fh[1], ZF + 1);
  P.fHand.scale.setScalar(3.2);
  // a runner's lit cuff: the punch you follow with your eye
  if (isP) {
    P.cuff.position.set(ef[0] + (fh[0] - ef[0]) * 0.62, ef[1] + (fh[1] - ef[1]) * 0.62, ZF + 1);
    P.cuff.quaternion.copy(P.fArmL.quaternion);
    P.cuff.scale.set(2.9, 1.3, 2.9);
  }
  // what's in hand
  r3Held(P, e, rig, fh, ef, st, t);
  return true;
}
// melee weapon, gun, staff, spell glow, riot shield: simple shapes along the forearm
function r3Held(P, e, rig, fh, ef, st, t) {
  const isP = e.kind === 'player',
    club = e.club && CLUBS[e.club.kind],
    busy = e.holding || st === 'cast' || st === 'roll' || st === 'beg';
  let look = null;
  if (club && !rig.gun && !busy) look = club.look;
  else if (isP && e.eq && e.eq.weapon && !rig.gun && !busy && st !== 'grab')
    look = e.eq.weapon.look || 'pipe';
  else if (rig.style === 'blade') look = 'blade';
  P.wpn.visible = P.wpn2.visible = false;
  if (P.tool) P.tool.mesh.visible = false;
  if (look || rig.gun || rig.staff) {
    // the blade points along the forearm when swinging, raised when at rest
    let ang = Math.atan2(fh[1] - ef[1], fh[0] - ef[0]);
    if (!rig.swing && !rig.gun) ang += 0.9;
    // the painted weapon, once it's here. The simple shape then only marks where the swing's streak of light goes
    const reach = r3Tool(P, e, r3ToolName(e, rig, look), fh, ang),
      whip = look === 'whip' && !rig.gun && !rig.staff;
    r3Whip(P, whip, fh, ang, rig.swing);
    P.wpn.layers.mask = reach || whip ? 0 : 1;
    P.wpn2.layers.mask = reach ? 0 : 1;
    const len = reach
        ? reach - 1
        : whip
          ? 26
          : rig.gun
            ? 9
            : rig.staff
              ? 26
              : { knucks: 3, pipe: 12, bat: 14, chain: 13, katana: 20, blade: 13, axe: 13, hammer: 13 }[
                  look
                ] || 12,
      w = rig.gun ? 3.2 : look === 'bat' ? 2.6 : look === 'knucks' ? 4 : 1.5;
    P.wpn.visible = true;
    const cx = fh[0] + Math.cos(ang) * (len / 2 + 1),
      cy = fh[1] + Math.sin(ang) * (len / 2 + 1);
    P.wpn.position.set(cx, cy, 4.6);
    P.wpn.rotation.set(0, 0, ang);
    P.wpn.scale.set(len, w, rig.gun ? 2.4 : 1.4);
    const metal = {
      pipe: '#8a8f9c',
      katana: '#e9f6ff',
      blade: '#e9f6ff',
      chain: '#9aa2b4',
      knucks: '#ffc63d'
    }[look];
    P.mats.metal.color.set(
      rig.gun ? '#2a2836' : rig.staff ? '#8a5a3a' : look === 'bat' ? '#8a5a3a' : metal || '#8a8f9c'
    );
    // the grip, with the maker's colour
    P.wpn2.visible = !rig.staff;
    P.wpn2.position.set(fh[0] + Math.cos(ang) * 1.2, fh[1] + Math.sin(ang) * 1.2, 4.6);
    P.wpn2.rotation.set(0, 0, ang);
    P.wpn2.scale.set(4, rig.gun ? 4.5 : 2.6, 2.6);
  } else r3Whip(P, false);
  // a spell gathering in the hand
  P.orb.visible = rig.glow > 0;
  if (P.orb.visible) {
    let gc = e.team ? '#45d2ff' : '#ff6a3d';
    if (isP && e.spells) {
      const id = e.spells[e.spell];
      gc =
        id === 'bolt' || id === 'chain'
          ? '#b98cff'
          : id === 'heal'
            ? '#7dffb0'
            : id === 'barrier'
              ? '#45d2ff'
              : gc;
    }
    P.orb.material.color.set(gc).multiplyScalar(3);
    P.orb.material.opacity = Math.min(1, 0.5 + rig.glow);
    P.orb.position.set(fh[0] + 4, fh[1], 5);
    P.orb.scale.setScalar(2 + rig.glow * 3 + Math.sin(G.t * 0.6) * 0.5);
  }
  P.shield.visible = rig.style === 'riot' && st !== 'grabbed';
  if (P.shield.visible) {
    P.shield.position.set(fh[0] + 3, fh[1] - 2 - 13, 7);
    P.shield.scale.set(2, 30, 14);
  }
}
// The whole-body turn for falls, rolls, grabs and pile drivers, as drawFig does it (in its mirrored frame)
function r3Body(P, e, sq) {
  const st = e.state,
    t = e.t,
    lying = st === 'down' || st === 'dead',
    rk = e.react,
    elem = st === 'dead' ? e.elem : null,
    fwd = st === 'dead' && rk === 'light' && !elem;
  const pv = P.pivot,
    inn = P.inner;
  pv.position.set(0, 0, 0);
  pv.rotation.set(0, 0, 0);
  inn.position.set(0, 0, 0);
  if (e.flip) {
    pv.position.set(0, 24, 0);
    pv.rotation.z = Math.PI;
    inn.position.set(0, -24, 0);
  } else if (lying) {
    if (airOf(e) > 0) {
      pv.rotation.z =
        rk === 'spin'
          ? t * 0.42
          : rk === 'launch'
            ? Math.min(2.4, t * 0.09)
            : -(fwd ? 1 : -1) * Math.min(1.5, t * 0.12);
    } else if (fwd) {
      pv.position.set(6, 4, 0);
      pv.rotation.z = -Math.PI / 2;
    } else {
      pv.position.set(-6, 4, 0);
      pv.rotation.z = Math.PI / 2 - (elem === 'shock' && t % 14 < 2 ? 0.06 : 0);
    }
  } else if (st === 'roll') {
    pv.position.set(0, 12, 0);
    pv.rotation.z = -(t / 22) * Math.PI * 2;
    inn.position.set(0, -12, 0);
  } else if (st === 'grabbed') pv.rotation.z = -0.15;
  P.body.scale.set(sq ? sq[0] : 1, sq ? sq[1] : 1, 1);
}
/* ---------- cards for everything without a puppet ---------- */
function r3CardSize(e) {
  const d = e.d || {},
    sc = d.scale || e.scale || 1;
  if (d.dragon) return [300, 240];
  if (e.veh || e.air || e.kind === 'vtol') return [240, 170];
  if (d.mech) return [150 * sc, 150 * sc];
  if (d.quad) return [100 * sc, 80 * sc];
  return [110 * sc, 110 * sc];
}
function r3Card(e) {
  const T = THREE,
    [w, h] = r3CardSize(e),
    res = 2,
    cv = document.createElement('canvas');
  cv.width = Math.ceil(w * res);
  cv.height = Math.ceil(h * res);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.SpriteMaterial({ map: tex, toneMapped: false, transparent: true, fog: false });
  const sp = new T.Sprite(mat);
  sp.center.set(0.5, 0.18);
  sp.scale.set(w, h, 1);
  R3.figs.add(sp);
  return { card: sp, cv, g: cv.getContext('2d'), tex, w, h, res };
}
// draw the 2D figure into the card, its feet at the card's anchor
function r3DrawCard(C, e) {
  const g = C.g,
    keep = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, C.cv.width, C.cv.height);
  g.setTransform(C.res, 0, 0, C.res, C.res * (C.w / 2 - (e.x - G.camX)), C.res * (C.h * 0.82 - e.y));
  ctx = g;
  try {
    if (e.air || e.kind === 'vtol') drawAir(e);
    else if (e.drone) drawDroneP(e);
    else if (e.veh) drawVehicle(e);
    else {
      if (e.bk && e.ride) drawBike(e);
      drawFig(e);
    }
  } finally {
    ctx = keep;
  }
  C.tex.needsUpdate = true;
}
const r3Puppeted = e =>
  !(e.air || e.kind === 'vtol' || e.drone || e.veh || e.mist > 0) &&
  !(
    e.d &&
    (e.d.turret ||
      e.d.passive ||
      e.d.ice ||
      e.d.spirit ||
      e.d.fly ||
      e.d.quad ||
      e.d.mech ||
      e.d.dragon ||
      e.d.crane ||
      e.d.forklift)
  );
/* ---------- each frame ---------- */
function r3UpdateFigs() {
  const F = R3,
    seen = new Set();
  // the Den's shopkeepers stand outside the entity list; drawing them once keeps their figure current
  // (not in the campaign's ending, which brings its own cast)
  const keepers = G.den && !G.ending,
    cart = G.world && !G.dun && !G.den && G.wd ? traderOf(G.wd) : null, // Sable, by her cart on a Sprawl block
    sable = cart && Math.abs(cart.x - G.camX - W / 2) < W * 0.75;
  if (keepers || sable) {
    const keep = ctx;
    ctx = R3NULL;
    try {
      if (sable) drawSable(cart);
      else for (const n of NPCS) drawNPC(n);
    } finally {
      ctx = keep;
    }
  }
  const list = keepers
    ? G.ents.concat(NPCS.map(n => npcEnt[n.id]).filter(Boolean))
    : G.drive && GHOST.e
      ? G.ents.concat(GHOST.e) // a driving job's ghost rides beside the runners, see-through
      : sable
        ? G.ents.concat(sableEnt)
        : G.ents;
  for (const e of list) {
    seen.add(e);
    let o = F.pool.get(e);
    // a puppet for fighters, a model for creatures and machines, the 2D drawing on a card for the rest
    const beast = r3Puppeted(e) ? null : r3BeastKind(e),
      // the painted one takes over from the simple one the moment it arrives
      pup = r3Puppeted(e) ? 'pup' : beast ? (r3Thing(beast) ? beast + '+' : beast) : 'card';
    if (o && o.pup !== pup) {
      r3Drop(o);
      o = null;
    }
    if (!o) {
      o = pup === 'pup' ? r3Puppet() : beast ? r3Beast(beast, e) : r3Card(e);
      o.pup = pup;
      F.pool.set(e, o);
    }
    r3Place(o, e);
  }
  for (const [e, o] of F.pool)
    if (!seen.has(e)) {
      r3Drop(o);
      F.pool.delete(e);
    }
  r3UpdateProps();
  r3UpdateParts();
}
function r3Ride(o, e, X, Zw) {
  const bk = e.bk && e.ride && !e.bk.pass ? e.bk : null;
  if (!bk) {
    if (o.bike) o.bike.root.visible = false;
    return;
  }
  const kind = bk.car ? 'car' : 'bike';
  if (o.bike && !o.bike.mdl && r3Thing(kind)) r3RideDrop(o); // its model has just arrived
  if (!o.bike)
    o.bike = bk.car || r3Thing(kind) ? r3BeastOf(kind, e) : r3Bike((e.pal && e.pal.acc) || '#ff3d8b');
  const b = o.bike,
    down = e.state === 'dead' || e.state === 'down';
  b.root.visible = o.root.visible || down;
  b.root.position.set(X, down ? 0 : e.z, Zw);
  b.root.scale.set(e.face || 1, down ? 0.45 : 1, 1);
  if (b.beast === 'car') {
    b.root.scale.multiplyScalar(VEH_SCALE * (b.mdl ? 0.92 : 0.8));
    if (b.mdl) o.root.position.x -= 12 * (e.face || 1); // the runner stands up through the roof hatch
  }
  if (e.spectral && !b.faint) {
    b.faint = true;
    b.root.traverse(m => {
      for (const x of [].concat(m.material || [])) {
        x.transparent = true;
        x.opacity = 0.34;
        x.depthWrite = !!b.mdl; // a model is one skin: without depth its far side would show through
        x.needsUpdate = true;
      }
    });
  }
  if (b.mdl) R3_MOVE[kind](b, e);
  else for (const w of b.P.wheels) w.rotation.z = -(e.walk || 0) * 0.28;
}
// a vehicle model used as something to sit on, not an entity of its own
function r3BeastOf(kind, e) {
  const K = r3Kit(),
    o = { beast: kind, root: K.root, body: K.body, mats: K.mats, P: {} };
  const M = r3Thing(kind);
  if (M) {
    r3ThingBeast(K, o, M);
    if (kind === 'car') K.part(K.G3.box, K.glow('#0a0810', 1), 14, 0.8, 12, -6, 22.7, 0); // the hatch
  } else R3_BUILD[kind](K, o, e);
  R3.figs.add(K.root);
  return o;
}
function r3RideDrop(o) {
  r3ThingDrop(o.bike);
  R3.figs.remove(o.bike.root);
  r3Dispose(o.bike.root);
  o.bike = null;
}
function r3Drop(o) {
  if (o.bike) r3RideDrop(o);
  if (o.beast) {
    r3ThingDrop(o);
    R3.figs.remove(o.root, o.shadow, o.ring);
    r3Dispose(o.root);
    o.ring.material.dispose();
  } else if (o.root) {
    r3ModelDrop(o);
    r3ToolDrop(o);
    R3.figs.remove(o.root, o.shadow, o.ring);
    for (const k in o.mats) o.mats[k].dispose();
    if (o.ex) for (const m of o.ex.own) m.dispose();
    o.orb.material.dispose();
    o.shield.material.dispose();
    o.ring.material.dispose();
  } else {
    R3.figs.remove(o.card);
    o.tex.dispose();
    o.card.material.dispose();
  }
}
function r3Place(o, e) {
  const fa = fogAlpha(e),
    blinkInv = e.inv > 0 && e.state !== 'down' && e.state !== 'roll' && blinkOff(),
    dead = e.state === 'dead',
    blinkDead = dead && !e.elem && e.t > 40 && blinkOff(),
    cloak = e.cloaked && !dead,
    seen = cloak && PL.some(q => !q.out && q.cy && q.cy.eyes),
    sc = ((e.d && e.d.scale) || e.scale || 1) * (e.mini ? 0.7 : 1),
    X = e.x,
    Zw = zOf(e.y),
    vis = fa > 0 && !blinkInv && !blinkDead && !(cloak && !seen && (G.t >> 1) % 6);
  if (o.beast) {
    r3PlaceBeast(o, e);
    return;
  }
  if (!o.root) {
    o.card.visible = fa > 0;
    if (o.card.visible) {
      r3DrawCard(o, e);
      o.card.position.set(X, 0, Zw + 2);
    }
    return;
  }
  // the pose: run the 2D figure against a blank context so its pose eases on exactly as in 2D
  const keep = ctx;
  ctx = R3NULL;
  try {
    drawFig(e);
  } catch (err) {
    /* a figure that can't pose this frame keeps its last pose */
  } finally {
    ctx = keep;
  }
  r3TeamLight(o, e);
  const ok = r3Pose(o, e);
  o.root.visible = ok && vis;
  const big = (e.state === 'down' || dead) && airOf(e) === 0,
    floor = G.park ? parkFloor(e.x) : 0; // over a gap there's nothing for a shadow to fall on
  o.shadow.visible = fa > 0 && !e.flip && floor !== null;
  o.shadow.position.set(X, (floor || 0) + 0.4, Zw);
  const sw = (big ? 40 : 24) * sc * Math.max(0.45, 1 - airOf(e) / 140);
  o.shadow.scale.set(sw, 1, sw * 0.55);
  if (!o.root.visible) {
    o.ring.visible = false;
    return;
  }
  const rig = e._rig || {},
    b = e.build || [1, 1];
  o.root.position.set(X, e.z, Zw);
  o.root.scale.set(e.face * sc * b[0], sc * b[1], sc);
  // turned three-quarters toward the camera, so you see their chest and face, not a flat profile
  o.root.rotation.y = RM ? 0 : -e.face * (o.mdl ? 0.62 : 0.42);
  r3Body(o, e, e.state !== 'roll' && !big && rig.sq ? rig.sq : null);
  r3Follow(o, e, X);
  // elites keep a ground ring in their colour
  o.ring.visible = !!(e.elite && !dead && !cloak);
  if (o.ring.visible) {
    o.ring.position.set(X, 0.8, Zw);
    o.ring.scale.set(15 * sc, 1, 9 * sc);
    o.ring.material.color.set(ELITES[e.elite].col).multiplyScalar(1.6 + 0.6 * Math.sin(G.t * 0.2));
  }
  // the ghostly look of a cloak someone can see through
  const ghost = e.spectral ? 0.34 : cloak ? (seen ? 0.55 : 0.12) : 1;
  if (o.mdl && o.mdl.ghost !== ghost) {
    o.mdl.ghost = ghost;
    o.mdl.mt.transparent = ghost < 1;
    o.mdl.mt.opacity = ghost;
    o.mdl.mt.needsUpdate = true;
  }
  if (o.tool && o.tool.ghost !== ghost) {
    o.tool.ghost = ghost;
    o.tool.mt.transparent = ghost < 1;
    o.tool.mt.opacity = ghost;
    o.tool.mt.needsUpdate = true;
  }
  if (o.ghost !== ghost) {
    o.ghost = ghost;
    for (const k of R3ROLES) {
      o.mats[k].transparent = ghost < 1;
      o.mats[k].opacity = ghost;
      o.mats[k].needsUpdate = true;
    }
  }
  // a prop held overhead
  if (e.holding) r3HeldProp(e, X, Zw, sc);
  // a rider's bike (or the open-top car) under them
  r3Ride(o, e, X, Zw);
}
/* ---------- street props ---------- */
function r3PropMesh(kind) {
  const T = THREE,
    G3 = R3.geo,
    g = new T.Group();
  const add = (geo, col, sx, sy, sz, y, opt) => {
    const m = new T.Mesh(geo, opt || r3Mat(col, 0.55));
    m.scale.set(sx, sy, sz);
    m.position.y = y;
    g.add(m);
    return m;
  };
  if (kind === 'crate') {
    add(G3.box, '#7a5a34', 16, 14, 14, 7);
    add(G3.box, '#a07a4a', 17, 2, 15, 13);
    add(G3.box, '#a07a4a', 17, 2, 15, 1);
  } else if (kind === 'drum') {
    const c = new T.CylinderGeometry(6.5, 6.5, 16, 10);
    add(c, '#b8322e', 1, 1, 1, 8);
    const band = new T.MeshBasicMaterial({
      color: new T.Color('#ffc63d').multiplyScalar(1.4),
      toneMapped: false
    });
    add(new T.CylinderGeometry(6.7, 6.7, 2.4, 10), null, 1, 1, 1, 7, band);
  } else {
    add(new T.CylinderGeometry(6, 6, 14, 9), '#5d6680', 1, 1, 1, 7);
    add(new T.CylinderGeometry(6.2, 6.2, 1.2, 9), '#8a93a6', 1, 1, 1, 14);
  }
  const sh = new T.Mesh(G3.disc, R3.shadowMat);
  sh.scale.set(26, 1, 14);
  sh.position.y = 0.4;
  g.add(sh);
  R3.figs.add(g);
  return g;
}
// the painted model over the prop's shadow, or the simple shape until it's here
function r3PropDraw(m, kind, x, y, z, roll) {
  // the middle of a rolling thing stays where it was: turn it about its waist, not its foot
  const h = 8,
    on = r3Put(
      kind,
      x + h * Math.sin(roll),
      y + h - h * Math.cos(roll),
      z,
      (x * 0.7) % 0.5,
      1,
      null,
      null,
      roll
    );
  m.rotation.z = on ? 0 : roll;
  if (m.userData.on !== on) {
    m.userData.on = on;
    m.children.forEach((c, i) => (c.visible = !on || i === m.children.length - 1));
  }
}
function r3UpdateProps() {
  const F = R3,
    seen = new Set();
  for (const o of G.props) {
    if (!R3_PROPS[o.kind]) continue;
    seen.add(o);
    let m = F.propPool.get(o);
    if (!m) F.propPool.set(o, (m = r3PropMesh(o.kind)));
    m.position.set(o.x, o.z || 0, zOf(o.y));
    // a thrown or kicked prop tumbles
    const roll = o.vx ? -(o.x * 0.06) : 0;
    r3PropDraw(m, o.kind, o.x, o.z || 0, zOf(o.y), roll);
  }
  if (F.held) F.held.visible = false;
  for (const [o, m] of F.propPool)
    if (!seen.has(o)) {
      F.figs.remove(m);
      r3Dispose(m); // its own geometry (drums and cans) and materials; the shared box and shadow stay
      F.propPool.delete(o);
    }
}
function r3HeldProp(e, X, Zw, sc) {
  const kind = R3_PROPS[e.holding.kind] ? e.holding.kind : 'crate',
    F = R3;
  if (!F.heldBy) F.heldBy = {};
  const m = F.heldBy[kind] || (F.heldBy[kind] = r3PropMesh(kind));
  m.visible = true;
  const lift = e.state === 'lift' ? Math.max(0, 10 - e.t) * 3 : 0;
  m.position.set(X, e.z + 46 * sc - lift, Zw);
  r3PropDraw(m, kind, X, e.z + 46 * sc - lift, Zw, 0);
  m.children[m.children.length - 1].visible = false; // no shadow up there
  F.held = m;
}
/* ---------- particles: glowing points ---------- */
const R3COLS = new Map();
// parse a CSS colour once and remember it (particles reuse a handful of colours thousands of times)
function r3Col(css, out) {
  let v = R3COLS.get(css);
  if (v === undefined) {
    const s = String(css || '#ffffff'),
      m = s.match(/^rgba?\(([^)]+)\)/);
    const c = new THREE.Color();
    if (m) {
      const p = m[1].split(',').map(Number);
      c.setRGB(p[0] / 255, p[1] / 255, p[2] / 255, THREE.SRGBColorSpace);
    } else c.setStyle(s);
    v = c;
    if (R3COLS.size < 400) R3COLS.set(css, v);
  }
  return out.copy(v);
}
const R3_MAXP = 900;
function r3InitParts() {
  const T = THREE,
    geo = new T.BufferGeometry();
  R3.pPos = new Float32Array(R3_MAXP * 3);
  R3.pCol = new Float32Array(R3_MAXP * 3);
  R3.pSize = new Float32Array(R3_MAXP);
  geo.setAttribute('position', new T.BufferAttribute(R3.pPos, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color', new T.BufferAttribute(R3.pCol, 3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('size', new T.BufferAttribute(R3.pSize, 1).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
      uniform float uScale;
      void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC;
      void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard;
        gl_FragColor = vec4(vC * (1.4 - r), 1.0 - r * r); }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false
  });
  R3.parts = new T.Points(geo, mat);
  R3.parts.frustumCulled = false;
  R3.figs.add(R3.parts);
}
function r3UpdateParts() {
  const F = R3,
    n = Math.min(R3_MAXP, G.parts.length),
    P = F.pPos,
    C = F.pCol,
    S = F.pSize,
    c = F.col;
  for (let i = 0; i < n; i++) {
    const q = G.parts[i];
    P[i * 3] = q.x;
    P[i * 3 + 1] = q.z;
    P[i * 3 + 2] = zOf(q.y);
    r3Col(q.c, c);
    const a = Math.min(1, q.life / 10) * 1.6;
    C[i * 3] = c.r * a;
    C[i * 3 + 1] = c.g * a;
    C[i * 3 + 2] = c.b * a;
    S[i] = (q.sz || 2) * 1.6;
  }
  const geo = F.parts.geometry;
  geo.setDrawRange(0, n);
  for (const k of ['position', 'color', 'size']) geo.attributes[k].needsUpdate = true;
  // gl_PointSize is in pixels: a unit at distance d is (canvas height / view height) * d-scaled pixels
  F.parts.material.uniforms.uScale.value =
    ((R3.gh || R3.h) / VH) * (VH / (2 * Math.tan((R3_FOV * Math.PI) / 360)));
}
/* ---------- signature looks ---------- */
// Each boss (and anyone with horns) gets pieces no ordinary fighter has: the Gutter King's horns and scrap
// crown, Razor Mei's ponytail and scarf, the Hollow Saint's halo, the Avatar's gold horns and a ring of
// orbiting gems, Mother Vesper's high collar and cape, Director Voss's gold mantle and orbiting runes
const R3_EXTRAS = {
  horns(K) {
    const { add, gem, mat } = K,
      bone = mat('#ece4c6', 0.5);
    for (const z of [-3.2, 3.2]) {
      add('horn' + z, R3.geo.cyl, bone, 1.2, 7, 1.2, -1, 5.5, z, 0, 0, -0.5);
      add('tip' + z, gem, bone, 1, 2.6, 1, -4, 9.5, z);
    }
  },
  troll(K) {
    R3_EXTRAS.horns(K);
    const { add, gem, mat, glow } = K,
      scrap = mat('#8a6a3a', 0.35, 0.7);
    for (let i = 0; i < 5; i++) add('crown' + i, gem, scrap, 1.1, 3, 1.1, -2 + i * 1.6, 7, -2 + i);
    add('tusk1', gem, mat('#f2ead2', 0.4), 0.8, 2, 0.8, 4.5, -3, 2.2);
    add('tusk2', gem, mat('#f2ead2', 0.4), 0.8, 2, 0.8, 4.5, -3, -2.2);
    add('eyeg', gem, glow('#ff6a3d', 3), 1, 1, 1, 4.8, 1, 2.6);
  },
  blade(K) {
    const { add, mat, glow } = K;
    add('tail', R3.geo.cyl, mat('#f2f2f7', 0.5), 1.4, 12, 1.4, -6, -2, 0).userData.sway = 1;
    add('visor', R3.geo.box, glow('#ff3d8b', 3), 1.4, 1.4, 9, 4.8, 1.2, 0);
    add('scarf', R3.geo.box, mat('#ff3d8b', 0.6), 16, 2.4, 2.6, -8, -7.5, 0).userData.scarf = 1;
  },
  saint(K) {
    const { add, glow } = K;
    add('halo', R3.geo.ring, glow('#ff4a4a', 2.4), 7, 7, 7, -1, 10, 0).userData.halo = 1;
  },
  avatar(K) {
    R3_EXTRAS.horns(K);
    const { add, gem, glow } = K;
    for (let i = 0; i < 6; i++)
      add('orb' + i, gem, glow(i % 2 ? '#b98cff' : '#ffc63d', 2.6), 1.6, 1.6, 1.6, 0, 0, 0).userData.orb = i;
    add('eyeg', gem, glow('#b98cff', 3.4), 1.2, 1.2, 1.2, 4.8, 1, 2.6);
  },
  vesper(K) {
    const { add, mat, glow, gem } = K,
      crim = mat('#3a0f1e', 0.6);
    crim.side = THREE.DoubleSide;
    add('collar', R3.geo.box, crim, 2, 9, 12, -3, 4, 0, 0, 0, -0.2).userData.shoulder = 1;
    add('cape', R3.geo.box, crim, 2, 34, 16, -6, -22, 0).userData.cape = 1;
    add('eyeg', gem, glow('#ff3d4a', 3.2), 1, 1, 1, 4.8, 1, 2.6);
  },
  archmage(K) {
    const { add, mat, glow, gem } = K;
    add('mantle', R3.geo.box, mat('#ffc63d', 0.3, 0.7), 11, 2.4, 11, 0, 0, 0).userData.shoulder = 1;
    for (let i = 0; i < 3; i++)
      add('rune' + i, gem, glow('#ffc63d', 2.8), 1.4, 2.4, 0.6, 0, 0, 0).userData.rune = i;
  }
};
function r3Extras(P, e, hd, sh0, hip, fh) {
  const key = R3_EXTRAS[e.kind] ? e.kind : (e._rig && e._rig.style) === 'horns' ? 'horns' : null;
  if (P.exKey !== key) {
    if (P.ex) for (const m of P.ex.list) P.body.remove(m);
    P.ex = null;
    P.exKey = key;
    if (key) {
      const list = [],
        own = [];
      const K = {
        gem: R3.geo.gem,
        mat: (c, r, m) => {
          const x = r3Mat(c, r);
          if (m) x.metalness = m;
          own.push(x);
          return x;
        },
        glow: (c, k) => {
          const x = new THREE.MeshBasicMaterial({
            color: new THREE.Color(c).multiplyScalar(k || 2.2),
            toneMapped: false
          });
          own.push(x);
          return x;
        },
        add: (name, geo, mat, sx, sy, sz, x, y, z, rx, ry, rz) => {
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = !mat.isMeshBasicMaterial;
          m.scale.set(sx, sy, sz);
          m.userData.at = [x, y, z];
          m.rotation.set(rx || 0, ry || 0, rz || 0);
          P.body.add(m);
          list.push(m);
          return m;
        }
      };
      R3_EXTRAS[key](K);
      P.ex = { list, own };
    }
  }
  if (!P.ex) return;
  // pieces ride on the head unless they say otherwise; capes and tails hang from the shoulders and sway
  const t = G.t,
    st = e.state,
    sway =
      (st === 'walk' ? Math.sin((e.walk || 0) * 0.2) * 0.25 : Math.sin(t * 0.05) * 0.08) - (e.vx || 0) * 0.04;
  for (const m of P.ex.list) {
    const [x, y, z] = m.userData.at,
      u = m.userData;
    if (u.cape || u.scarf) {
      m.position.set(sh0[0] + x, sh0[1] + y, z);
      m.rotation.z = sway + (u.scarf ? 1.3 : 0.08);
    } else if (u.sway) {
      m.position.set(hd[0] + x, hd[1] + y, z);
      m.rotation.z = 0.5 + sway;
    } else if (u.halo) {
      m.position.set(hd[0] + x, hd[1] + y + Math.sin(t * 0.08) * 0.8, z);
      m.rotation.set(0.25, t * 0.02, 0);
    } else if (u.orb !== undefined) {
      const a = t * 0.04 + (u.orb * Math.PI) / 3;
      m.position.set(
        (hip[0] + sh0[0]) / 2 + Math.cos(a) * 16,
        (hip[1] + sh0[1]) / 2 + Math.sin(a * 2) * 4,
        Math.sin(a) * 16
      );
      m.rotation.y = a;
    } else if (u.rune !== undefined) {
      const a = t * 0.07 + (u.rune * Math.PI * 2) / 3;
      m.position.set(fh[0] + Math.cos(a) * 7, fh[1] + Math.sin(a) * 7, 6);
      m.rotation.z = a;
    } else if (u.shoulder) {
      m.position.set(sh0[0] + x, sh0[1] + y, z);
    } else m.position.set(hd[0] + x, hd[1] + y, z);
  }
}

// follow-through: coat tails and hair trail the motion, a hit knocks the body back a little and it recovers
function r3Follow(o, e, X) {
  const S = o.sec;
  if (!S) return;
  const vx = S.px === null ? 0 : (X - S.px) * (e.face || 1),
    vz = e.z - S.pz;
  S.px = X;
  S.pz = e.z;
  S.tail += (-vx * 1.4 - S.tail) * 0.18;
  S.hair += (-vz * 0.05 - vx * 0.03 - S.hair) * 0.2;
  const hit = e.flash > 0 && !S.fl && e.state !== 'dead';
  S.fl = e.flash > 0;
  if (hit) S.recoil = 1;
  S.recoil *= 0.8;
  if (!RM && e.state !== 'down' && e.state !== 'dead' && e.state !== 'roll')
    o.inner.rotation.z = S.recoil * 0.22 + o.inner.rotation.z * 0;
  else o.inner.rotation.z = 0;
}
