/* Cyber City Tactics · src/js/render/r3street.js
 * What makes a 3D street fight read and feel like one. Nothing here changes the game: it only looks at it.
 *   fight camera  moves in on the runners and the foes near them, and back out as the fight spreads, so
 *                 fighters fill the frame. Runners always stay in view; Settings → Camera: Wide turns it off
 *   team light    an edge light in each side's colour (a runner's own accent, red-orange for foes, gold for
 *                 bosses) and a little lift, so dark coats never melt into a dark road
 *   wet road      the street mirrored in the road: the scene drawn once more from below at half size, and
 *                 blurred by how rough each patch of asphalt is. Only on devices with room to spare
 *   dressing      parked cars, awnings, pipes, fire escapes, cables, light falling from the lamps, and
 *                 onlookers on the pavement who film the fight, back away from it and run from explosions
 *   debris        crates, drums and bins burst into pieces, and a heavy blow kicks chips off the road
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/* ---------- the fight camera ---------- */
const R3_ZOOM_MAX = 1.5, // as close as it gets
  R3_ZOOM_ROOM = 74; // street kept clear either side of the fight
/** Where the fight camera wants to be: how far in, and how far off the view's centre. Pure: tested headless. */
function r3FightWant() {
  const out = { z: 1, px: 0 },
    P = PL.filter(p => !p.out && p.state !== 'dead' && !p.drone);
  if (G.mode === 'title') {
    // the title's fight, framed close and off to the side of the menu
    const at = demoAt();
    out.z = demoZoom();
    out.px = (at - 0.5) * W * (1 - 1 / out.z);
    return out;
  }
  if (RM || prefs.cam === 'wide' || !P.length) return out;
  if (G.den || G.drive || G.stealth || G.park || G.training || (G.flight && !G.flight.roof)) return out;
  let lo = Infinity,
    hi = -Infinity,
    max = R3_ZOOM_MAX,
    foes = 0;
  for (const p of P) {
    lo = Math.min(lo, p.x);
    hi = Math.max(hi, p.x);
  }
  const lo0 = lo,
    hi0 = hi;
  for (const e of G.ents) {
    if (e.team !== 1 || e.state === 'dead' || (e.d && e.d.passive)) continue;
    if (e.x < G.camX - 8 || e.x > G.camX + W + 8) continue;
    foes++;
    // something big or up in the air needs headroom
    if (e.big || e.air || (e.d && (e.d.dragon || e.d.mech || e.d.crane))) max = Math.min(max, 1.15);
    const far = Math.max(lo0 - e.x, e.x - hi0, 0);
    // whoever is close, whoever runs the fight, and whoever is about to shoot stays in the picture
    if (far < 200 || (e.d && e.d.boss) || e.state === 'shoot' || e.state === 'cast') {
      lo = Math.min(lo, e.x);
      hi = Math.max(hi, e.x);
    }
  }
  // nobody to fight: a little closer than before on a district's street, the full view in the open Sprawl
  if (!foes) max = G.world && !G.dun ? 1 : 1.12;
  out.z = clamp(W / (hi - lo + 2 * R3_ZOOM_ROOM), 1, max);
  const slack = (W / 2) * (1 - 1 / out.z);
  out.px = clamp((lo + hi) / 2 - (G.camX + W / 2), -slack, slack);
  // a runner by the edge of the street is never cut off
  const half = W / 2 / out.z - 16,
    mid = G.camX + W / 2;
  out.px = clamp(out.px, hi0 - half - mid, Math.max(hi0 - half - mid, lo0 + half - mid));
  out.px = clamp(out.px, -slack, slack);
  return out;
}
/** The fight camera this frame, eased by the clock so it moves the same at 30 and 144 frames a second. */
function r3FightCam() {
  const F = R3.fight || (R3.fight = { z: 1, px: 0, at: 0, key: '' }),
    w = r3FightWant(),
    now = performance.now(),
    dt = Math.min(0.1, Math.max(0, (now - F.at) / 1000));
  F.at = now;
  if (F.key !== R3.key || RM) {
    // a new place starts framed, not gliding in from the last one
    F.key = R3.key;
    F.z = w.z;
    F.px = w.px;
    return F;
  }
  const ease = r => 1 - Math.exp(-r * dt);
  F.z += (w.z - F.z) * ease(w.z > F.z ? 1.8 : 4.5); // in slowly, out quickly
  F.px += (w.px - F.px) * ease(3.2);
  return F;
}
/** Where a world point is on the view, for the words and bubbles the HUD hangs over it. In 2D this is the
 * plain camera offset; in 3D it goes through the camera, so they stay put as it moves in. */
const R3VP = { x: 0, y: 0, s: 1 };
function viewX(x, y) {
  return R3.on ? r3Proj(x, 0, y === undefined ? R3_MIDY : y, R3VP).x : x - G.camX;
}
function viewY(x, y, z) {
  return R3.on ? r3Proj(x, z || 0, y, R3VP).y - BAND : y - (z || 0);
}
/* ---------- team light ---------- */
function r3TeamCol(e) {
  if (e.kind === 'player') return (e.pal && e.pal.acc) || '#45d2ff';
  if (e.extra) return '#4d5a78'; // the ending's cast
  if (e.team !== 1) return '#7dffb0';
  if (e.elite && ELITES[e.elite]) return ELITES[e.elite].col;
  return e.d && e.d.boss ? '#ffc63d' : '#ff5a34';
}
/** Give one figure its own edge light. Its materials share a shader and differ only in this colour. */
function r3TeamLight(o, e) {
  const c = r3TeamCol(e);
  if (o.teamCol === c) return;
  o.teamCol = c;
  if (!o.rim) {
    o.rim = { value: new THREE.Color() };
    o.root.traverse(m => {
      for (const x of [].concat(m.material || [])) if (x.onBeforeCompile === r3Rim) x.userData.rim = o.rim;
    });
  }
  o.rim.value.set(c);
}
/* ---------- the wet road ---------- */
const R3_MIRROR = {
  uMir: { value: null },
  uMirK: { value: 0 },
  uMirRes: { value: null },
  uMirT: { value: 0 }
};
/** Teach a road material to show the mirrored street. */
function r3WetRoad(mat) {
  if (!R3_MIRROR.uMirRes.value) R3_MIRROR.uMirRes.value = new THREE.Vector2(1, 1);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, R3_MIRROR);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMir; uniform float uMirK; uniform vec2 uMirRes; uniform float uMirT;`
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uMirK > 0.0) {
          // the mirrored picture is drawn from below, which flips it left to right
          vec2 q = gl_FragCoord.xy / uMirRes; q.x = 1.0 - q.x;
          float gloss = smoothstep(0.62, 0.06, roughnessFactor);
          float jag = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5;
          // rain shivers in the puddles; rough asphalt smears the light toward the viewer
          float wob = sin(q.y * 83.0 - uMirT * 2.3 + sin(q.x * 31.0) * 2.0) + 0.6 * sin(q.y * 171.0 + uMirT * 3.7 + q.x * 60.0);
          q.x += wob * 0.0008 * (0.3 + gloss);
          float sp = mix(0.034, 0.003, gloss);
          vec3 m = vec3(0.0);
          for (int i = 0; i < 9; i++) {
            float k = (float(i) + 0.5 + jag) / 9.0 - 0.5;
            m += min(texture2D(uMir, q + vec2(0.0, k * sp * 2.2)).rgb, vec3(1.5));
          }
          outgoingLight += (m / 9.0) * uMirK * mix(0.24, 0.8, gloss);
        }
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'wetroad';
  return mat;
}
/** Draw the street from under the road into a half-size picture. Runs before the frame itself. */
function r3Mirror() {
  const T = THREE,
    F = R3,
    road = F.road,
    // the mirror costs about as much as the scene again: only at full quality, and only while the road is wet
    // and not before the place's first normal frame, which makes the shadow map this picture reads
    shade = !F.r.shadowMap.enabled || !F.moonLight.castShadow || !!F.moonLight.shadow.map,
    want = !!road && gfxTier() === 0 && !prefs.contrast && F.wetNow && shade;
  R3_MIRROR.uMirK.value = want ? 1 : 0;
  R3_MIRROR.uMirT.value = G.t * 0.05;
  if (F.refl) F.refl.material.opacity = want ? 0.22 : 0.55; // the painted streaks step back for the real thing
  if (!want) return;
  const w = Math.max(2, F.gw >> 1),
    h = Math.max(2, F.gh >> 1);
  if (!F.mirRT) F.mirRT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType });
  if (F.mirRT.width !== w || F.mirRT.height !== h) F.mirRT.setSize(w, h);
  R3_MIRROR.uMir.value = F.mirRT.texture;
  R3_MIRROR.uMirRes.value.set(F.gw, F.gh);
  const c = F.cam,
    m = F.mirCam || (F.mirCam = new T.PerspectiveCamera()),
    at = F.mirAt || (F.mirAt = new T.Vector3());
  c.getWorldDirection(at);
  m.position.set(c.position.x, -c.position.y, c.position.z);
  m.up.set(0, -1, 0);
  m.lookAt(m.position.x + at.x, m.position.y - at.y, m.position.z + at.z);
  m.updateMatrixWorld();
  m.projectionMatrix.copy(c.projectionMatrix);
  m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
  // what lies on the road, and what falls in front of it, isn't in the mirror
  const hide = [road, F.dashes, F.refl, F.rain, F.moon, F.shafts, F.pools, F.city && F.city.snow];
  const was = hide.map(o => !!o && o.visible);
  for (const o of hide) if (o) o.visible = false;
  const auto = F.r.shadowMap.autoUpdate;
  F.r.shadowMap.autoUpdate = false;
  F.r.setRenderTarget(F.mirRT);
  F.r.clear();
  F.r.render(F.scene, m);
  F.r.setRenderTarget(null);
  F.r.shadowMap.autoUpdate = auto;
  hide.forEach((o, i) => {
    if (o) o.visible = was[i];
  });
}
/* ---------- the street's dressing ---------- */
// many copies of one shape in one draw call: [x, y, z, sx, sy, sz, colour, rotation x, rotation z]
function r3Many(W3, geo, mat, list, shadow) {
  if (!list.length) return null;
  const T = THREE,
    im = new T.InstancedMesh(geo, mat, list.length),
    M = new T.Matrix4(),
    p = new T.Vector3(),
    q = new T.Quaternion(),
    q2 = new T.Quaternion(),
    s = new T.Vector3(),
    c = new T.Color(),
    X = new T.Vector3(1, 0, 0),
    Z = new T.Vector3(0, 0, 1);
  list.forEach((o, i) => {
    q.setFromAxisAngle(X, o[7] || 0).multiply(q2.setFromAxisAngle(Z, o[8] || 0));
    M.compose(p.set(o[0], o[1], o[2]), q, s.set(o[3], o[4], o[5]));
    im.setMatrixAt(i, M);
    im.setColorAt(i, c.set(o[6]));
  });
  im.castShadow = !!shadow;
  im.computeBoundingSphere();
  W3.add(im);
  return im;
}
const r3Tint = (c, k) => new THREE.Color(c).multiplyScalar(k);
/** Lamplight you can see: a soft cone under every lamp and the pool it makes on the ground. */
function r3Shafts(W3, spots, h, k) {
  const T = THREE;
  R3.shafts = R3.pools = null;
  if (!spots.length) return;
  const cone = new T.CylinderGeometry(0.1, 1, 1, 18, 1, true).translate(0, -0.5, 0),
    mat = new T.ShaderMaterial({
      vertexShader: `varying float vK; varying vec3 vC; varying vec3 vN; varying vec3 vV;
        void main() { vK = -position.y; vC = instanceColor;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(normal.x, 0.0, normal.z)); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uK; varying float vK; varying vec3 vC; varying vec3 vN; varying vec3 vV;
        void main() { float e = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
          gl_FragColor = vec4(vC * e * pow(clamp(1.0 - vK, 0.0, 1.0), 1.4) * uK, 1.0); }`,
      uniforms: { uK: { value: k } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      toneMapped: false
    });
  R3.shafts = r3Many(
    W3,
    cone,
    mat,
    spots.map(s => [s.x, s.y, s.z, 46, s.y || h, 23, s.col]) // shallow, so it never cuts into the shopfronts
  );
  R3.pools = r3Many(
    W3,
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: R3.glowTex,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      opacity: 0.3
    }),
    spots.map(s => [s.x, 3.4, s.z + 16, 150, 1, 120, s.col])
  );
}
/** Everything that makes a row of boxes a street. `front` is the shopfront row, `fixed` true where the game
 * puts real doors (the Sprawl, the Den): nothing is parked in front of those. */
function r3Dress(W3, S, front, len, r, fixed) {
  const T = THREE,
    F = R3,
    rr = (a, b) => a + r() * (b - a),
    box = new T.BoxGeometry(1, 1, 1),
    tube = new T.CylinderGeometry(1, 1, 1, 6),
    solid = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, metalness: 0.25 }),
    paint = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.55 }),
    lit = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    cols = S.signs && S.signs.length ? S.signs.map(s => s[1]) : [S.win],
    metal = r3Tint(S.near, 1.5),
    dark = r3Tint(S.near, 0.8);
  F.dress = null;
  const boxes = [],
    tubes = [],
    glows = [],
    olds = {},
    // a painted model stands here (r3herd.js). Returns lists for the simple shape shown until that model has loaded
    stand = (name, x, y, z, turn, size, col) => {
      F.still.push({ name, x, y, z, turn, size, col });
      const none = { boxes: [], tubes: [], glows: [], body: [] };
      return R3M.got[name] ? none : olds[name] || (olds[name] = none);
    };
  const cableY = [];
  for (const b of front) {
    if (b.fixed) continue;
    const z = b.z;
    // air conditioners, some dripping light from a status lamp
    for (let k = Math.floor(rr(0, 4)); k > 0; k--) {
      const x = b.x + rr(10, b.w - 10),
        y = rr(48, Math.max(50, b.h - 14));
      boxes.push([x, y, z + 3, 10, 8, 7, metal]);
      boxes.push([x, y, z + 6.8, 7, 5.5, 0.6, dark]);
      if (r() < 0.4)
        glows.push([x + 4, y + 2.6, z + 7, 0.9, 0.9, 0.9, r3Tint(r() < 0.5 ? '#ff3d4a' : '#7dffb0', 2)]);
    }
    // drainpipes and cable runs
    for (let k = Math.floor(rr(0, 3)); k > 0; k--) {
      const x = b.x + (r() < 0.5 ? rr(2, 6) : b.w - rr(2, 6)),
        h = rr(b.h * 0.5, b.h);
      tubes.push([x, h / 2, z + 1.6, 1.1, h, 1.1, metal]);
    }
    // a fire escape: landings, rails and the ladders between them
    if (b.w > 78 && b.h > 110 && r() < 0.55) {
      const x = b.x + rr(24, b.w - 24),
        n = Math.floor((b.h - 50) / 34);
      for (let i = 0; i < n; i++) {
        const y = 46 + i * 34;
        boxes.push([x, y, z + 6, 34, 1.2, 12, metal]);
        boxes.push([x, y + 9, z + 11.6, 34, 0.9, 0.9, metal]);
        for (const q of [-17, -8.5, 0, 8.5, 17]) boxes.push([x + q, y + 4.5, z + 11.6, 0.8, 9, 0.8, metal]);
        if (i < n - 1) boxes.push([x, y + 17, z + 7, 1.4, 41, 3, metal, 0, i % 2 ? 0.62 : -0.62]);
      }
    }
    // an awning with a lit edge over the shopfront
    if (r() < 0.5 && !S.tunnel) {
      const w = rr(26, Math.min(54, b.w - 8)),
        x = b.x + rr(w / 2 + 3, b.w - w / 2 - 3),
        col = cols[Math.floor(r() * cols.length)];
      boxes.push([x, 31, z + 8, w, 1.4, 18, r3Tint(col, 0.34), 0.3]);
      glows.push([x, 28.3, z + 16.6, w, 1, 0.8, r3Tint(col, 1.7)]);
    }
    cableY.push([b.x + b.w / 2, Math.min(b.h - 6, rr(92, 150)), z + 2]);
  }
  // cars parked half on the pavement, and the usual clutter
  if (!fixed && !S.tunnel && !S.matrix) {
    for (let x = rr(40, 160); x < len - 260; x += rr(210, 430)) {
      const c = r3Tint(
          ['#7a2440', '#23496e', '#5a5f70', '#6e5a24', '#2f5a4a', '#3a2f66'][Math.floor(r() * 6)],
          1
        ),
        z = -17,
        van = r() < 0.14,
        L = van ? 62 : 56,
        tail = r() < 0.5 ? 1 : -1,
        { body, tubes, glows } = stand(
          van ? 'van' : 'car',
          x,
          1.5,
          z,
          tail > 0 ? Math.PI : 0,
          1,
          van ? null : c
        );
      body.push([x, 9.5, z, L, 8, 24, c], [x, 7, z, L + 3, 3, 22, dark]);
      if (van) body.push([x - tail * 5, 21, z, L - 16, 15, 22, c]);
      else
        body.push([x - tail * 3, 16.5, z, 27, 7.5, 20, '#10131c'], [x - tail * 3, 20.6, z, 23, 1.2, 19, c]);
      for (const q of [-0.32, 0.32]) {
        tubes.push([x + q * L, 6.4, z + 11.6, 5, 2.4, 5, '#0d0c12', Math.PI / 2]);
        glows.push([x + q * L, 6.4, z + 13, 2.4, 2.4, 0.5, r3Tint(cols[0], 0.7)]);
      }
      glows.push([x + tail * (L / 2 + 0.6), 10.5, z, 0.8, 1.6, 21, r3Tint('#ff2f45', 1.6)]);
      glows.push([x - tail * (L / 2 + 0.6), 9.5, z, 0.8, 1.6, 19, r3Tint('#cfe9ff', 1.3)]);
    }
  }
  if (!S.matrix)
    for (let x = rr(0, 60); x < len; x += rr(60, 170)) {
      const z = fixed ? rr(-29, -26) : rr(-27, -20),
        k = r();
      if (F.still.some(o => (o.name === 'car' || o.name === 'van') && Math.abs(o.x - x) < 64)) continue;
      if (k < 0.35) {
        const { boxes } = stand('dumpster', x, 3, z, rr(-0.1, 0.1));
        boxes.push(
          [x, 9, z, 13, 12, 9, r3Tint('#3a4a42', 0.9)],
          [x, 15.6, z, 14, 1.4, 10, r3Tint('#2a362f', 0.9)]
        );
      } else if (k < 0.6) {
        // crates: two side by side and one on top
        for (let i = 0; i < 3; i++) {
          const dx = i < 2 ? (i ? 7 : -7) : rr(-3, 3),
            { boxes } = stand('crate', x + dx, i < 2 ? 3 : 14, z + rr(-1, 1), rr(-0.3, 0.3), 0.78);
          boxes.push([x + rr(-7, 7), 5.5 + i * 3, z + rr(-2, 2), 9, 5, 7, r3Tint('#5a4630', rr(0.7, 1.1))]);
        }
      } else if (k < 0.75) {
        const { tubes } = stand('hydrant', x, 3, z, 0);
        tubes.push([x, 6.5, z, 2.2, 8, 2.2, '#8a2a24'], [x, 11.4, z, 2.8, 1.6, 2.8, '#a8382f']);
      } else if (k < 0.88 && !S.tunnel) {
        // a payphone or a news terminal
        const { boxes, glows } = stand('kiosk', x, 3, z, rr(-0.35, 0.35));
        boxes.push([x, 14, z, 10, 23, 8, metal]);
        glows.push([x, 18, z + 4.2, 7, 7, 0.5, r3Tint(cols[Math.floor(r() * cols.length)], 1.2)]);
      }
    }
  for (const name in olds) {
    const g = new T.Group(),
      o = olds[name];
    W3.add(g);
    F.olds.push({ name, g });
    r3Many(g, box, solid, o.boxes, false);
    r3Many(g, tube, solid, o.tubes, false);
    r3Many(g, box, paint, o.body, true);
    r3Many(g, box, lit, o.glows, false);
  }
  r3Many(W3, box, solid, boxes, false);
  r3Many(W3, tube, solid, tubes, false);
  r3Many(W3, box, lit, glows, false);
  // cables sagging from building to building
  if (cableY.length > 3) {
    const pts = [];
    for (let i = 0; i + 1 < cableY.length; i++)
      for (let c = 0; c < 2; c++) {
        const a = cableY[i],
          b = cableY[Math.min(cableY.length - 1, i + 1 + Math.floor(r() * 2))],
          sag = rr(12, 30),
          za = rr(2, 34),
          N = 9;
        for (let k = 0; k < N; k++)
          for (const u of [k / N, (k + 1) / N])
            pts.push(
              a[0] + (b[0] - a[0]) * u,
              a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u),
              a[2] + (b[2] - a[2]) * u + za * 4 * u * (1 - u)
            );
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    W3.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#07060b' })));
  }
  if (!fixed && !S.tunnel && !S.matrix) r3Crowd(W3, len, r);
}
/* ---------- onlookers ---------- */
// how much pavement a thing takes up, either side of its middle
const R3_GIRTH = { car: 45, van: 50, dumpster: 25, crate: 15, kiosk: 13, hydrant: 11 },
  R3_DYES = ['#b8443c', '#3f7fb0', '#4f9a6a', '#8a5ab0', '#c98a3a', '#c9c4d6', '#d0588a'],
  R3_COATS = ['#4a4458', '#3d4a5c', '#5a4a44', '#46523f', '#54405a', '#5c5648'];
function r3Crowd(W3, len, r) {
  const T = THREE,
    F = R3,
    list = [];
  for (let x = 60; x < len - 200; x += 34 + r() * 120)
    list.push({
      x,
      x0: x,
      z: -24 + r() * 13,
      h: 0.86 + r() * 0.22,
      ph: r() * 100,
      film: r() < 0.4,
      face: r() < 0.5 ? -1 : 1,
      who: R3_LOOKERS[Math.floor(r() * 4)],
      col: r() < 0.55 ? R3_DYES[Math.floor(r() * R3_DYES.length)] : null,
      walk: 0,
      v: 0,
      fear: 0
    });
  // no two of a kind side by side
  list.forEach((o, i) => {
    if (i && o.who === list[i - 1].who) o.who = R3_LOOKERS[(R3_LOOKERS.indexOf(o.who) + 1) % 4];
  });
  // nobody stands inside a parked car or a dumpster
  for (const o of list)
    for (let k = 0; k < 3; k++)
      for (const q of F.still) {
        const gap = R3_GIRTH[q.name] - Math.abs(o.x - q.x);
        if (gap > 0) o.x0 = o.x += o.x < q.x ? -gap : gap;
      }
  const n = list.length,
    mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true }),
    mk = (geo, m) => {
      const im = new T.InstancedMesh(geo, m || mat, n);
      im.frustumCulled = false;
      W3.add(im);
      return im;
    };
  F.crowd = {
    list,
    t: -1,
    leg: mk(new T.BoxGeometry(7, 17, 5).translate(0, 8.5, 0)),
    body: mk(new T.CylinderGeometry(5.6, 4.4, 18, 6).translate(0, 25, 0)),
    head: mk(new T.IcosahedronGeometry(4.3, 1).translate(0, 38, 0)),
    // a phone held up, its screen lit
    phone: mk(
      new T.BoxGeometry(2.6, 4.4, 0.8),
      new T.MeshBasicMaterial({ color: new T.Color(1, 1.35, 1.75), toneMapped: false })
    )
  };
  const c = new T.Color();
  list.forEach((p, i) => {
    F.crowd.body.setColorAt(i, c.set(R3_COATS[i % R3_COATS.length]));
    F.crowd.leg.setColorAt(i, c.set('#24222c'));
    F.crowd.head.setColorAt(i, c.set(['#8a6250', '#b58a6c', '#5e4234', '#c79f85'][(i * 7) % 4]));
  });
}
const R3HP = {}; // where the simple shape holds its phone
function r3UpdateCrowd() {
  const C = R3.crowd;
  if (!C) return;
  const steps = C.t < 0 ? 1 : clamp(G.t - C.t, 0, 4); // drawn again without a step passing: nobody moves
  C.t = G.t;
  const T = THREE,
    F = R3,
    M = F.mtx || (F.mtx = new T.Matrix4()),
    q = F.tmpQ,
    p = F.a,
    s = F.b,
    boom = G.shake > 7.5 || G.flash > 0.25,
    near = G.ents.filter(e => e.state !== 'dead' && e.y < FY0 + 34),
    painted = r3LookersIn();
  for (const k of ['leg', 'body', 'head']) C[k].visible = !painted;
  C.list.forEach((o, i) => {
    const seen = Math.abs(o.x - G.camX - W / 2) < W * 0.75;
    if (seen) {
      // a fight right in front of them, or a blast: they give ground, then drift back
      const threat = near.find(e => Math.abs(e.x - o.x) < 34);
      if (boom && Math.abs(o.x - G.camX - W / 2) < W * 0.6) o.fear = 160;
      else if (threat) o.fear = Math.max(o.fear, 45);
      if (threat) o.face = threat.x > o.x ? 1 : -1;
      const run = o.fear > 60,
        want =
          o.fear > 0
            ? (threat ? -Math.sign(threat.x - o.x || 1) : o.x < G.camX + W / 2 ? -1 : 1) * (run ? 2.1 : 0.9)
            : clamp((o.x0 - o.x) * 0.02, -0.5, 0.5);
      o.v += (want - o.v) * 0.12;
      if (Math.abs(o.v) > 0.05) o.x += o.v * steps;
      o.fear = Math.max(0, o.fear - steps);
    }
    const moving = Math.abs(o.v) > 0.15,
      dir = moving ? Math.sign(o.v) : o.face,
      bob = RM
        ? 0
        : moving
          ? Math.abs(Math.sin(G.t * 0.24 + o.ph)) * 1.8
          : Math.sin(G.t * 0.05 + o.ph) * 0.35,
      crouch = o.fear > 0 && !moving ? 0.88 : 1;
    const film = o.film && !moving && o.fear <= 0;
    if (painted) {
      o.walk += Math.abs(o.v) * steps * 0.13;
      if (Math.abs(o.x - G.camX - W / 2) > W * 1.1) return;
      // they face the street, half turned toward whatever is going on
      const turn = moving ? (dir > 0 ? -0.3 : 0.3 - Math.PI) : dir * 0.45 - Math.PI / 2,
        run = Math.abs(o.v) > 1.2,
        up = film ? 1.6 : 0,
        hands = run ? 0.5 : crouch < 1 ? 1.5 : Math.sin(G.t * 0.04 + o.ph) * 0.06;
      r3Put(
        o.who,
        o.x,
        3 + bob * 0.6,
        o.z,
        turn,
        o.h,
        o.col,
        [moving ? Math.sin(o.walk * 2.2) * (run ? 0.75 : 0.45) : 0, up || hands, 0, hands],
        0,
        crouch,
        true
      );
      if (film) {
        r3LookerHand(o.who, o.x, 3 + bob * 0.6, o.z, turn, o.h, up, p);
        p.y += 2.4;
        M.compose(p, q.setFromAxisAngle(F.up, turn + Math.PI / 2), s.set(1, 1, 1));
      } else M.makeScale(0, 0, 0);
      C.phone.setMatrixAt(i, M);
      return;
    }
    q.setFromAxisAngle(F.up, moving ? (dir > 0 ? 1.2 : -1.2) : dir * 0.45);
    M.compose(p.set(o.x, 3 + bob, o.z), q, s.set(o.h, o.h * crouch, o.h));
    C.leg.setMatrixAt(i, M);
    C.body.setMatrixAt(i, M);
    C.head.setMatrixAt(i, M);
    if (film) M.multiply(R3HP.m || (R3HP.m = new T.Matrix4().makeTranslation(5, 33, 5)));
    else M.makeScale(0, 0, 0);
    C.phone.setMatrixAt(i, M);
  });
  for (const k of ['leg', 'body', 'head', 'phone']) C[k].instanceMatrix.needsUpdate = true;
}
/* ---------- debris ---------- */
const R3_CHUNKS = 180,
  R3_BITS = {
    crate: { n: 14, cols: ['#7a5a34', '#a07a4a', '#5c4326'], s: [3, 9] },
    drum: { n: 12, cols: ['#b8322e', '#7e211f', '#ffc63d'], s: [3, 7] },
    can: { n: 10, cols: ['#5d6680', '#8a93a6', '#3f4658'], s: [2, 6] },
    vend: { n: 20, cols: ['#45d2ff', '#ff3d8b', '#2a3148', '#cfe9ff'], s: [3, 9] },
    road: { n: 7, cols: ['#3a3342', '#544b60', '#28232f'], s: [1.2, 3.2] }
  };
function r3InitChunks() {
  const T = THREE,
    im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), r3Mat('#ffffff', 0.7), R3_CHUNKS);
  im.frustumCulled = false;
  im.castShadow = true;
  im.count = 0;
  im.setColorAt(0, new T.Color('#ffffff'));
  R3.figs.add(im);
  R3.chunks = { im, list: [], t: 0, props: new Map(), dead: new WeakSet(), punch: 0 };
}
/** Burst something into tumbling pieces at a world spot. */
function r3Burst(kind, x, z, y, dir) {
  const C = R3.chunks,
    b = R3_BITS[kind] || R3_BITS.crate;
  if (!C || lowFx()) return;
  for (let i = 0; i < b.n; i++) {
    const s = b.s[0] + Math.random() * (b.s[1] - b.s[0]);
    if (C.list.length >= R3_CHUNKS) C.list.shift();
    C.list.push({
      x: x + (Math.random() - 0.5) * 12,
      y: z + 2 + Math.random() * 12,
      z: zOf(y) + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 3.4 + (dir || 0) * 1.6,
      vy: 1.6 + Math.random() * (kind === 'road' ? 2 : 3.2),
      vz: (Math.random() - 0.3) * 2.6,
      a: Math.random() * 6,
      b: Math.random() * 6,
      va: (Math.random() - 0.5) * 0.5,
      s: [s, s * (0.3 + Math.random() * 0.5), s * (0.5 + Math.random() * 0.6)],
      c: b.cols[Math.floor(Math.random() * b.cols.length)],
      life: 90 + Math.random() * 60
    });
  }
}
function r3UpdateChunks() {
  if (!R3.chunks) r3InitChunks();
  const F = R3,
    C = F.chunks,
    steps = clamp(G.t - C.t, 0, 4);
  C.t = G.t;
  if (C.key !== F.key) {
    // a new place: nothing carries over
    C.key = F.key;
    C.list.length = 0;
    C.props.clear();
  }
  // a prop that has gone and isn't in anyone's hands was broken: whatever broke it, on either end of an
  // online game, so nothing in the simulation has to say so
  const now = new Set(G.props.filter(o => R3_BITS[o.kind]));
  for (const p of G.projs) if (p.k === 'prop') now.add(p);
  for (const o of now)
    C.props.set(o, [o.kind || (o.prop && o.prop.kind) || 'crate', o.x, o.z || 0, o.y, o.vx || 0]);
  for (const [o, v] of C.props)
    if (!now.has(o)) {
      C.props.delete(o);
      const held = G.ents.some(e => e.holding && Math.abs(e.x - v[1]) < 50),
        thrown = [...now].some(p => p.k === 'prop' && Math.abs(p.x - v[1]) < 60);
      if (!held && !thrown && Math.abs(v[1] - G.camX - W / 2) < W)
        r3Burst(v[0], v[1], v[2], v[3], Math.sign(v[4]));
    }
  // a smashed vending machine is a creature to the game, not a prop
  for (const e of G.ents)
    if (e.kind === 'vend' && e.state === 'dead' && !C.dead.has(e)) {
      C.dead.add(e);
      r3Burst('vend', e.x, 8, e.y, 0);
    }
  // a heavy blow that has just landed knocks chips off the road
  const punch = G.punch || 0;
  if (punch >= 0.5 && punch > C.punch + 0.1 && G.punchX !== undefined && !G.dun)
    r3Burst('road', G.punchX, 0, G.punchY || R3_MIDY, Math.sign(G.kick || 0));
  C.punch = punch;
  const T = THREE,
    M = F.mtx || (F.mtx = new T.Matrix4()),
    q = F.tmpQ,
    col = F.col;
  for (let k = 0; k < steps; k++)
    for (const c of C.list) {
      c.life--;
      if (c.y > c.s[1] / 2 || c.vy > 0) {
        c.vy -= 0.22;
        c.x += c.vx;
        c.y += c.vy;
        c.z += c.vz;
        c.a += c.va;
        c.b += c.va * 1.3;
        if (c.y < c.s[1] / 2) {
          c.y = c.s[1] / 2;
          c.vy = c.vy < -1.2 ? -c.vy * 0.35 : 0;
          c.vx *= 0.6;
          c.vz *= 0.6;
          c.va *= 0.5;
        }
      }
    }
  C.list = C.list.filter(c => c.life > 0);
  C.list.forEach((c, i) => {
    const k = Math.min(1, c.life / 20);
    q.setFromAxisAngle(F.a.set(Math.sin(c.b), 0.4, Math.cos(c.b)).normalize(), c.a);
    M.compose(F.b.set(c.x, c.y, c.z), q, F.a.set(c.s[0] * k, c.s[1] * k, c.s[2] * k));
    C.im.setMatrixAt(i, M);
    C.im.setColorAt(i, r3Col(c.c, col));
  });
  C.im.count = C.list.length;
  C.im.instanceMatrix.needsUpdate = true;
  C.im.instanceColor.needsUpdate = true;
}
/* ---------- the frame's edges ---------- */
/** Darken the top behind the HUD and the corners a little, so bars and words read over bright neon. */
function r3Vignette() {
  if (G.mode === 'title') return;
  const k = W + ':' + VH,
    V = R3.vig || (R3.vig = {});
  if (V.k !== k) {
    V.k = k;
    V.top = ctx.createLinearGradient(0, 0, 0, 74 + BAND);
    V.top.addColorStop(0, 'rgba(8,6,12,0.62)');
    V.top.addColorStop(0.55, 'rgba(8,6,12,0.34)');
    V.top.addColorStop(1, 'rgba(8,6,12,0)');
    V.side = ctx.createRadialGradient(W / 2, VH * 0.55, W * 0.34, W / 2, VH * 0.55, W * 0.68);
    V.side.addColorStop(0, 'rgba(8,6,12,0)');
    V.side.addColorStop(1, 'rgba(8,6,12,0.42)');
  }
  ctx.fillStyle = V.side;
  ctx.fillRect(0, 0, W, VH);
  ctx.fillStyle = V.top;
  ctx.fillRect(0, 0, W, 74 + BAND);
}
