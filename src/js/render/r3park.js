/* Cyber City Tactics · src/js/render/r3park.js
 * The rooftop chase (modes/parkour.js) in both views: roofs with the city a long way down between them, what's in
 * the way, the wires, the courier's ride, and the HUD that says how far off they are.
 * R3.park holds what r3UpdatePark() moves each frame.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/** How far off the ground something is: over a roof in the chase, over the street everywhere else. */
const airOf = e => {
  if (!G.park) return e.z;
  const f = parkFloor(e.x);
  return f === null ? 60 : Math.max(0, e.z - f);
};
const PARK_NEON = ['#ff3d8b', '#45d2ff', '#ffc63d', '#b98cff'];

/* ---------- 2D ---------- */
function drawPark() {
  const K = G.park,
    S = curS(),
    cx = G.camX,
    top = z => PK.y - z;
  // the street is a long way down
  const g = ctx.createLinearGradient(0, FY0 - 60, 0, H);
  g.addColorStop(0, 'rgba(5,4,12,0)');
  g.addColorStop(0.45, 'rgba(5,4,12,.86)');
  g.addColorStop(1, '#05040c');
  ctx.fillStyle = g;
  ctx.fillRect(0, FY0 - 60, W, H - FY0 + 60);
  for (const R of K.roofs) {
    const x = R.x - cx,
      y = top(R.h);
    if (x > W + 20 || x + R.w < -20) continue;
    // the face of the building, its windows, then the roof itself
    ctx.fillStyle = R.v < 0.5 ? '#1a1628' : '#171a2a';
    ctx.fillRect(x, y + 12, R.w, H - y);
    ctx.fillStyle = S.win || '#ffb36b';
    for (let wx = 10; wx < R.w - 10; wx += 16)
      for (let wy = 26; y + wy < H; wy += 14)
        if (hash01(R.x + wx * 3 + wy * 7) > 0.66) {
          ctx.globalAlpha = 0.3;
          ctx.fillRect(x + wx, y + wy, 7, 6);
        }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2c2a3e';
    ctx.fillRect(x, y - 16, R.w, 28);
    ctx.fillStyle = '#3b3852';
    ctx.fillRect(x, y - 16, R.w, 2);
    ctx.fillStyle = '#4a4664';
    ctx.fillRect(x, y + 10, R.w, 3);
    // tanks and stacks at the back
    for (let k = 90 + R.v * 60; k < R.w - 60; k += 190) {
      ctx.fillStyle = '#211f31';
      ctx.fillRect(x + k, y - 46, 34, 32);
      ctx.fillStyle = '#2f2c45';
      ctx.fillRect(x + k - 2, y - 48, 38, 4);
    }
    // the last step: lit, so a gap can be read at a run
    glow(x + R.w - 2, y - 2, 12, 16, '#45d2ff', 0.55);
    ctx.fillStyle = '#9fe9ff';
    ctx.fillRect(x + R.w - 3, y - 16, 3, 28);
    ctx.fillStyle = 'rgba(159,233,255,.5)';
    ctx.fillRect(x, y - 16, 2, 28);
  }
  for (const z of K.zips) {
    if (z.x1 < cx - 20 || z.x0 > cx + W + 20) continue;
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(z.x0 - cx, top(z.z0));
    ctx.quadraticCurveTo((z.x0 + z.x1) / 2 - cx, top((z.z0 + z.z1) / 2 - 18), z.x1 - cx, top(z.z1));
    ctx.stroke();
    ctx.fillStyle = '#5a5474';
    ctx.fillRect(z.x0 - cx - 2, top(z.z0), 4, 46);
    ctx.fillRect(z.x1 - cx - 2, top(z.z1), 4, 36);
  }
  for (const o of K.things) {
    const R = parkRoof(o.x);
    if (!R || o.x < cx - 40 || o.x > cx + W + 40) continue;
    const x = o.x - cx,
      y = top(R.h);
    if (o.k === 'box') {
      ctx.fillStyle = o.drop ? '#8a6a3a' : '#3d4763';
      ctx.fillRect(x - BOX.w / 2, y - BOX.h, BOX.w, BOX.h + 4);
      ctx.fillStyle = '#ffc63d';
      ctx.fillRect(x - BOX.w / 2, y - BOX.h, BOX.w, 3);
    } else {
      const c = PARK_NEON[o.x % 4];
      ctx.fillStyle = '#5a5474';
      ctx.fillRect(x - 1.5, y - SIGN.z - 34, 3, 12);
      glow(x, y - SIGN.z - 12, 26, 20, c, 0.5);
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(x - SIGN.w / 2, y - SIGN.z - 24, SIGN.w, 24);
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - SIGN.w / 2, y - SIGN.z - 24, SIGN.w, 24);
      txt('▼', x, y - SIGN.z - 7, 13, c, 'center');
    }
  }
}
/** Marks over the roofs in either view: where a drone is about to hit, and how close the tackle is. */
function drawParkMarks() {
  const K = G.park,
    z = K.zap;
  if (z && z.t > 0) {
    const x = z.x - G.camX,
      y = PK.y - z.h,
      k = 1 - z.t / 62;
    ctx.strokeStyle = '#ff3d4a';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 + 0.5 * k;
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 9, 0, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 30 * (1 - k), 9 * (1 - k), 0, 0, 7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,61,74,.25)';
    ctx.fillRect(x - 1 - k * 2, y - 220, 2 + k * 4, 220);
    ctx.globalAlpha = 1;
  }
}
function drawParkHud() {
  const K = G.park,
    c = courierOf(),
    // one runner on a wide screen: between their panel and the place name; else the middle, under the panels
    solo = !G.coop && BAND < 46,
    bw = solo ? clamp(W - 48 - 112 - 206, 96, 170) : Math.min(170, W * 0.36),
    bx = solo ? 206 : (W - bw) / 2,
    by = BAND + (G.coop ? 50 : 8),
    up = PL.filter(p => !p.out),
    lead = up.length ? up.reduce((a, b) => (b.x > a.x ? b : a)) : null;
  ctx.fillStyle = 'rgba(11,8,18,.75)';
  ctx.fillRect(bx - 6, by - 4, bw + 12, 39);
  ctx.fillStyle = '#2a2436';
  ctx.fillRect(bx, by + 2, bw, 3);
  ctx.fillStyle = '#ff3d4a';
  ctx.fillRect(bx + bw - 2, by - 1, 2, 9); // their ride
  const mark = (x, col, r) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx + bw * clamp(x / K.goal, 0, 1), by + 3.5, r, 0, 7);
    ctx.fill();
  };
  for (const p of up) mark(p.x, PALS[p.idx].acc, 3);
  if (c) mark(c.x, '#ffc63d', 4);
  if (c)
    for (let i = 0; i < PK.tags; i++) {
      ctx.fillStyle = i < PK.tags - Math.max(0, c.hp) ? '#ffc63d' : '#3a3150';
      ctx.fillRect(bx + i * 13, by + 12, 10, 5);
    }
  if (c && lead && !K.done) {
    const m = Math.max(0, Math.round((c.x - lead.x) / 24));
    txt(
      m <= 2 ? 'TACKLE' : m + ' m',
      bx + bw,
      by + 18,
      12,
      m <= 2 && (G.t >> 2) % 2 ? '#ffffff' : '#ffc63d',
      'right'
    );
  }
  // flow: how fast you're going, and why
  const me = PL[netGuest() ? NET.me : 0];
  if (me && me.pk) {
    const fy = by + 25,
      pw = (bw - 34 - 4 * (PK.max - 1)) / PK.max;
    for (let i = 0; i < PK.max; i++) {
      const f = clamp(me.pk.flow - i, 0, 1),
        x = bx + 34 + i * (pw + 4);
      ctx.fillStyle = '#2a2436';
      ctx.fillRect(x, fy, pw, 5);
      ctx.fillStyle = me.pk.flow >= PK.max ? '#ffffff' : '#7dffb0';
      ctx.fillRect(x, fy, pw * f, 5);
    }
    txt('FLOW', bx, fy + 6, 11, '#7dffb0', 'left');
  }
  // off the front of the screen: which way they went
  if (c && !K.done && c.x > G.camX + W - 10 && (G.t >> 3) % 2)
    txt('▶', W - 12, BAND + 150, 22, '#ffc63d', 'right');
}

/* ---------- 3D ---------- */
function r3BuildPark(S, W3, len, r, rr) {
  const T = THREE,
    F = R3,
    K = G.park,
    V = (F.park = {}),
    M = new T.Matrix4(),
    below = -520,
    zp = zOf(PK.y),
    front = zp + 46,
    deep = 170,
    mat = (c, rough, metal) =>
      new T.MeshStandardMaterial({
        color: c,
        roughness: rough,
        metalness: metal || 0.1,
        envMapIntensity: 0.8
      }),
    glowM = (c, k) => new T.MeshBasicMaterial({ color: r3Hex(c, k), toneMapped: false }),
    box = new T.BoxGeometry(1, 1, 1),
    // many of one thing: [x, y, z, width, height, depth, colour]
    many = (list, m) => {
      if (!list.length) return null;
      const im = new T.InstancedMesh(box, m, list.length),
        c = new T.Color();
      list.forEach(([x, y, z, w, h, d, col, k], i) => {
        M.makeScale(w, h, d);
        M.setPosition(x, y, z);
        im.setMatrixAt(i, M);
        im.setColorAt(i, col ? c.set(col).multiplyScalar(k || 1) : c.setRGB(1, 1, 1));
      });
      im.computeBoundingSphere();
      W3.add(im);
      return im;
    };
  F.scene.fog.near = 620;
  F.scene.fog.far = 2300;
  F.fogNear = 620;
  // the city behind and below
  const mid = [],
    far = [];
  for (let x = -600; x < len + 600;) {
    const w = rr(90, 220);
    mid.push({ x, w, h: rr(300, 640), z: -190 - rr(0, 200), d: 120, col: r3Hex(S.near, rr(0.6, 0.9)) });
    x += w + rr(20, 90);
  }
  for (let x = -1400; x < len + 1400;) {
    const w = rr(140, 340);
    far.push({ x, w, h: rr(560, 1240), z: -1000 - rr(0, 500), d: 220, col: r3Hex(S.far, rr(0.8, 1.2)) });
    x += w + rr(20, 120);
  }
  const alt = S.signs && S.signs.length ? S.signs[0][1] : S.moon,
    midMat = r3Facade({ alt, cw: 12, ch: 14, win: S.win, glow: 0.8, density: 0.16, yoff: below }),
    farMat = r3Facade({ alt, cw: 14, ch: 16, win: S.win, glow: 1.1, density: 0.14, yoff: below }),
    ownMat = r3Facade({ alt, cw: 11, ch: 13, win: S.win, glow: 1, density: 0.34, yoff: below });
  const low = new T.Group();
  low.position.y = below;
  low.add(
    r3Row(mid, midMat, 120),
    r3Row(far, farMat, 220),
    r3Row(
      K.roofs.map(R => ({
        x: R.x,
        w: R.w,
        h: R.h - below - 3,
        z: front,
        d: deep,
        col: r3Hex(R.v < 0.5 ? '#2a2540' : '#232a42', 1.2)
      })),
      ownMat,
      deep
    )
  );
  W3.add(low);
  F.facades = [midMat, farMat, ownMat];
  // decks, kerbs, and the lit edge you jump from
  const decks = [],
    steel = [],
    lit = [],
    back = front - deep;
  for (const R of K.roofs) {
    const cx = R.x + R.w / 2;
    decks.push([cx, R.h - 1.5, front - deep / 2, R.w, 3, deep, R.v < 0.5 ? '#3a3752' : '#343c56']);
    steel.push([cx, R.h + 4, back + 3, R.w, 11, 6, '#4a4666']);
    for (let x = 48; x < R.w - 20; x += 64)
      steel.push([R.x + x, R.h + 0.15, front - deep / 2 + 6, 1.2, 0.3, deep - 14, '#26243a']);
    steel.push([cx, R.h + 0.15, zp + 4, R.w - 8, 0.3, 1.2, '#26243a']);
    lit.push([R.x + R.w - 1.5, R.h + 0.8, front - deep / 2, 3, 1.6, deep, '#45d2ff', 2]);
    lit.push([R.x + 1, R.h + 0.6, front - deep / 2, 1.6, 1.2, deep, '#45d2ff', 0.7]);
    // along the back: tanks, vents, masts, and a neon sign here and there
    for (let k = 70 + R.v * 70, i = 0; k < R.w - 60; k += 120 + ((R.x + k) % 60), i++) {
      const x = R.x + k,
        kind = Math.abs(Math.floor(R.x / 7) + i) % 4;
      if (kind === 0) {
        steel.push(
          [x, R.h + 26, back + 30, 34, 34, 30, '#5a4c44'],
          [x, R.h + 44, back + 30, 38, 3, 34, '#6d5d52']
        );
        for (const s of [-13, 13]) steel.push([x + s, R.h + 5, back + 30, 3, 12, 24, '#3a3548']);
      } else if (kind === 1) {
        steel.push(
          [x, R.h + 11, back + 26, 46, 22, 30, '#4d5670'],
          [x - 12, R.h + 23, back + 26, 16, 3, 20, '#2b2f42']
        );
        steel.push([x + 12, R.h + 23, back + 26, 16, 3, 20, '#2b2f42']);
      } else if (kind === 2) {
        steel.push([x, R.h + 40, back + 20, 2.4, 80, 2.4, '#4a4666']);
        lit.push([x, R.h + 81, back + 20, 4, 4, 4, '#ff3d4a', 3]);
      } else if (S.signs && S.signs.length) {
        const [t, col] = S.signs[Math.abs(Math.floor(R.x + k)) % S.signs.length],
          sg = r3SignMesh(t, col);
        sg.position.set(x, R.h + 42, back + 14);
        W3.add(sg);
        steel.push(
          [x - 14, R.h + 14, back + 12, 2.4, 28, 2.4, '#4a4666'],
          [x + 14, R.h + 14, back + 12, 2.4, 28, 2.4, '#4a4666']
        );
        F.lamps.push({ x, y: R.h + 46, z: back + 30, col, k: 0.9 });
      }
    }
    F.lamps.push({ x: R.x + R.w - 10, y: R.h + 16, z: zp + 6, col: '#45d2ff', k: 0.45 });
  }
  // what's in the way: units to hop, neon to go under
  for (const o of K.things) {
    const R = parkRoof(o.x);
    if (!R || o.drop) continue;
    if (o.k === 'box') {
      steel.push([o.x, R.h + BOX.h / 2, zp, BOX.w, BOX.h, 74, '#6b7aa0']);
      for (const y of [4, 8, 12]) steel.push([o.x, R.h + y, zp + 37.3, BOX.w - 6, 1.6, 0.6, '#2b3147']);
      // lit along its top edges only
      lit.push([o.x, R.h + BOX.h, zp + 37, BOX.w + 1, 1.5, 1.5, '#ffc63d', 1.5]);
      for (const dx of [-1, 1])
        lit.push([o.x + (dx * BOX.w) / 2, R.h + BOX.h, zp, 1.2, 1.2, 74, '#ffc63d', 0.9]);
    } else {
      // over the lane from behind, so whoever slides under it stays in view
      const c = PARK_NEON[o.x % 4],
        y = R.h + SIGN.z + 13;
      steel.push([o.x, y, zp - 18, SIGN.w - 2, 24, 44, '#14121f']);
      steel.push([o.x, R.h + (SIGN.z + 26) / 2, zp - 42, 4, SIGN.z + 26, 4, '#6d6888']);
      for (const dy of [-12, 12]) lit.push([o.x, y + dy, zp + 4, SIGN.w, 1.6, 1.6, c, 1.6]);
      for (const dx of [-1, 1]) lit.push([o.x + (dx * SIGN.w) / 2, y, zp + 4, 1.6, 25, 1.6, c, 1.6]);
      lit.push([o.x, y - 12, zp - 18, SIGN.w - 4, 0.8, 42, c, 0.8]);
      // and an arrow on its face: down
      for (const dy of [5, -3])
        for (const [dx, w] of [
          [0, 3],
          [-3, 3],
          [3, 3],
          [-6, 3],
          [6, 3]
        ])
          lit.push([o.x + dx, y + dy + Math.abs(dx) * 0.7 - 2, zp + 4.4, w, 2.4, 1, c, 1.3]);
      F.lamps.push({ x: o.x, y: R.h + 30, z: zp + 8, col: c, k: 0.35 });
    }
  }
  for (const im of [many(decks, mat('#ffffff', 0.7, 0.15)), many(steel, mat('#ffffff', 0.5, 0.35))])
    if (im) im.castShadow = im.receiveShadow = true;
  many(lit, new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  // the wires, in short straight pieces so they sag
  const wire = [];
  for (const z of K.zips) {
    const at = f => [z.x0 + (z.x1 - z.x0) * f, z.z0 + (z.z1 - z.z0) * f - Math.sin(f * Math.PI) * 9];
    for (let i = 0; i < 14; i++) wire.push([at(i / 14), at((i + 1) / 14)]);
    for (const [x, y, h] of [
      [z.x0, z.z0, 44],
      [z.x1, z.z1, 34]
    ]) {
      const post = new T.Mesh(box, mat('#6d6888', 0.4, 0.6));
      post.scale.set(4, h, 4);
      post.position.set(x, y - h / 2, zp);
      W3.add(post);
    }
  }
  if (wire.length) {
    const im = new T.InstancedMesh(box, glowM('#ffe28a', 1.6), wire.length),
      q = new T.Quaternion(),
      ax = new T.Vector3(0, 0, 1);
    wire.forEach(([a, b], i) => {
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      q.setFromAxisAngle(ax, Math.atan2(dy, dx));
      M.compose(
        new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zp),
        q,
        new T.Vector3(Math.hypot(dx, dy) + 0.6, 1.3, 1.3)
      );
      im.setMatrixAt(i, M);
    });
    im.computeBoundingSphere();
    W3.add(im);
  }
  // crates the courier leaves, made as they're dropped
  V.crates = [];
  const crateM = mat('#a8803f', 0.7);
  for (let i = 0; i < 8; i++) {
    const g = new T.Group(),
      b = new T.Mesh(box, crateM),
      e = new T.Mesh(box, glowM('#ffc63d', 1.4));
    b.scale.set(BOX.w, BOX.h, 60);
    b.position.y = BOX.h / 2;
    b.castShadow = true;
    e.scale.set(BOX.w + 1, 1.4, 1.4);
    e.position.set(0, BOX.h, 30);
    g.add(b, e);
    g.visible = false;
    W3.add(g);
    V.crates.push(g);
  }
  // their ride's pad, on the last roof
  const last = K.roofs[K.roofs.length - 1],
    pad = new T.Mesh(new T.TorusGeometry(52, 2, 6, 40), glowM('#ff3d4a', 2));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(K.goal + 90, last.h + 1, zp);
  W3.add(pad);
  V.pad = pad;
  F.lamps.push({ x: K.goal + 90, y: last.h + 40, z: zp, col: '#ff3d4a', k: 1.4 });
  r3Moon(W3, S);
  r3Rain(W3, S);
  F.gate = new T.Group();
  r3EnvMap(S);
}
function r3UpdatePark() {
  const V = R3.park,
    K = G.park;
  if (!V || !V.crates || !K) return;
  const near = K.things.filter(o => o.drop && Math.abs(o.x - G.camX - W / 2) < W);
  V.crates.forEach((g, i) => {
    const o = near[i],
      R = o && parkRoof(o.x);
    g.visible = !!R;
    if (R) g.position.set(o.x, R.h, zOf(PK.y));
  });
  V.pad.material.color.set('#ff3d4a').multiplyScalar(1.4 + Math.sin(G.t * 0.12));
}
