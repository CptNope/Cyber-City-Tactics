/* Cyber City Tactics · src/js/ui/photo.js
 * Photo mode, from the pause menu: the fight stays frozen while you move the camera, pick a look and save the
 * picture. In 3D the camera orbits, climbs and closes in; in the 2D view it zooms and slides.
 *
 * What's on the screen is the photo: photoDevelop() runs at the end of render() and paints the finished picture
 * (3D street, effects, then the look) onto the game canvas, so the saved file can't differ from the preview.
 * Looks are built from canvas blend modes alone, which every browser has. A frame is only drawn again when
 * something changed. PHOTO is this device's own and never touches the game's state.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const PHOTO0 = { yaw: 0, tilt: 24, zoom: 1.5, x: 0, y: 0 };
const PHOTO = Object.assign({ look: 'none', soft: true, stamp: true, dirty: 0, msg: '' }, PHOTO0);
const PHOTO_LIM = { yaw: [-55, 55], tilt: [4, 58], zoom: [1, 4], y: [-20, 110] };
const LOOKS = { none: 'Clean', neon: 'Neon', noir: 'Noir', vhs: 'VHS' };
const photoOn = () => G.mode === 'photo';
function photoSet(k, v) {
  if (!Number.isFinite(v)) return;
  // sideways, the camera stays over the street the fight is on
  const lim = k === 'x' ? [-W * 0.75, W * 0.75] : PHOTO_LIM[k];
  PHOTO[k] = clamp(v, lim[0], lim[1]);
  PHOTO.dirty = 4; // a few frames, so eased parts (crowd, poses) settle
}
function photoOpen() {
  if (G.mode !== 'pause' || NET.live) return;
  Object.assign(PHOTO, PHOTO0, { msg: '' });
  // start on the runners, not the middle of the screen
  const a = PL.filter(p => !p.out);
  if (a.length) photoSet('x', a.reduce((t, p) => t + p.x, 0) / a.length - (G.camX + W / 2));
  PHOTO.dirty = 8;
  setMode('photo');
}
function photoClose() {
  if (!photoOn()) return;
  setMode('pause');
}
/** The orbiting camera (3D): called by r3Camera() in place of the fight's. */
function photoCam() {
  const cam = R3.cam,
    d = VH / (2 * Math.tan((R3_FOV * Math.PI) / 360)) / PHOTO.zoom,
    yaw = (PHOTO.yaw * Math.PI) / 180,
    tilt = (PHOTO.tilt * Math.PI) / 180,
    fx = G.camX + W / 2 + PHOTO.x,
    fy = 26 + PHOTO.y,
    fz = zOf(R3_MIDY);
  cam.aspect = W / VH;
  cam.zoom = 1;
  cam.clearViewOffset();
  cam.position.set(
    fx + d * Math.sin(yaw) * Math.cos(tilt),
    Math.max(5, fy + d * Math.sin(tilt)),
    fz + d * Math.cos(yaw) * Math.cos(tilt)
  );
  cam.lookAt(fx, fy, fz);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  R3.k = Math.cos(tilt);
}

/* ---------- the darkroom ---------- */
const PHOTO_CV = {};
function photoCv(k, w, h) {
  const c = PHOTO_CV[k] || (PHOTO_CV[k] = document.createElement('canvas'));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  return [c, g];
}
/** A soft copy of a picture: shrunk in halves and blown back up, which every browser smooths. */
function photoBlur(src, k, w, h, n) {
  let from = src,
    sw = w,
    sh = h;
  for (let i = 0; i < n; i++) {
    const nw = Math.max(2, sw >> 1),
      nh = Math.max(2, sh >> 1),
      [c, g] = photoCv(k + i, nw, nh);
    g.drawImage(from, 0, 0, sw, sh, 0, 0, nw, nh);
    from = c;
    sw = nw;
    sh = nh;
  }
  const [out, g] = photoCv(k, w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, 0, 0, sw, sh, 0, 0, w, h);
  return out;
}
/** Film grain, made once. */
function photoGrain() {
  if (PHOTO.grain) return PHOTO.grain;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.5)';
    g.fillRect((Math.random() * 128) | 0, (Math.random() * 128) | 0, 1, 1);
  }
  return (PHOTO.grain = c);
}
/** Turn the frame just drawn into the photo, on the game canvas. `r3`: the 3D street is on its own canvas. */
function photoDevelop(r3) {
  const w = cvs.width,
    h = cvs.height,
    u = Math.min(w, h) / 540; // sizes below are for a 540-line picture
  const [raw, a] = photoCv('raw', w, h);
  if (r3) {
    a.drawImage(R3.cv, 0, 0, w, h);
    a.drawImage(cvs, 0, 0);
  } else {
    // the 2D view: close in on the frame
    const z = PHOTO.zoom,
      sw = w / z,
      sh = h / z,
      cx = clamp(w / 2 + PHOTO.x * SCALE, sw / 2, w - sw / 2),
      cy = clamp((BAND + 190 - PHOTO.y) * SCALE, sh / 2, h - sh / 2);
    a.drawImage(cvs, cx - sw / 2, cy - sh / 2, sw, sh, 0, 0, w, h);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, w, h);
  if (PHOTO.soft) {
    // depth of field: sharp across the fight, soft above and below it
    const blur = photoBlur(raw, 'soft', w, h, 3),
      m = blur.getContext('2d'),
      mask = m.createLinearGradient(0, 0, 0, h);
    mask.addColorStop(0, '#000');
    mask.addColorStop(0.26, 'rgba(0,0,0,0)');
    mask.addColorStop(0.8, 'rgba(0,0,0,0)');
    mask.addColorStop(1, '#000');
    m.globalCompositeOperation = 'destination-in';
    m.fillStyle = mask;
    m.fillRect(0, 0, w, h);
    a.drawImage(blur, 0, 0);
  }
  if (PHOTO.look === 'vhs') photoVhs(raw, w, h, u);
  else ctx.drawImage(raw, 0, 0);
  if (PHOTO.look === 'neon') {
    const bl = photoBlur(raw, 'glow', w, h, 4);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(bl, 0, 0);
    ctx.globalAlpha = 0.55;
    ctx.globalCompositeOperation = 'soft-light';
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ff2f8e');
    g.addColorStop(0.5, '#7a4dff');
    g.addColorStop(1, '#19d3ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (PHOTO.look === 'noir') {
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    // a harder contrast: the grey picture over itself
    const [grey, g] = photoCv('grey', w, h);
    g.drawImage(cvs, 0, 0);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = r3 ? 0.6 : 0.3; // the flat view is darker to begin with
    ctx.drawImage(grey, 0, 0);
    if (!r3) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.9;
      ctx.drawImage(grey, 0, 0);
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(photoBlur(grey, 'glow', w, h, 4), 0, 0);
  }
  ctx.globalAlpha = 1;
  if (PHOTO.look === 'noir' || PHOTO.look === 'vhs') {
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = PHOTO.look === 'noir' ? 0.34 : 0.22;
    ctx.scale(Math.max(1, u), Math.max(1, u));
    ctx.fillStyle = ctx.createPattern(photoGrain(), 'repeat');
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // the corners fall off
  const v = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.45,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.56
  );
  v.addColorStop(0, 'rgba(6,4,12,0)');
  v.addColorStop(1, `rgba(6,4,12,${PHOTO.look === 'noir' ? 0.72 : 0.42})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  if (PHOTO.stamp) photoStamp(w, h, u);
  ctx.restore();
}
/** Tape: the red and the blue-green slide apart, lines across it, a torn band near the bottom. */
function photoVhs(raw, w, h, u) {
  const off = Math.max(1, Math.round(3 * u));
  const [cut, c] = photoCv('tape', w, h);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  for (const [col, dx] of [
    ['#ff0000', off],
    ['#00ffff', -off]
  ]) {
    c.globalCompositeOperation = 'source-over';
    c.drawImage(raw, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = col;
    c.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(cut, dx, 0);
  }
  ctx.globalCompositeOperation = 'source-over';
  const by = Math.round(h * 0.86),
    bh = Math.round(16 * u);
  for (let y = 0; y < bh; y += Math.max(1, Math.round(2 * u))) {
    const s = Math.round(Math.sin(y * 1.7) * 9 * u);
    ctx.drawImage(raw, 0, by + y, w, Math.max(1, 2 * u), s, by + y, w, Math.max(1, 2 * u));
  }
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  const line = Math.max(2, Math.round(3 * u));
  for (let y = 0; y < h; y += line) ctx.fillRect(0, y, w, Math.max(1, line / 3));
}
/** The caption: the game's name and the street, top right, where the controls never cover it. */
function photoStamp(w, h, u) {
  const pad = 20 * u;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,.7)';
  ctx.shadowBlur = 8 * u;
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${26 * u}px "Teko", "Chakra Petch", sans-serif`;
  ctx.fillText('CYBER CITY TACTICS', w - pad, pad + 18 * u);
  ctx.fillStyle = PHOTO.look === 'noir' ? '#c9c6d6' : PHOTO.look === 'vhs' ? '#f4f2ff' : '#ff8fbd';
  ctx.font = `600 ${13 * u}px "Chakra Petch", sans-serif`;
  ctx.fillText((PHOTO.look === 'vhs' ? 'PLAY ▶  ' : '') + photoPlace(), w - pad, pad + 35 * u);
  ctx.shadowBlur = 0;
}
const photoPlace = () =>
  G.arena && !G.night
    ? STAGES[G.theme].name
    : G.dun
      ? G.dun.b.name
      : G.world && G.wd
        ? 'The Sprawl, block ' + G.wd.level
        : curS().name;

/* ---------- saving ---------- */
/** Draw the photo once at full size (at least 1920 across where the graphics allow) and hand over a PNG. */
function photoShot(done) {
  const k = clamp(1920 / Math.max(cvs.width, cvs.height), 1, 3),
    w0 = cvs.width,
    h0 = cvs.height,
    s0 = SCALE;
  let out = null;
  try {
    cvs.width = Math.round(w0 * k);
    cvs.height = Math.round(h0 * k);
    SCALE = cvs.width / W;
    PHOTO.dirty = 1;
    render();
    out = document.createElement('canvas');
    out.width = cvs.width;
    out.height = cvs.height;
    out.getContext('2d').drawImage(cvs, 0, 0);
  } finally {
    cvs.width = w0;
    cvs.height = h0;
    SCALE = s0;
    PHOTO.dirty = 4;
  }
  out.toBlob(done, 'image/png');
}
const photoName = () => {
  const d = new Date(),
    p = n => String(n).padStart(2, '0');
  return `cyber-city-tactics-${dayId(d)}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
};
function photoSay(s) {
  PHOTO.msg = s;
  const m = document.getElementById('phMsg');
  if (m) m.textContent = s;
}
function photoSave(share) {
  photoShot(blob => {
    if (!blob) return photoSay("This browser couldn't make the picture.");
    const name = photoName();
    feat('photo');
    sfx.click();
    if (share) {
      const file = new File([blob], name, { type: 'image/png' });
      navigator.share({ files: [file], title: 'Cyber City Tactics' }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    photoSay('Saved to your downloads.');
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  });
}
/** Can this device hand a picture to its share sheet? */
function photoCanShare() {
  try {
    return !!(
      navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })
    );
  } catch (e) {
    return false;
  }
}

/* ---------- controls ---------- */
function photoHtml() {
  const r = (k, name, lo, hi, step) =>
      `<label><span>${name}</span><input type="range" data-ph="${k}" min="${lo}" max="${hi}" step="${step}" value="${PHOTO[k]}"></label>`,
    tog = (k, s) => `<button data-a="ph:tog:${k}" aria-pressed="${PHOTO[k]}">${s}</button>`,
    flat = !R3.on;
  return `<div class="photo" role="group" aria-label="Photo mode">
    <div class="phtop"><button class="btn sm ghost" data-a="ph:back">Back</button><span id="phMsg" role="status">${esc(PHOTO.msg || 'Drag to look around, pinch or scroll to close in')}</span></div>
    <div class="phbar"><div class="phsl">${flat ? '' : r('yaw', 'Turn', -55, 55, 1) + r('tilt', 'Height', 4, 58, 1)}${r('zoom', 'Zoom', 1, 4, 0.05)}</div>
    <div class="phrow"><div class="phlooks" role="group" aria-label="Look">${Object.keys(LOOKS)
      .map(k => `<button data-a="ph:look:${k}" aria-pressed="${PHOTO.look === k}">${LOOKS[k]}</button>`)
      .join('')}</div><div class="phlooks tog">${tog('soft', 'Soft focus')}${tog('stamp', 'Caption')}</div>
    <div class="phgo"><button class="btn ghost" data-a="ph:reset">Reset</button>${photoCanShare() ? '<button class="btn ghost" data-a="ph:share">Share</button>' : ''}<button class="btn" data-a="ph:save">Save picture</button></div></div></div></div>`;
}
function photoAct(what, arg) {
  if (what === 'back') return photoClose();
  if (what === 'save' || what === 'share') return photoSave(what === 'share');
  if (what === 'reset') {
    const look = PHOTO.look;
    Object.assign(PHOTO, PHOTO0, { look });
    PHOTO.dirty = 4;
    photoSync();
    return;
  }
  if (what === 'look' && LOOKS[arg]) PHOTO.look = arg;
  if (what === 'tog' && (arg === 'soft' || arg === 'stamp')) PHOTO[arg] = !PHOTO[arg];
  PHOTO.dirty = 4;
  for (const b of ov.querySelectorAll('[data-a^="ph:look:"]'))
    b.setAttribute('aria-pressed', b.dataset.a === 'ph:look:' + PHOTO.look);
  for (const b of ov.querySelectorAll('[data-a^="ph:tog:"]'))
    b.setAttribute('aria-pressed', !!PHOTO[b.dataset.a.slice(7)]);
}
/** The sliders follow the camera when it's moved some other way. */
function photoSync() {
  for (const i of ov.querySelectorAll('[data-ph]')) i.value = PHOTO[i.dataset.ph];
}
ov.addEventListener('input', e => {
  const k = e.target && e.target.dataset && e.target.dataset.ph;
  if (k && photoOn()) photoSet(k, +e.target.value);
});
const PHOTO_PTR = new Map(); // fingers (or the mouse) on the picture
/** Drag looks around, or slides with Shift, the right button or a second finger. */
function photoDrag(dx, dy, slide) {
  const s = 480 / Math.max(1, cvs.offsetHeight || 480);
  if (slide || !R3.on) {
    photoSet('x', PHOTO.x - (dx * s * (VH / 480)) / PHOTO.zoom);
    photoSet('y', PHOTO.y + (dy * s * (VH / 480)) / PHOTO.zoom);
  } else {
    photoSet('yaw', PHOTO.yaw - dx * s * 0.16);
    photoSet('tilt', PHOTO.tilt + dy * s * 0.12);
  }
  photoSync();
}
ov.addEventListener('pointerdown', e => {
  if (!photoOn() || (e.target.closest && e.target.closest('.phbar, .phtop button'))) return;
  PHOTO_PTR.set(e.pointerId, { x: e.clientX, y: e.clientY, slide: e.shiftKey || e.button === 2 });
  try {
    ov.setPointerCapture(e.pointerId);
  } catch (err) {}
});
ov.addEventListener('pointermove', e => {
  const p = PHOTO_PTR.get(e.pointerId);
  if (!p || !photoOn()) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  if (PHOTO_PTR.size > 1) {
    const q = [...PHOTO_PTR].find(([id]) => id !== e.pointerId)[1],
      was = Math.hypot(p.x - q.x, p.y - q.y),
      now = Math.hypot(e.clientX - q.x, e.clientY - q.y);
    if (was > 10) photoSet('zoom', (PHOTO.zoom * now) / was);
    photoDrag(dx / 2, dy / 2, true);
  } else photoDrag(dx, dy, p.slide);
  p.x = e.clientX;
  p.y = e.clientY;
});
for (const t of ['pointerup', 'pointercancel'])
  ov.addEventListener(t, e => {
    PHOTO_PTR.delete(e.pointerId);
  });
ov.addEventListener('contextmenu', e => {
  if (photoOn()) e.preventDefault();
});
ov.addEventListener(
  'wheel',
  e => {
    if (!photoOn()) return;
    e.preventDefault();
    photoSet('zoom', PHOTO.zoom * Math.exp(-clamp(e.deltaY, -120, 120) * 0.0015));
    photoSync();
  },
  { passive: false }
);
/** Keys on the picture: arrows look around, WASD slides, plus and minus close in, Escape goes back. */
addEventListener('keydown', e => {
  if (!photoOn()) return;
  const t = e.target,
    slider = t && t.tagName === 'INPUT',
    step = {
      ArrowLeft: ['yaw', -4],
      ArrowRight: ['yaw', 4],
      ArrowUp: ['tilt', 3],
      ArrowDown: ['tilt', -3],
      KeyA: ['x', -8],
      KeyD: ['x', 8],
      KeyW: ['y', 6],
      KeyS: ['y', -6],
      Equal: ['zoom', 0.1],
      Minus: ['zoom', -0.1]
    }[e.code];
  if (slider && e.code === 'Escape') {
    e.preventDefault();
    return photoClose();
  }
  if (!step || (slider && e.code.startsWith('Arrow'))) return;
  e.preventDefault();
  photoSet(step[0], PHOTO[step[0]] + step[1]);
  photoSync();
});
/** A controller's right stick looks around and its triggers close in, once a frame (from pollPads). */
function photoPad(gp) {
  const ax = gp.axes || [],
    dz = v => (Math.abs(v || 0) < 0.18 ? 0 : v),
    x = dz(ax[2]),
    y = dz(ax[3]),
    tr = i => (gp.buttons[i] && gp.buttons[i].value) || 0,
    z = tr(7) - tr(6);
  if (!x && !y && Math.abs(z) < 0.1) return;
  photoSet('yaw', PHOTO.yaw + x * 1.4);
  photoSet('tilt', PHOTO.tilt - y * 1);
  if (Math.abs(z) >= 0.1) photoSet('zoom', PHOTO.zoom * (1 + z * 0.02));
  photoSync();
}
