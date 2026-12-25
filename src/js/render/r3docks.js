/* Cyber City Tactics · src/js/render/r3docks.js
 * The Kagemori Docks in 3D: a wall of container stacks with the bay showing between them, gantry cranes with
 * loads swinging under them, the Kagemori Maru alongside, and her deck underfoot for the last fight. Then the
 * things that move: crane loads, forklifts, and Rook's hook with the cab it hangs from.
 * R3.dock holds what r3UpdateDocks() moves each frame. The rules are in game/docks.js.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/** Corrugated steel, in grey: each container's own colour multiplies it. */
function r3BoxTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, 128, 64);
  for (let x = 4; x < 124; x += 8) {
    const s = g.createLinearGradient(x, 0, x + 8, 0);
    s.addColorStop(0, '#6e6e6e');
    s.addColorStop(0.35, '#dedede');
    s.addColorStop(0.65, '#dedede');
    s.addColorStop(1, '#6e6e6e');
    g.fillStyle = s;
    g.fillRect(x, 4, 8, 56);
  }
  // the frame, and the rust and rain running down from it
  g.fillStyle = '#8a8a8a';
  for (const [x, y, w, h] of [
    [0, 0, 128, 4],
    [0, 60, 128, 4],
    [0, 0, 4, 64],
    [124, 0, 4, 64]
  ])
    g.fillRect(x, y, w, h);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(30,16,10,${0.05 + ((i * 7) % 5) * 0.03})`;
    g.fillRect((i * 37) % 126, 4, 1 + (i % 3), 10 + ((i * 13) % 44));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const r3BoxMat = () =>
  new THREE.MeshStandardMaterial({ map: r3BoxTex(), roughness: 0.55, metalness: 0.35, envMapIntensity: 0.6 });
function r3BuildDocks(W3, S, len, r) {
  const T = THREE,
    F = R3,
    rr = (a, b) => a + r() * (b - a),
    back = -14 * DZ,
    box = new T.BoxGeometry(1, 1, 1),
    boxM = r3BoxMat(),
    paint = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.45 }),
    lit = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    D = (F.dock = { t: 0, swing: [], load: null, crane: null }),
    boxes = [],
    steel = [],
    glows = [],
    cw = 74,
    ch = 31,
    cd = 34,
    sea = -26;
  const col = (k, a) => r3Tint(BOXCOL[Math.floor(r() * 6)], k * rr(0.8, 1.15) * (a || 1));
  // the stacks along the quay: up to five high, with gaps where the bay shows through
  const signAt = [];
  let x = -320,
    run = 0;
  while (x < DOCK_SHIP - 60) {
    if (run >= 2 && r() < 0.5) {
      x += rr(90, 170); // a lane down to the water
      run = 0;
      continue;
    }
    const n = r() < 0.2 ? 4 : 1 + Math.floor(rr(0, 2.6)); // low enough to see the ship over them
    for (let k = 0; k < n; k++)
      boxes.push([
        x + cw / 2 + (k ? rr(-2.5, 2.5) : 0),
        3 + ch / 2 + k * ch,
        back - cd / 2,
        cw,
        ch,
        cd,
        col(0.9)
      ]);
    // a second row behind, further from the light
    if (r() < 0.35)
      for (let k = 0, m = 1 + Math.floor(rr(0, 2.4)); k < m; k++)
        boxes.push([x + cw / 2 + rr(-6, 6), 3 + ch / 2 + k * ch, back - cd * 1.7, cw, ch, cd, col(1.3)]);
    if (n >= 2) signAt.push([x + cw / 2, 3 + ch * (n - 0.5), back]);
    x += cw + 3;
    run++;
  }
  // neon on some of the stacks
  let si = 0;
  for (const [sx, sy, sz] of signAt) {
    if (r() > 0.4) continue;
    const [t, c] = S.signs[si++ % S.signs.length],
      m = r3SignMesh(t, c, false);
    m.position.set(sx, Math.min(sy, 112), sz + 3);
    W3.add(m);
    F.signs.push({ m, x: sx, y: sy, col: c, ph: r() * 100 });
    F.lamps.push({
      x: sx,
      y: Math.min(sy, 112),
      z: sz + 12,
      col: c,
      k: 0.8,
      sign: F.signs[F.signs.length - 1]
    });
  }
  // the bay: black water that takes the light of everything over it
  const wc = document.createElement('canvas');
  wc.width = wc.height = 128;
  const wg = wc.getContext('2d');
  wg.fillStyle = '#06131f';
  wg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 150; i++) {
    // short crests, most of them faint, a few catching the light
    const w = 3 + r() * 9;
    wg.fillStyle = r() < 0.12 ? 'rgba(120,190,230,.55)' : 'rgba(40,96,140,.35)';
    wg.fillRect(r() * 128, r() * 128, w, 1);
  }
  const wt = new T.CanvasTexture(wc);
  wt.colorSpace = T.SRGBColorSpace;
  wt.wrapS = wt.wrapT = T.RepeatWrapping;
  wt.repeat.set((len + 2600) / 150, 18);
  wt.anisotropy = 8;
  const water = new T.Mesh(
    new T.PlaneGeometry(len + 2600, 2400).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: wt }) // its own colour: the quay's lamps don't reach it
  );
  water.position.set(len / 2 - 300, sea, back - 70 - 1200);
  W3.add(water);
  D.water = wt;
  // the far shore's lights laid down on it
  for (let i = 0; i < 90; i++) {
    const c = r() < 0.55 ? S.win : r() < 0.6 ? '#45d2ff' : '#ff3d8b';
    glows.push([
      rr(-900, len + 900),
      sea + 0.6,
      -rr(560, 900),
      rr(3, 9),
      0.4,
      rr(60, 190),
      r3Tint(c, rr(0.2, 0.55))
    ]);
  }
  // the Kagemori Maru: the hull, her red waterline, boxes on deck, and the bridge at her stern
  // (a group of her own, so the campaign's ending can sink her)
  const hull = [[], [], []],
    hx = 150,
    hl = DOCK_SHIP + 900,
    hz = -330;
  hull[1].push([hx + hl / 2, 14, hz, hl, 80, 130, r3Tint('#31405a', 1.7)]);
  hull[1].push([hx + hl / 2, -18, hz + 1, hl - 10, 18, 130, r3Tint('#a82a34', 1.6)]);
  hull[1].push([hx + hl / 2, 55, hz + 65, hl, 5, 2, r3Tint('#8c98ab', 0.8)]);
  for (let i = 0; i < 26; i++)
    for (let k = 0, m = 1 + Math.floor(rr(0, 3.6)); k < m; k++)
      hull[0].push([hx + 210 + i * (cw + 4), 54 + ch / 2 + k * ch, hz + 34, cw, ch, cd, col(1.5)]);
  hull[1].push([hx + 90, 130, hz, 150, 160, 100, r3Tint('#c3ccd9', 1.1)]);
  hull[1].push([hx + 90, 222, hz, 190, 26, 110, r3Tint('#c3ccd9', 1.2)]);
  hull[2].push([hx + 90, 223, hz + 55.6, 180, 11, 1, r3Tint('#ffe2a0', 1.5)]);
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 8; i++)
      if (r() < 0.75) hull[2].push([hx + 34 + i * 16, 78 + k * 32, hz + 50.6, 6, 7, 1, r3Tint(S.win, 1.5)]);
  for (let i = 0; i < 30; i++)
    hull[2].push([
      hx + 30 + i * 49,
      32,
      hz + 65.6,
      4,
      4,
      1,
      r3Tint(i % 4 ? S.win : '#45d2ff', r() < 0.7 ? 1.5 : 0.1)
    ]);
  // gantry cranes on the far side of the ship, tall against the sky, each with a load swinging under its boom
  const yel = r3Tint('#e0a01e', 1.5);
  for (const gx of [120, 620, 1130, 1700, 2250]) {
    const z0 = hz - 120,
      z1 = hz - 250;
    for (const sx of [-60, 60]) for (const z of [z0, z1]) steel.push([gx + sx, 170, z, 12, 390, 12, yel]);
    for (const z of [z0, z1]) steel.push([gx, 170, z, 130, 9, 9, yel], [gx, 362, z, 130, 11, 10, yel]);
    steel.push([gx, 376, hz + 10, 18, 15, 620, yel]);
    steel.push([gx, 400, z0, 14, 60, 14, yel]);
    for (let k = 0; k < 6; k++) glows.push([gx, 366, hz + 280 - k * 60, 7, 3, 7, r3Tint('#fff1cf', 2.4)]);
    glows.push(
      [gx, 434, z0, 7, 7, 7, r3Tint('#ff3d4a', 3)],
      [gx, 388, hz + 318, 6, 6, 6, r3Tint('#ff3d4a', 3)]
    );
    const g = new T.Group();
    g.position.set(gx, 370, hz + 40);
    const b = new T.Mesh(box, boxM.clone());
    b.material.color.set(r3Tint(BOXCOL[((gx / 10) % 6) | 0], 1.7));
    b.scale.set(cw, ch, cd);
    b.position.y = -170;
    const cable = new T.Mesh(box, paint);
    cable.scale.set(2, 154, 2);
    cable.position.y = -77;
    g.add(b, cable);
    W3.add(g);
    D.swing.push({ g, ph: gx });
  }
  // the quay's furniture: bollards, coils, a yellow line, and stacks of pallets by the kerb
  for (let bx = -200; bx < DOCK_SHIP - 80; bx += 170) {
    steel.push(
      [bx, 9, back + 12, 7, 12, 7, r3Tint('#e0a01e', 0.7)],
      [bx, 16, back + 12, 10, 3, 10, r3Tint('#e0a01e', 0.8)]
    );
    if (r() < 0.5)
      for (let k = 0; k < 3; k++)
        steel.push([bx + 62, 5 + k * 5, back + 14, 26, 3.4, 18, r3Tint('#7a5a34', rr(0.6, 0.9))]);
  }
  // her deck, for the last stretch: steel plate a step up from the quay, with the superstructure behind it
  const dc = document.createElement('canvas');
  dc.width = dc.height = 256;
  const dg = dc.getContext('2d');
  dg.fillStyle = '#8e99a8';
  dg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    dg.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)';
    dg.fillRect(r() * 256, r() * 256, 2 + r() * 14, 1 + r() * 3);
  }
  dg.fillStyle = 'rgba(0,0,0,.5)';
  for (const k of [0, 128]) {
    dg.fillRect(k, 0, 3, 256);
    dg.fillRect(0, k, 256, 3);
  }
  dg.fillStyle = 'rgba(0,0,0,.35)';
  for (let a = 12; a < 256; a += 16)
    for (const k of [7, 121, 135, 249]) {
      dg.fillRect(k, a, 2, 2);
      dg.fillRect(a, k, 2, 2);
    }
  const dt = new T.CanvasTexture(dc);
  dt.colorSpace = T.SRGBColorSpace;
  dt.wrapS = dt.wrapT = T.RepeatWrapping;
  const dl = len - DOCK_SHIP,
    dd = (FY1 - FY0) * DZ + 256;
  dt.repeat.set(dl / 130, dd / 130);
  dt.anisotropy = 8;
  const deck = new T.Mesh(
    new T.PlaneGeometry(dl, dd).rotateX(-Math.PI / 2),
    r3WetRoad(
      new T.MeshStandardMaterial({
        map: dt,
        color: '#46566c',
        roughness: 0.34,
        metalness: 0.5,
        envMapIntensity: 0.9
      })
    )
  );
  deck.position.set(DOCK_SHIP + dl / 2, 0.35, dd / 2 - 4);
  deck.receiveShadow = true;
  W3.add(deck);
  D.deck = deck;
  for (let i = 0; i < 26; i++)
    steel.push([DOCK_SHIP + 4, 0.6, 6 + i * 16, 9, 0.5, 8, r3Tint(i % 2 ? '#e0a01e' : '#14181f', 0.9)]);
  const top = back - 6;
  steel.push([DOCK_SHIP + 40 + dl / 2, 75, top - 40, dl, 150, 80, r3Tint('#c3ccd9', 0.5)]);
  steel.push([DOCK_SHIP + 60 + dl / 2, 158, top - 26, dl, 5, 100, r3Tint('#c3ccd9', 0.62)]);
  for (let i = 0; i * 46 < dl; i++) {
    const px = DOCK_SHIP + 76 + i * 46;
    for (const y of [62, 118])
      glows.push([
        px,
        y,
        top + 0.8,
        11,
        11,
        1,
        r3Tint(r() < 0.68 ? S.win : '#1c2838', r() < 0.9 ? 1.4 : 0.6)
      ]);
    steel.push([px + 23, 28, back + 16, 2.4, 26, 2.4, r3Tint('#dfe6f0', 0.7)]);
  }
  for (const y of [24, 40])
    steel.push([DOCK_SHIP + 60 + dl / 2, y, back + 16, dl, 2, 2, r3Tint('#dfe6f0', 0.7)]);
  const name = r3SignMesh('KAGEMORI MARU', '#ff3d4a', false);
  name.position.set(DOCK_SHIP + 330, 92, top + 3);
  W3.add(name);
  F.signs.push({ m: name, x: DOCK_SHIP + 330, y: 92, col: '#ff3d4a', ph: 3 });
  F.lamps.push({
    x: DOCK_SHIP + 330,
    y: 92,
    z: top + 14,
    col: '#ff3d4a',
    k: 0.8,
    sign: F.signs[F.signs.length - 1]
  });
  D.ship = new T.Group();
  [boxM, paint, lit].forEach((m, i) => r3Many(D.ship, box, m, hull[i], false));
  W3.add(D.ship);
  r3Many(W3, box, boxM, boxes, false);
  r3Many(W3, box, paint, steel, false);
  r3Many(W3, box, lit, glows, false);
  // the load that comes down on the street
  const L = (D.load = new T.Group()),
    lb = new T.Mesh(box, boxM.clone());
  lb.scale.set(76, 32, 34);
  lb.position.y = 16;
  lb.castShadow = true;
  L.add(lb);
  for (const [sx, rz] of [
    [-16, -0.62],
    [16, 0.62]
  ]) {
    const c = new T.Mesh(box, paint);
    c.scale.set(1.4, 40, 1.4);
    c.position.set(sx, 48, 0);
    c.rotation.z = rz;
    L.add(c);
  }
  const lc = new T.Mesh(box, paint);
  lc.scale.set(1.6, 400, 1.6);
  lc.position.y = 264;
  L.add(lc);
  L.visible = false;
  D.loadBox = lb;
  D.shade = new T.Mesh(
    R3.geo.disc,
    new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.5, depthWrite: false })
  );
  D.ring = new T.Mesh(R3.geo.ring, new T.MeshBasicMaterial({ color: '#ffc63d', toneMapped: false }));
  D.shade.visible = D.ring.visible = false;
  W3.add(L, D.shade, D.ring);
  // Rook's own crane: a beam over the deck, and the cab that runs along it
  const C = (D.crane = new T.Group()),
    beam = new T.Mesh(box, paint.clone());
  beam.material.color.set('#a87410');
  beam.scale.set(1400, 12, 14);
  beam.position.set(0, 158, -4);
  D.cab = new T.Group();
  const cabM = paint.clone();
  cabM.color.set('#e0a01e');
  for (const [m, sx, sy, sz, y, z] of [
    [cabM, 58, 34, 40, 132, -4],
    [new T.MeshBasicMaterial({ color: r3Tint('#ffd98a', 1.25), toneMapped: false }), 48, 15, 1, 135, 16.6],
    [new T.MeshStandardMaterial({ color: '#1a120c', roughness: 0.8 }), 11, 12, 1.4, 132, 17.4],
    [cabM, 66, 4, 48, 151, -4]
  ]) {
    const p = new T.Mesh(box, m);
    p.scale.set(sx, sy, sz);
    p.position.set(0, y, z);
    D.cab.add(p);
  }
  const face = new T.Mesh(R3.geo.head, new T.MeshStandardMaterial({ color: '#1a120c', roughness: 0.8 }));
  face.scale.set(5, 5, 1.5);
  face.position.set(0, 141, 17.4);
  D.cab.add(face);
  D.beam = beam;
  C.add(beam, D.cab);
  C.visible = false;
  W3.add(C);
}
/** Each frame: the water, the swinging loads, the one coming down, and Rook's cab (or its wreck). */
function r3UpdateDocks() {
  const D = R3.dock;
  if (!D || !(curS() || {}).docks) return;
  D.water.offset.set(G.t * 0.00025, G.t * 0.0004);
  const sk = Math.min(1, (G.sink || 0) / 330);
  D.ship.position.y = -185 * sk ** 1.7;
  D.ship.rotation.z = -0.075 * sk;
  for (const s of D.swing) s.g.rotation.z = RM ? 0 : Math.sin(G.t * 0.017 + s.ph) * 0.09;
  const L = G.load;
  D.load.visible = !!L;
  D.shade.visible = D.ring.visible = !!L && L.t < LOAD.warn;
  if (L) {
    const k = Math.min(1, L.t / LOAD.warn),
      up = L.t > LOAD.sit ? (L.t - LOAD.sit) / (LOAD.up - LOAD.sit) : 0,
      z = L.t < LOAD.warn ? (1 - k ** 5) * 260 : up * up * 300;
    D.load.position.set(L.x, z, zOf(L.y));
    D.loadBox.material.color.set(BOXCOL[L.c]).multiplyScalar(1.9);
    const s = 0.35 + 0.65 * k;
    D.shade.position.set(L.x, 0.9, zOf(L.y));
    D.shade.scale.set(LOAD.rx * s, 1, LOAD.ry * DZ * s);
    D.shade.material.opacity = 0.2 + k * 0.45;
    D.ring.position.set(L.x, 1.1, zOf(L.y));
    D.ring.scale.set(LOAD.rx, 1, LOAD.ry * DZ);
    D.ring.material.color.set((G.t >> 3) % 2 ? '#ffc63d' : '#ff5a34').multiplyScalar(2);
  }
  const e = G.ents.find(q => q.d && q.d.crane && q.state !== 'dead'),
    w = G.wreck;
  D.crane.visible = !!(e || w);
  // where the hook is coming down, or the lane it is about to sweep
  if (!L && e && (e.cs === 'aim' || e.cs === 'fall' || e.cs === 'wind')) {
    const lane = e.cs === 'wind';
    D.shade.visible = D.ring.visible = true;
    D.shade.position.set(lane ? G.camX + W / 2 : e.x, 0.9, zOf(e.y));
    D.shade.scale.set(lane ? W * 0.62 : 38, 1, (lane ? 12 : 15) * DZ);
    D.shade.material.opacity = lane ? 0.3 : 0.5;
    D.ring.position.copy(D.shade.position);
    D.ring.scale.copy(D.shade.scale);
    D.ring.material.color.set((G.t >> 2) % 2 ? '#ffc63d' : '#ff3d4a').multiplyScalar(2);
  }
  if (e) {
    D.crane.position.set(0, 0, 0);
    D.beam.position.x = G.camX + W / 2;
    D.beam.visible = true;
    D.cab.position.set(e.cabX === undefined ? e.x : e.cabX, 0, 0);
    D.cab.rotation.set(0, 0, 0);
  } else if (w) {
    // the cab on its side against the superstructure, where it came down
    const a = Math.min(1, (G.t - w.t) / 26);
    D.beam.visible = false;
    D.cab.rotation.set(0, 0, -1.1 * a);
    D.cab.position.set(w.x - 130 * a, -62 * a * a, -12 * a);
  }
}
/* ---------- the machines ---------- */
R3_BUILD.forklift = (K, o) => {
  const { G3, part, mat, glow, group } = K,
    body = mat('#e0a01e', 0.35, 0.4),
    dark = mat('#161a22', 0.6, 0.4),
    steel = mat('#7d8696', 0.35, 0.7);
  part(G3.box, body, 38, 15, 24, -4, 15, 0);
  part(G3.box, body, 14, 9, 24, -17, 25, 0);
  part(G3.box, dark, 40, 4, 25, -4, 9, 0);
  // the cage over the driver, and the driver
  for (const x of [-15, 9]) for (const z of [-10, 10]) part(G3.box, dark, 2, 32, 2, x, 38, z);
  part(G3.box, dark, 28, 2, 24, -3, 54, 0);
  o.P.man = group(-4, 23, 0);
  part(G3.box, mat('#d2571f', 0.8), 10, 15, 12, 0, 8, 0, o.P.man);
  part(G3.head, mat('#b97a5c', 0.6), 4.6, 5, 4.6, 1, 20, 0, o.P.man);
  part(G3.head, mat('#ffc63d', 0.4), 5.4, 3, 5.4, 1, 23.5, 0, o.P.man);
  // the mast, and the forks that lift while it backs up
  for (const z of [-7, 7]) part(G3.box, steel, 2.6, 52, 2.6, 18, 27, z);
  part(G3.box, steel, 2, 3, 16, 18, 52, 0);
  o.P.forks = group(20, 5, 0);
  for (const z of [-6, 6]) part(G3.box, steel, 24, 1.8, 3.6, 11, 0, z, o.P.forks);
  part(G3.box, steel, 2, 12, 17, 0, 5, 0, o.P.forks);
  o.P.wheels = [];
  for (const [x, z, s] of [
    [10, 12, 8],
    [10, -12, 8],
    [-16, 12, 6.5],
    [-16, -12, 6.5]
  ]) {
    const w = group(x, s, z);
    part(G3.cyl, dark, s, 5, s, 0, 0, 0, w).rotation.x = Math.PI / 2;
    part(G3.box, steel, s * 1.1, 1.8, 5.4, 0, 0, 0, w);
    o.P.wheels.push(w);
  }
  o.P.eyes = [-8, 8].map(z => part(G3.box, glow('#ffe28a', 2.6), 2, 4, 4, 15.6, 24, z));
  o.P.lamp = part(G3.gem, glow('#ff6a3d', 3), 3.4, 3.4, 3.4, -3, 58, 0);
};
/** The hook: a yellow block, a steel J under it, and the cable up to the cab. */
R3_BUILD.hook = (K, o) => {
  const { G3, part, mat, glow, group, T } = K,
    yel = mat('#e0a01e', 0.35, 0.45),
    dark = mat('#161a22', 0.5, 0.5),
    steel = mat('#c9d2e6', 0.25, 0.8);
  o.P.block = group(0, 30, 0);
  part(G3.box, yel, 30, 22, 16, 0, 6, 0, o.P.block);
  part(G3.box, dark, 31, 5, 16.6, 0, 6, 0, o.P.block);
  part(G3.cyl, steel, 3.4, 18, 3.4, 0, -11, 0, o.P.block);
  // a J: down from the shank, round the bottom, and up to an open tip
  const j = part(new T.TorusGeometry(9, 3.4, 7, 16, 3.9), steel, 1, 1, 1, -5, -25, 0, o.P.block);
  j.rotation.z = 3.58;
  o.P.glow = part(G3.gem, glow('#7dffb0', 3), 4, 4, 4, 0, 6, 9, o.P.block);
  o.P.cable = part(G3.box, steel, 2, 1, 2, 0, 90, 0);
};
Object.assign(R3_ANIM, {
  forklift(o, e) {
    const P = o.P,
      dead = e.state === 'dead',
      hot = e.fs === 'horn' || e.fs === 'ram';
    for (const w of P.wheels) w.rotation.z = -(e.walk || 0) * 0.13;
    P.forks.position.y += ((e.fs === 'line' ? 16 : 5) - P.forks.position.y) * 0.15;
    P.man.visible = !dead;
    P.lamp.visible = !dead && (G.t >> 3) % 2 === 0;
    for (const m of P.eyes) m.scale.set(2, hot ? 6 : 4, hot ? 6 : 4);
    o.body.position.x = e.fs === 'horn' && !RM ? Math.sin(G.t * 1.6) * 1.2 : 0;
    o.body.rotation.z = dead ? 0.3 : e.fs === 'ram' ? 0.05 : 0;
  },
  hook(o, e) {
    const P = o.P,
      cab = e.cabX === undefined ? e.x : e.cabX,
      dx = cab - e.x,
      top = 116 - e.z; // the cab's floor, from the hook
    P.block.rotation.z = e.cs === 'stuck' ? 0.22 : clamp(-dx * 0.006, -0.5, 0.5);
    P.glow.visible = e.cs === 'stuck' ? (G.t >> 2) % 2 === 0 : e.cs === 'aim';
    P.glow.material.color.set(e.cs === 'stuck' ? '#7dffb0' : '#ff3d4a').multiplyScalar(3);
    const x0 = 0,
      y0 = 46,
      h = Math.max(4, top - y0),
      f = e.face || 1;
    P.cable.position.set(x0 + (dx * f) / 2, y0 + h / 2, 0);
    P.cable.scale.set(2.6, Math.hypot(h, dx), 2.6);
    P.cable.rotation.z = -Math.atan2(dx * f, h);
  }
});
