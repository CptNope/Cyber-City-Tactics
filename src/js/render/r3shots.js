/* Cyber City Tactics · src/js/render/r3shots.js
 * The camera's set pieces in the 3D view: a boss's entrance and the campaign's endings.
 *
 * A shot is a few numbers: what to look at, how much of it fills the picture, and from which side and height,
 * each as [start, end] so the camera glides between them. shotNow() says which shot is up (or null, and the
 * fight camera has it), shotCam() points the camera, and when a scene ends the view eases back to the fight.
 *
 * Entrances only take the camera while the street is frozen by the boss's story scene (systems/story.js), so
 * nobody is ever hit by something off screen. Everywhere else (Arena, boss rush, the Sprawl, online, story
 * scenes off, reduced motion, the 2D view) a boss still arrives with the short push-in from intro.js.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const CINE_REVEAL = 66, // steps each shot of an entrance is up; the third runs as long as the name card
  CINE_DETAIL = 54,
  CINE_LEN = CINE_REVEAL + CINE_DETAIL + INTRO_LEN,
  CINE_SKIP = 40; // a press can't skip before this: you're often still punching when they arrive
/* An entrance is three shots: [reveal, detail, hero]. Bosses arrive on the right, facing left.
 *   m     whose spot to look at: 0 the boss, 1 the runner, or in between
 *   y, s  height to look at, and height of the picture, in boss heights
 *   yaw   degrees round from straight on; minus is the boss's front
 *   tilt  degrees above level; minus looks up
 *   ox    how far right of centre to frame it (the name card is on the left)
 *   over  over the boss's shoulder: stand just behind them, however far off the runner is */
const CINE = {
  // boots first, then over his shoulder at how small you are
  troll: [
    { y: [0.1, 0.34], s: [0.75, 0.95], yaw: [-50, -34], tilt: [3, 3] },
    { over: 1, m: [0.75, 0.75], y: [0.5, 0.5], yaw: [83, 79], tilt: [8, 7] },
    { y: [0.56, 0.6], s: [1.5, 1.25], yaw: [-46, -14], tilt: [2, 5], ox: [0.17, 0.17] }
  ],
  // a run down the street at blade height, and her face
  blade: [
    { m: [1, 0], y: [0.6, 0.6], s: [1.5, 1.1], yaw: [-26, -44], tilt: [4, 4] },
    { y: [0.74, 0.76], s: [0.6, 0.46], yaw: [-52, -40], tilt: [2, 2] },
    { y: [0.55, 0.58], s: [1.35, 1.2], yaw: [-52, 8], tilt: [6, 6], ox: [0.17, 0.17] }
  ],
  // down from the roof of the tunnel, then up at it from the floor
  saint: [
    { y: [0.5, 0.5], s: [4.2, 1.9], yaw: [8, -12], tilt: [52, 22] },
    { y: [0.8, 0.84], s: [0.8, 0.62], yaw: [-28, -36], tilt: [-6, -8] },
    { y: [0.55, 0.58], s: [1.55, 1.3], yaw: [-10, -44], tilt: [4, 7], ox: [0.17, 0.17] }
  ],
  // a long, slow walk up to her stall
  vesper: [
    { y: [0.6, 0.66], s: [3.4, 1.3], yaw: [-6, -14], tilt: [12, 5] },
    { y: [0.74, 0.76], s: [0.62, 0.5], yaw: [-46, -34], tilt: [3, 3] },
    { y: [0.55, 0.57], s: [1.4, 1.2], yaw: [-34, 4], tilt: [6, 6], ox: [0.17, 0.17] }
  ],
  // from behind you, up at her; then close
  archmage: [
    { m: [0.6, 0.3], y: [0.6, 0.7], s: [2.3, 1.7], yaw: [-54, -46], tilt: [4, 3] },
    { y: [0.76, 0.77], s: [0.56, 0.48], yaw: [-22, -34], tilt: [-3, -3] },
    { y: [0.55, 0.58], s: [1.5, 1.2], yaw: [-48, -10], tilt: [3, 5], ox: [0.25, 0.25] }
  ],
  // most of the way round it, then into the core
  blackice: [
    { y: [0.4, 0.34], s: [2.6, 1.5], yaw: [-55, 34], tilt: [22, 8] },
    { y: [0.3, 0.3], s: [1.05, 0.6], yaw: [0, 0], tilt: [2, 2] },
    { y: [0.36, 0.36], s: [1.6, 1.3], yaw: [26, -30], tilt: [6, 6], ox: [0.17, 0.17] }
  ],
  // the cab, lit, forty metres up; down the cable; and what's on the end of it
  crane: [
    { cab: 1, y: [2.2, 2.25], s: [1.7, 1.15], yaw: [-34, -14], tilt: [13, 10] },
    { y: [2.1, 1.5], s: [1.3, 1.1], yaw: [-34, -44], tilt: [-10, -4] },
    { m: [0.04, 0.04], y: [1.3, 1.2], s: [2.6, 2.3], yaw: [-40, -6], tilt: [0, 5], ox: [0.13, 0.13] }
  ]
};
CINE.rook = CINE.troll;
// while they talk: a medium shot of whoever is speaking, from the other one's side
const CINE_TALK = {
  boss: { y: [0.64, 0.66], s: [1.2, 1.08], yaw: [-38, -30], tilt: [5, 5] },
  p: { m: [1, 1], y: [0.66, 0.68], s: [1.2, 1.08], yaw: [36, 28], tilt: [5, 5] }
};
/** Can this entrance have the camera to itself? Asked once, as the scene starts. */
const cineCan = e =>
  !!(e && CINE[e.kind]) &&
  typeof R3 !== 'undefined' &&
  R3.on &&
  !RM &&
  !(typeof NET !== 'undefined' && NET.live);
const cineBoss = () => G.ents.find(e => e.team === 1 && e.d && e.d.boss && e.state !== 'dead');
const shotEase = k => k * k * (3 - 2 * k);
const shotMix = (v, k, d) => (v ? v[0] + (v[1] - v[0]) * k : d);
/** Turn a shot's numbers into a place to look and a place to stand. a, b: who m mixes between. */
function shotPose(d, k, a, b, hgt) {
  const q = shotEase(clamp(k, 0, 1)),
    m = b ? shotMix(d.m, q, 0) : 0,
    ax = d.cab && a.cabX !== undefined ? a.cabX : a.x,
    yaw = shotMix(d.yaw, q, 0),
    // over the shoulder: as far back as the boss is from the spot, and a couple of steps more
    far = d.over && b ? Math.abs(b.x - ax) * m * Math.sin((yaw * Math.PI) / 180) + 135 : 0;
  return {
    x: ax + ((b ? b.x : ax) - ax) * m + shotMix(d.dx, q, 0),
    y: shotMix(d.y, q, 0.5) * hgt + (a.d && a.d.fly ? a.z || 0 : 0),
    // (the cab runs on its beam behind the street, not over the lane its hook is in)
    z: d.cab ? 14 : zOf(a.y + ((b ? b.y : a.y) - a.y) * m),
    s: far ? far * 2 * Math.tan((R3_FOV * Math.PI) / 360) : shotMix(d.s, q, 1.4) * hgt,
    yaw,
    tilt: shotMix(d.tilt, q, 6),
    ox: shotMix(d.ox, q, 0)
  };
}
/** The shot an entrance is on: pure, so it can be tested without a picture. */
function cineShot(c) {
  const e = cineBoss(),
    p = PL.find(q => !q.out && q.state !== 'dead') || PL[0];
  if (!e || !p) return null;
  const list = CINE[e.kind];
  if (!list) return null;
  const hgt = 60 * ((e.d && e.d.scale) || 1),
    t = CINE_LEN - c.wait;
  if (c.wait > 0) {
    if (t < CINE_REVEAL) return shotPose(list[0], t / CINE_REVEAL, e, p, hgt);
    if (t < CINE_REVEAL + CINE_DETAIL) return shotPose(list[1], (t - CINE_REVEAL) / CINE_DETAIL, e, p, hgt);
    return shotPose(list[2], (t - CINE_REVEAL - CINE_DETAIL) / INTRO_LEN, e, p, hgt);
  }
  const L = c.lines[c.i];
  if (L && L.who === 'p') return shotPose(CINE_TALK.p, c.t / 170, e, p, 60);
  // the crane has no face to cut to: stay on its hook
  return shotPose(e.d.crane ? list[2] : CINE_TALK.boss, e.d.crane ? 1 : c.t / 170, e, p, hgt);
}
/** One step of an entrance: cuts have a sound, and the boss squares up as the name lands. */
function cineTick(c) {
  const e = cineBoss(),
    t = CINE_LEN - c.wait;
  if (t === 1 || t === CINE_REVEAL) sfx.whiff();
  if (!e || !r3Puppeted(e)) return;
  const h = t - CINE_REVEAL - CINE_DETAIL;
  if (h === 10) {
    c.pose = e.state;
    setS(e, 'windup');
  } else if (c.pose && h > 58) cineRest(c);
  else if (c.pose && e.t < 13) e.t++;
}
/** Put the boss back as the fight left them, however the scene ended. */
function cineRest(c) {
  if (!c || !c.pose) return;
  const e = cineBoss();
  if (e && e.state === 'windup') setS(e, c.pose);
  c.pose = null;
}
/** The shot that's up right now, or null. */
function shotNow() {
  if (G.ending) return endingShot();
  if (G.cut && G.cut.cine && G.mode === 'play') return cineShot(G.cut);
  return null;
}
/** Is the camera off on a set piece? The HUD, health bars and touch buttons step aside while it is. */
const shotOn = () => !!(G.ending || (G.cut && G.cut.cine && G.mode === 'play' && R3.on));
/* ---------- the camera ---------- */
const SHOT = { at: 0, key: '', pos: null, look: null, oy: 0, z: 1 };
function shotCam(s) {
  const cam = R3.cam,
    a = W / VH,
    // on a tall screen the picture is narrow: stand further back so they still fit across it
    see = Math.max(s.s * 1.12, (s.s * 0.82) / a),
    d = see / (2 * Math.tan((R3_FOV * Math.PI) / 360)),
    yaw = (s.yaw * Math.PI) / 180,
    tilt = (s.tilt * Math.PI) / 180;
  cam.aspect = a;
  cam.zoom = 1;
  cam.position.set(
    s.x + d * Math.sin(yaw) * Math.cos(tilt),
    Math.max(5, s.y + d * Math.sin(tilt)),
    s.z + d * Math.cos(yaw) * Math.cos(tilt)
  );
  cam.lookAt(s.x, s.y, s.z);
  // centred between the bars, not on the screen
  const [top, low] = G.cut ? shotBars() : [0, 0];
  cam.setViewOffset(W, VH, a > 1.2 ? -s.ox * W : 0, (low - top) / 2, W, VH);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  R3.k = Math.max(0.3, Math.cos(tilt));
  if (!SHOT.pos) {
    SHOT.pos = cam.position.clone();
    SHOT.look = cam.quaternion.clone();
  }
  SHOT.pos.copy(cam.position);
  SHOT.look.copy(cam.quaternion);
  SHOT.at = performance.now();
  SHOT.key = R3.key;
}
/** A key light for the faces: the street's own light is made for a camera far above it. */
function shotLight() {
  const on = shotOn() && R3.on,
    f = R3.fill;
  if (!f) return;
  if (R3.fillK === undefined || R3.fillOf !== f) {
    R3.fillOf = f;
    R3.fillK = f.intensity;
  }
  f.intensity = R3.fillK * (on ? 2.1 : 1);
  if (!on) return;
  const p = R3.cam.position,
    t = f.target.position;
  f.position.set(p.x + (t.x - p.x) * 0.1, p.y + 130, p.z + 60);
}
/** Just after a scene: glide from its last frame back to where the fight camera already is. */
function shotReturn(offY) {
  if (!SHOT.pos || SHOT.key !== R3.key || RM) return;
  const k = (performance.now() - SHOT.at) / 420;
  if (k >= 1) return;
  const cam = R3.cam,
    q = shotEase(Math.max(0, k));
  cam.position.lerpVectors(SHOT.pos, cam.position, q);
  cam.quaternion.slerpQuaternions(SHOT.look, cam.quaternion, q);
  cam.zoom = 1 + (cam.zoom - 1) * q;
  cam.setViewOffset(W, VH, 0, offY * q, W, VH);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
/* ---------- on the glass ---------- */
/** Subtitle size: 13 on the game's own scale, but never under about 14 real pixels on a phone. */
const subPx = () => Math.round(Math.max(13, (14 * W) / (window.innerWidth || W)));
/** Letterbox bars across the whole view, [top, bottom]. One is deep enough to carry what's being said, so words
 * never cover the face the camera came in for; the picture is framed in what's left (shotCam). It's the lower
 * one in 3D; the flat view's street runs along the bottom, so there it's the upper one. */
const shotBars = () => {
  const thin = Math.round(clamp(VH * 0.075, 18, 40)),
    talk = G.cut && !(G.cut.wait > 0), // no words yet, no room for them
    deep = talk ? Math.round(Math.max(thin, subPx() * (W / VH < 1 ? 6 : 4.6))) : thin;
  return R3.on ? [thin, deep] : [deep, thin];
};
function drawShotBars() {
  const [top, low] = shotBars();
  ctx.fillStyle = '#07050b';
  ctx.fillRect(0, 0, W, top);
  ctx.fillRect(0, VH - low, W, low);
  ctx.font = Math.round(subPx() * 0.8) + 'px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#8f86a8';
  ctx.textAlign = 'right';
  // clear of the pause button on a touch screen
  ctx.fillText(cutHint(), W - (isTouch() && R3.on ? 64 : 12), R3.on ? top - 8 : VH - 6);
}
function drawSubtitle(who, s, col, t) {
  const [top, low] = shotBars(),
    px = subPx(),
    lh = Math.round(px * 1.24),
    lines = wrapTip(s, (Math.min(W - 40, px * 37) * 11) / px), // (it measures at 11 px)
    mid = R3.on ? VH - low / 2 : top / 2,
    y = mid - (lines.length * lh) / 2 + 2;
  ctx.globalAlpha = RM ? 1 : Math.min(1, t / 8);
  txt(who.toUpperCase(), W / 2, y, px, col, 'center');
  ctx.font = px + 'px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#efe9ff';
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + (i + 1) * lh));
  ctx.globalAlpha = 1;
}
/** Everything on the glass during a set piece. */
function drawShotGlass() {
  const c = G.cut,
    L = c && c.lines[c.i];
  if (!c || !L) return;
  drawShotBars();
  if (c.wait > 0) drawIntro();
  else {
    const e = cineBoss(),
      boss = L.who === 'boss';
    drawSubtitle(
      boss ? (e && (e.name || e.d.name)) || '' : L.who === 'comms' ? 'Juno' : (PL[0] && PL[0].name) || '',
      L.s,
      boss ? '#ff3d4a' : L.who === 'comms' ? '#ff3d8b' : '#ffc63d',
      c.t
    );
  }
}
