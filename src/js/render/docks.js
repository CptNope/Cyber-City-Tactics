/* Cyber City Tactics · src/js/render/docks.js
 * The Kagemori Docks in the 2D view: container stacks, the cranes and the ship behind the quay, the deck once
 * you board her, crane loads, forklifts, and Rook's hook with his cab above it. The 3D view draws its own
 * (render/r3docks.js). The rules are in game/docks.js.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const BOXCOL = ['#a83a2c', '#2f5f8a', '#c8861e', '#3f6b4c', '#7a3f6a', '#8a93a3'];
/** One container, side on: ribs, a dark sill and a lighter top edge. (x, y) is its bottom left corner. */
function drawBox(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  for (let i = 3; i < w - 2; i += 5) ctx.fillRect(x + i, y - h + 2, 2, h - 4);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(x, y - h, w, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(x, y - 1.5, w, 1.5);
}
/** Behind the quay: the water, the ship, two gantry cranes and the stacks. `base` is the foot of the wall. */
function drawDocksBack(S, base, cx) {
  // the bay, with the far shore's lights running down it
  const g = ctx.createLinearGradient(0, base - 46, 0, base);
  g.addColorStop(0, '#0d2236');
  g.addColorStop(1, '#071019');
  ctx.fillStyle = g;
  ctx.fillRect(0, base - 46, W, 46);
  for (let i = 0; i < 26; i++) {
    const x = ((i * 83 - cx * 0.25) % (W + 60)) - 30;
    ctx.fillStyle = i % 3 ? 'rgba(255,176,92,.22)' : 'rgba(69,210,255,.22)';
    ctx.fillRect((x + W + 60) % (W + 60), base - 44 + ((i * 17) % 30), 2 + Math.sin(G.t * 0.05 + i) * 1.5, 7);
  }
  // the Kagemori Maru, long and dark, her bridge lit
  const sx = 620 - cx * 0.42;
  fillPoly(
    [sx, base - 60, sx + 660, base - 60, sx + 690, base - 74, sx + 640, base, sx + 26, base],
    '#1a2130'
  );
  ctx.fillStyle = '#5a1c22';
  ctx.fillRect(sx + 24, base - 14, 622, 14);
  for (let i = 0; i < 12; i++)
    for (let k = 0; k <= (i * 7) % 3; k++)
      drawBox(
        sx + 190 + i * 34,
        base - 60 - k * 15,
        32,
        15,
        mixHex(BOXCOL[(i * 5 + k) % 6], '#0c1420', 0.45)
      );
  ctx.fillStyle = '#76829a';
  ctx.fillRect(sx + 40, base - 128, 120, 68);
  ctx.fillStyle = '#ffb05c';
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 9; i++) ctx.fillRect(sx + 48 + i * 12, base - 118 + k * 20, 7, 6);
  // the quay's own cranes
  for (const x0 of [180, 980]) {
    const x = x0 - cx * 0.5,
      y = base - 4;
    if (x < -160 || x > W + 160) continue;
    ctx.strokeStyle = '#c8921e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 34, y);
    ctx.lineTo(x - 26, 26);
    ctx.lineTo(x + 26, 26);
    ctx.lineTo(x + 34, y);
    ctx.moveTo(x - 30, y - 70);
    ctx.lineTo(x + 30, y - 70);
    ctx.moveTo(x - 110, 26);
    ctx.lineTo(x + 130, 26);
    ctx.stroke();
    const sw = RM ? 0 : Math.sin(G.t * 0.02 + x0) * 12;
    ctx.strokeStyle = '#7d8696';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 80, 28);
    ctx.lineTo(x - 80 + sw, 62);
    ctx.stroke();
    drawBox(x - 98 + sw, 76, 36, 14, BOXCOL[x0 % 6]);
    if ((G.t + x0) % 80 < 40) glow(x + 130, 22, 5, 5, '#ff3d4a', 0.9);
  }
  // the stacks nearest the street, with gaps to see the water through
  for (const b of G.bg.near) {
    const x = b.x - cx * 0.55;
    if (x > W + 60 || x + b.w < -60) continue;
    const n = Math.max(2, Math.round(b.h / 24));
    for (let k = 0; k < n; k++) {
      const c = BOXCOL[Math.floor(hash01(b.x * 3 + k * 71) * 6)];
      drawBox(x + (k % 2 ? 3 : 0), base - k * 16, b.w - 4, 16, mixHex(c, '#0a1018', 0.35));
    }
  }
}
/** On board: steel deck plates, a painted edge, and the ship's side where the street wall was. */
function drawDeck(base) {
  const x = Math.max(0, DOCK_SHIP - G.camX);
  if (x >= W) return;
  ctx.fillStyle = '#27303c';
  ctx.fillRect(x, FY0, W - x, H - FY0);
  ctx.strokeStyle = 'rgba(255,255,255,.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = Math.ceil((G.camX - 200) / 46) * 46; k < G.camX + W + 200; k += 46) {
    const a = k - G.camX;
    if (a < x) continue;
    ctx.moveTo(a, FY0);
    ctx.lineTo(a + (a - W / 2) * 0.55, H);
  }
  for (const y of [198, 222, 246]) {
    ctx.moveTo(x, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  // her superstructure, lit
  ctx.fillStyle = '#5d6980';
  ctx.fillRect(x + 14, base - 92, W - x, 106);
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let y = base - 66; y < base + 10; y += 30) ctx.fillRect(x + 14, y, W - x, 2);
  for (let k = Math.ceil((G.camX - 60) / 38) * 38; k < G.camX + W; k += 38) {
    const a = k - G.camX;
    if (a < x + 26) continue;
    for (const y of [base - 78, base - 46]) {
      ctx.fillStyle = hash01(k + y) < 0.65 ? '#ffb05c' : '#2a3444';
      ctx.beginPath();
      ctx.arc(a, y, 5, 0, 7);
      ctx.fill();
    }
  }
  // hazard paint where the gangway meets the deck
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#c8921e' : '#14181f';
    ctx.fillRect(x, FY0 + i * 11, 7, 11);
  }
}
/** A crane load: the shadow that warns you, then the container on its cable. */
function drawLoad(L) {
  const sx = L.x - G.camX,
    k = Math.min(1, L.t / LOAD.warn),
    up = L.t > LOAD.sit ? (L.t - LOAD.sit) / (LOAD.up - LOAD.sit) : 0,
    z = L.t < LOAD.warn ? (1 - k ** 5) * 250 : up * up * 280;
  if (L.t < LOAD.warn) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + k * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(sx, L.y, LOAD.rx * (0.35 + 0.65 * k), LOAD.ry * (0.35 + 0.65 * k), 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = (G.t >> 3) % 2 ? '#ffc63d' : '#ff6a3d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(sx, L.y, LOAD.rx, LOAD.ry, 0, 0, 7);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8b94a5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sx - 26, L.y + 8 - z - 30);
  ctx.lineTo(sx, L.y - z - 62);
  ctx.lineTo(sx + 26, L.y + 8 - z - 30);
  ctx.moveTo(sx, L.y - z - 62);
  ctx.lineTo(sx, -20);
  ctx.stroke();
  drawBox(sx - 38, L.y + 8 - z, 76, 32, BOXCOL[L.c]);
}
function drawForklift(e) {
  const sx = e.x - G.camX,
    sy = e.y - e.z,
    fl = e.flash > 0 && e.flash % 2,
    dead = e.state === 'dead';
  shadow(sx, e.y, 26);
  if (dead && e.t > 40 && blinkOff()) return;
  if (e.inv > 0 && !dead && blinkOff()) return;
  ctx.save();
  ctx.translate(sx + (e.fs === 'horn' && !RM ? Math.sin(G.t * 1.6) * 1.2 : 0), sy);
  ctx.scale(e.face || 1, 1);
  if (dead) ctx.rotate(-0.18);
  const c = fl ? '#fff' : '#d9961a',
    k = fl ? '#eee' : '#1a1e27';
  // the mast and forks
  ctx.fillStyle = k;
  ctx.fillRect(16, -50, 4, 48);
  ctx.fillRect(20, -6, 20, 3);
  // the body, the cage and the driver
  fillPoly([-22, -8, 14, -8, 14, -22, 4, -24, -20, -26, -24, -16], c);
  ctx.strokeStyle = k;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-14, -54, 24, 30);
  if (!dead) {
    ctx.fillStyle = fl ? '#fff' : '#d2571f';
    ctx.fillRect(-8, -38, 11, 14);
    ctx.fillStyle = fl ? '#fff' : '#b97a5c';
    ctx.beginPath();
    ctx.arc(-1, -43, 4.6, 0, 7);
    ctx.fill();
    ctx.fillStyle = fl ? '#fff' : '#ffc63d';
    ctx.fillRect(-6, -48.5, 11, 3.6);
  }
  for (const wx of [-14, 9]) {
    ctx.fillStyle = '#0b0d12';
    ctx.beginPath();
    ctx.arc(wx, -6, 7, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#6d7686';
    ctx.lineWidth = 1.4;
    const a = e.walk * 0.14;
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(a) * 5, -6 - Math.sin(a) * 5);
    ctx.lineTo(wx + Math.cos(a) * 5, -6 + Math.sin(a) * 5);
    ctx.stroke();
  }
  const hot = e.fs === 'horn' || e.fs === 'ram';
  glow(15, -28, hot ? 26 : 10, hot ? 14 : 7, '#ffe28a', hot ? 0.9 : 0.4);
  if (!dead) glow(-2, -56, 5, 5, '#ff6a3d', (G.t >> 3) % 2 ? 0.9 : 0.2);
  ctx.restore();
}
/** Rook's crane: the hook where the entity is, its cable, and the cab on the beam above. */
function drawCrane(e) {
  const sx = e.x - G.camX,
    hx = sx,
    hy = e.y - e.z,
    fl = e.flash > 0 && e.flash % 2,
    cab = (e.cabX === undefined ? e.x : e.cabX) - G.camX,
    hot = e.cs === 'aim' || e.cs === 'fall';
  // where it will land
  ctx.fillStyle = `rgba(0,0,0,${hot ? 0.5 : 0.25})`;
  ctx.beginPath();
  ctx.ellipse(sx, e.y, hot ? 38 : 24, hot ? 15 : 9, 0, 0, 7);
  ctx.fill();
  if (hot || e.cs === 'wind') {
    ctx.strokeStyle = (G.t >> 2) % 2 ? '#ff3d4a' : '#ffc63d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (hot) ctx.ellipse(sx, e.y, 38, 15, 0, 0, 7);
    else ctx.rect(0, e.y - 12, W, 24);
    ctx.stroke();
  }
  // the beam and the cab
  ctx.fillStyle = '#a87410';
  ctx.fillRect(0, 34, W, 7);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  for (let x = -(G.camX % 22); x < W; x += 22) ctx.fillRect(x, 36, 11, 3);
  ctx.fillStyle = '#e0a01e';
  ctx.fillRect(cab - 24, 41, 48, 32);
  ctx.fillStyle = '#ffe2a0';
  ctx.fillRect(cab - 19, 46, 38, 16);
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(cab - 5, 51, 10, 11);
  ctx.beginPath();
  ctx.arc(cab, 50, 4.4, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#8b94a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cab, 73);
  ctx.lineTo(hx, hy - 34);
  ctx.stroke();
  // the block and the hook
  ctx.fillStyle = fl ? '#fff' : '#e0a01e';
  ctx.fillRect(hx - 13, hy - 36, 26, 20);
  ctx.fillStyle = fl ? '#eee' : '#14181f';
  ctx.fillRect(hx - 13, hy - 29, 26, 5);
  ctx.strokeStyle = fl ? '#fff' : hookDown(e) ? '#7dffb0' : '#c9d2e6';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy - 16);
  ctx.lineTo(hx, hy - 11);
  ctx.arc(hx - 1, hy - 5, 7, -1.2, 2.7);
  ctx.stroke();
  if (hookDown(e) && (G.t >> 3) % 2) txt('HIT IT', hx, hy - 44, 11, '#7dffb0', 'center');
}
