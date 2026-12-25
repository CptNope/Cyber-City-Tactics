/* Cyber City Tactics · src/js/render/r3heist.js
 * The Kagemori tower's two rooms (modes/heist.js), in both views: the vault door that swings open on the shelves
 * inside, the gold square you load bags on and the lift, and the lobby's lit pillars and sign. Then the heist's own
 * HUD: bags, what they're worth, and the alarm.
 * R3.heist holds what r3UpdateHeist() moves each frame.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const VAULT_R = 44; // the door's radius
/** How far the vault door has swung, 0 shut to 1 open. */
const vaultK = H => {
  if (!H.open) return 0;
  const k = clamp((G.t - (H.openT || 0)) / 70, 0, 1),
    e = 1 - Math.pow(1 - k, 3);
  return H.shut ? 0 : e;
};
const vaultLed = H =>
  H.shut || H.lockT > 0
    ? (G.t >> 3) % 2
      ? '#ff3d4a'
      : '#4a1a20'
    : H.open
      ? '#7dffb0'
      : H.key
        ? '#7dffb0'
        : '#ffc63d';

/* ---------- 2D ---------- */
// over the interior's back wall (drawInterior in world.js)
function drawHeistRoom(base) {
  const room = heistRoom();
  if (room === 'vault') drawVaultWall(base);
  else if (room === 'lobby') drawLobbyWall(base);
}
function drawVaultWall(base) {
  const H = G.heist,
    x = H.x - G.camX,
    y = base - VAULT_R - 4,
    k = vaultK(H);
  ctx.save();
  // the frame, bolted into the wall
  ctx.fillStyle = '#39404f';
  ctx.beginPath();
  ctx.arc(x, y, VAULT_R + 8, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#6d7688';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (VAULT_R + 4), y + Math.sin(a) * (VAULT_R + 4), 1.6, 0, 7);
    ctx.fill();
  }
  // inside: shelves, and what's left on them
  ctx.beginPath();
  ctx.arc(x, y, VAULT_R, 0, 7);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(x - VAULT_R, y - VAULT_R, VAULT_R * 2, VAULT_R * 2);
  if (k > 0) {
    glow(x, y, VAULT_R * 1.3, VAULT_R * 1.3, '#ffc63d', 0.5 * k);
    const left = HEIST.bags - H.bags;
    for (let s = 0; s < 4; s++) {
      const sy = y - 24 + s * 20;
      ctx.fillStyle = '#4a3a1c';
      ctx.fillRect(x - 44, sy, 88, 2);
      for (let i = 0; i < 8; i++) {
        if (((s * 8 + i) * 5) % 32 >= left * 4) continue;
        ctx.fillStyle = i % 3 ? '#ffc63d' : '#ffe9b0';
        ctx.fillRect(x - 41 + i * 10.5, sy - 8, 8, 8);
        ctx.fillStyle = 'rgba(60,34,0,.55)';
        ctx.fillRect(x - 41 + i * 10.5, sy - 4, 8, 1);
      }
    }
  }
  ctx.restore();
  // the door, swinging on its left edge: it narrows as it turns away
  const w = Math.cos(k * 1.9);
  ctx.translate(x - VAULT_R, y);
  ctx.scale(Math.abs(w) < 0.06 ? 0.06 : w, 1);
  {
    ctx.fillStyle = '#4c5567';
    ctx.beginPath();
    ctx.arc(VAULT_R, 0, VAULT_R - 1, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#8a94a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(VAULT_R, 0, VAULT_R - 8, 0, 7);
    ctx.stroke();
    ctx.lineWidth = 4;
    const spin = H.open ? 1.2 : 0;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + spin;
      ctx.beginPath();
      ctx.moveTo(VAULT_R, 0);
      ctx.lineTo(VAULT_R + Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.fillStyle = '#c3cad8';
    ctx.beginPath();
    ctx.arc(VAULT_R, 0, 8, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = vaultLed(H);
  ctx.fillRect(x + VAULT_R + 14, y - 6, 8, 12);
  glow(x + VAULT_R + 18, y, 14, 14, vaultLed(H), 0.4);
}
function drawLobbyWall(base) {
  for (const f of [0.14, 0.32, 0.68, 0.86]) {
    const x = W * f;
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(x - 11, 14, 22, base - 14);
    ctx.fillStyle = '#ff8a5c';
    ctx.fillRect(x - 11, 14, 2, base - 14);
    ctx.fillRect(x + 9, 14, 2, base - 14);
    glow(x, base * 0.55, 34, 80, '#ff6a3d', 0.16);
  }
  txt('KAGEMORI', W / 2, base - 66, 34, '#ffe9dc', 'center');
  // the front desk
  ctx.fillStyle = '#1b2130';
  ctx.fillRect(W / 2 - 54, base - 30, 108, 30);
  ctx.fillStyle = '#ff6a3d';
  ctx.fillRect(W / 2 - 54, base - 30, 108, 2);
}
/** The gold square and the lift, on the floor: drawn in the 2D view before the fighters. */
function drawHeistPads() {
  const H = G.heist;
  if (heistRoom() !== 'vault') return;
  const pad = (x, P, c, k) => {
    ctx.save();
    ctx.translate(x - G.camX, P.y);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = c;
    ctx.fillRect(-P.w / 2, -P.h / 2, P.w, P.h);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(-P.w / 2, -P.h / 2, P.w * k, P.h);
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(G.t * 0.1);
    ctx.strokeStyle = c;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-P.w / 2, -P.h / 2, P.w, P.h);
    ctx.restore();
  };
  if (!H.shut && H.bags < HEIST.bags)
    pad(H.x, LOADPAD, H.open ? '#ffc63d' : H.lockT > 0 ? '#ff3d4a' : '#45d2ff', H.load / HEIST.load);
  if (G.exitOpen) pad(liftX(), LIFTPAD, '#7dffb0', H.leaveT / HEIST.leave);
}

/* ---------- 3D ---------- */
// added to the room r3BuildRoom() makes (render/r3world.js)
function r3BuildHeist(W3, back) {
  const T = THREE,
    H = G.heist || { x: W / 2 },
    F = R3,
    V = (F.heist = {}),
    mat = (c, rough, metal) =>
      new T.MeshStandardMaterial({
        color: c,
        roughness: rough,
        metalness: metal || 0.1,
        envMapIntensity: 0.9
      }),
    glowM = (c, k) => new T.MeshBasicMaterial({ color: r3Hex(c, k), toneMapped: false }),
    add = (geo, m, x, y, z, to) => {
      const o = new T.Mesh(geo, m);
      o.position.set(x, y, z);
      (to || W3).add(o);
      return o;
    };
  if (G.dun.b.type === 'klobby') {
    const stone = mat('#10141e', 0.25, 0.4),
      line = glowM('#ff6a3d', 2);
    for (const f of [0.14, 0.32, 0.68, 0.86]) {
      const x = W * f;
      add(new T.BoxGeometry(24, 200, 20), stone, x, 100, back + 10).castShadow = true;
      add(new T.BoxGeometry(1.4, 200, 1), line, x - 12, 100, back + 20.4);
      add(new T.BoxGeometry(1.4, 200, 1), line, x + 12, 100, back + 20.4);
      F.lamps.push({ x, y: 60, z: back + 44, col: '#ff6a3d', k: 0.8 });
    }
    // the name over the desk
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d');
    g.font = '600 92px Teko, Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText('KAGEMORI', 256, 54);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    add(
      new T.PlaneGeometry(150, 28),
      new T.MeshBasicMaterial({
        map: t,
        transparent: true,
        color: r3Hex('#ffd9c4', 1.15),
        toneMapped: false
      }),
      W / 2,
      78,
      back + 1.4
    );
    const desk = add(new T.BoxGeometry(116, 30, 16), mat('#1b2130', 0.3, 0.4), W / 2, 15, back + 9);
    desk.castShadow = desk.receiveShadow = true;
    add(new T.BoxGeometry(117, 1.4, 17), glowM('#ff6a3d', 1.8), W / 2, 30.6, back + 9);
    return;
  }
  const y = VAULT_R + 6,
    steel = mat('#8d97ac', 0.42, 0.45),
    dark = mat('#5a647a', 0.5, 0.4),
    bright = mat('#dfe5f0', 0.3, 0.5);
  // the frame: a thick ring standing out of the wall, bolts all round
  const ring = add(new T.TorusGeometry(VAULT_R + 5, 8, 10, 48), dark, H.x, y, back + 4);
  ring.scale.z = 1.5;
  ring.castShadow = true;
  const bolts = new T.InstancedMesh(new T.IcosahedronGeometry(1.9, 0), bright, 16),
    M = new T.Matrix4();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    M.makeTranslation(H.x + Math.cos(a) * (VAULT_R + 5), y + Math.sin(a) * (VAULT_R + 5), back + 15.5);
    bolts.setMatrixAt(i, M);
  }
  W3.add(bolts);
  // inside: a lit back wall painted as a deeper room, shelves, and the stacks that go as you load them
  const disk = r => new T.CylinderGeometry(r, r, 0.2, 40).rotateX(Math.PI / 2);
  add(disk(VAULT_R), mat('#2a1c08', 0.9), H.x, y, back + 0.6);
  V.glow = add(disk(VAULT_R - 1), glowM('#7a5210', 1), H.x, y, back + 0.9);
  const shelfM = mat('#5a4420', 0.5, 0.5);
  for (let s = 0; s < 4; s++) {
    const sy = y - 31 + s * 18,
      half = Math.sqrt(Math.max(9, VAULT_R * VAULT_R - (sy - y) * (sy - y))) - 3;
    add(new T.BoxGeometry(half * 2, 1.6, 8), shelfM, H.x, sy, back + 5);
  }
  V.bars = new T.InstancedMesh(
    new T.BoxGeometry(7.6, 7.4, 6),
    new T.MeshStandardMaterial({
      color: '#ffc63d',
      roughness: 0.28,
      metalness: 0.9,
      emissive: '#ff9d1e',
      emissiveIntensity: 0.75
    }),
    32
  );
  V.spots = [];
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < 8; i++) V.spots.push([H.x - 35 + i * 10, y - 26.5 + s * 18, s * 8 + i]);
  W3.add(V.bars);
  // the door, hung on its left edge
  V.door = new T.Group();
  V.door.position.set(H.x - VAULT_R, y, back + 14);
  const disc = add(new T.CylinderGeometry(VAULT_R - 1, VAULT_R - 1, 9, 44), steel, VAULT_R, 0, 0, V.door);
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  add(new T.TorusGeometry(VAULT_R - 9, 1.6, 8, 40), bright, VAULT_R, 0, 5, V.door);
  add(new T.TorusGeometry(VAULT_R - 20, 0.7, 6, 40), glowM('#ff8a3d', 1.4), VAULT_R, 0, 4.8, V.door);
  V.wheel = new T.Group();
  V.wheel.position.set(VAULT_R, 0, 9);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2,
      sp = add(new T.BoxGeometry(24, 3, 3), bright, Math.cos(a) * 12, Math.sin(a) * 12, 0, V.wheel);
    sp.rotation.z = a;
    add(new T.IcosahedronGeometry(3.4, 1), dark, Math.cos(a) * 25, Math.sin(a) * 25, 0, V.wheel);
  }
  add(new T.CylinderGeometry(7, 8, 6, 20), bright, 0, 0, 0, V.wheel).rotation.x = Math.PI / 2;
  V.door.add(V.wheel);
  W3.add(V.door);
  // the lock's light, beside the door
  add(new T.BoxGeometry(14, 22, 4), dark, H.x + VAULT_R + 26, 48, back + 2);
  V.led = add(new T.BoxGeometry(7, 9, 1), glowM('#ffc63d', 2.4), H.x + VAULT_R + 26, 51, back + 4.6);
  // a work light on the door, and the gold that spills out once it's open
  F.lamps.push({ x: H.x - 20, y: y + 40, z: back + 90, col: '#dfe9ff', k: 1.5 });
  F.lamps.push({ x: H.x, y, z: back + 46, col: '#ffc63d', k: 0, heist: true });
  // the two squares on the floor: an outline, and a fill that grows
  const pad = (x, P, c) => {
    const g = new T.Group(),
      m = glowM(c, 1.7),
      w = P.w,
      d = P.h * DZ;
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(w, 0.5, 1.6), m, 0, 0, (s * d) / 2, g);
      add(new T.BoxGeometry(1.6, 0.5, d), m, (s * w) / 2, 0, 0, g);
    }
    const fill = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ color: r3Hex(c, 1.2), transparent: true, opacity: 0.4, toneMapped: false })
    );
    fill.rotation.x = -Math.PI / 2;
    g.add(fill);
    g.position.set(x, 0.5, zOf(P.y));
    W3.add(g);
    return { g, m, fill, w, d };
  };
  V.load = pad(H.x, LOADPAD, '#ffc63d');
  V.lift = pad(liftX(), LIFTPAD, '#7dffb0');
}
function r3UpdateHeist() {
  const V = R3.heist,
    H = G.heist;
  if (!V || !V.door || heistRoom() !== 'vault') return;
  const T = THREE,
    k = vaultK(H),
    c = V.c || (V.c = new T.Color()),
    M = V.M || (V.M = new T.Matrix4());
  V.door.rotation.y = -k * 1.95;
  V.wheel.rotation.z = -Math.min(1, k * 2.5) * 2.4 + (H.lockT > 0 ? Math.sin(G.t * 0.9) * 0.05 : 0);
  V.glow.material.color.set('#ffb03d').multiplyScalar(0.05 + 0.2 * k);
  V.led.material.color.set(vaultLed(H)).multiplyScalar(2.4);
  // the shelves empty from the top as the bags fill
  const left = (HEIST.bags - H.bags - (H.loading ? H.load / HEIST.load : 0)) * 4;
  if (V.left !== left) {
    V.left = left;
    V.spots.forEach(([x, y, i], n) => {
      const on = i < left,
        off = Math.abs(x - H.x) > Math.sqrt(Math.max(0, (VAULT_R - 4) ** 2 - (y - (VAULT_R + 6)) ** 2));
      if (on && !off) M.makeTranslation(x, y, V.door.position.z - 8);
      else M.makeScale(0, 0, 0);
      V.bars.setMatrixAt(n, M);
    });
    V.bars.instanceMatrix.needsUpdate = true;
  }
  for (const L of R3.lamps) if (L.heist) L.k = 1.8 * k;
  const pad = (P, show, col, f) => {
    P.g.visible = show;
    if (!show) return;
    const p = 1.3 + 0.5 * Math.sin(G.t * 0.1);
    P.m.color.copy(c.set(col)).multiplyScalar(p);
    P.fill.material.color.copy(c.set(col));
    P.fill.scale.set(Math.max(0.01, P.w * f), P.d, 1);
    P.fill.position.x = (-P.w * (1 - f)) / 2;
    P.fill.visible = f > 0;
  };
  pad(
    V.load,
    !H.shut && H.bags < HEIST.bags && !shotOn(),
    H.open ? '#ffc63d' : H.lockT > 0 ? '#ff3d4a' : '#45d2ff',
    H.load / HEIST.load
  );
  pad(V.lift, G.exitOpen, '#7dffb0', Math.min(1, H.leaveT / HEIST.leave));
}

/* ---------- the HUD ---------- */
/** The names over the vault and the lift, in the street's space (drawHud). */
function drawHeistMarks() {
  const H = G.heist;
  if (heistRoom() !== 'vault' || H.over) return;
  const mark = (x, y, a, c, b, z) => {
    const sx = viewX(x, y),
      sy = z ? viewY(x, y, z) : viewY(x, y, 0) + 13;
    txt(a, sx, sy, 13, c, 'center');
    if (!b) return;
    ctx.font = '10px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#efe9ff';
    ctx.textAlign = 'center';
    ctx.fillText(b, sx, sy + 11);
  };
  if (H.shut) mark(H.x, FY0 + 12, 'SHUT', '#ff3d4a');
  else if (H.lockT > 0) mark(H.x, LOADPAD.y + 8, 'LOCKED ' + Math.ceil(H.lockT / 60) + ' s', '#ff3d4a');
  else if (!H.open)
    mark(
      H.x,
      LOADPAD.y + 8,
      'VAULT',
      '#45d2ff',
      alive().some(heistCrackable) ? ctl('Tap CRACK', 'J to crack') : ''
    );
  else if (H.bags < HEIST.bags)
    mark(H.x, LOADPAD.y + 8, H.loading ? 'LOADING' : 'NEXT BAG ¥' + bagWorth(H.bags), '#ffc63d');
  if (G.exitOpen)
    mark(
      liftX(),
      FY0 - 14,
      H.leaveT > 0 ? 'LEAVING' : 'LIFT',
      H.lockdown > 0 && (G.t >> 3) % 2 ? '#ff3d4a' : '#7dffb0',
      '',
      58 // over the door: on a phone the stick covers the floor there
    );
}
/** The alarm: under the place name on a wide screen with one runner, else top middle, clear of the panels. */
function drawHeistHud() {
  const H = G.heist;
  if (heistRoom() !== 'vault') return;
  const solo = !G.coop && BAND < 46,
    bw = solo ? 118 : Math.min(190, W * 0.4),
    bx = solo ? W - 48 - bw : (W - bw) / 2,
    by = solo ? BAND + 37 : BAND + (G.coop ? 50 : 8),
    st = heistStars(H),
    pw = (bw - 16) / 5;
  if (!solo) {
    ctx.fillStyle = 'rgba(11,8,18,.78)';
    ctx.fillRect(bx - 6, by - 4, bw + 12, 29);
  }
  for (let i = 0; i < 5; i++) {
    const x = bx + i * (pw + 4),
      f = clamp(H.alarm - i, 0, 1);
    ctx.fillStyle = 'rgba(58,49,80,.9)';
    ctx.fillRect(x, by, pw, 5);
    ctx.fillStyle = i < st && st >= 4 && (G.t >> 3) % 2 ? '#ffffff' : '#ff3d4a';
    ctx.fillRect(x, by, pw * f, 5);
  }
  const s = st ? 'ALARM ' + st : 'QUIET',
    c = st ? '#ff8a8f' : '#7dffb0';
  if (solo) txt(s, bx + bw, by + 18, 12, c, 'right');
  else {
    txt(s, bx, by + 20, 13, c, 'left');
    txt(H.bags + '/' + HEIST.bags + ' BAGS · ¥' + H.val, bx + bw, by + 20, 13, '#ffc63d', 'right');
  }
  if (H.lockdown > 0)
    txt(
      'VAULT SHUTS IN ' + Math.ceil(H.lockdown / 60),
      W / 2,
      BAND + (solo ? 46 : G.coop ? 90 : 52),
      18,
      (G.t >> 3) % 2 ? '#ff3d4a' : '#efe9ff',
      'center'
    );
}
