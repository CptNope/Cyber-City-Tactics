/* Cyber City Tactics · src/js/render/r3model.js
 * Painted fighters for the 3D view: one skinned mesh per fighter, made with TRELLIS.2 from concept art and shrunk by
 * tools/models/bake.py. They are posed by the same numbers that pose the block puppets in r3figs.js (hips,
 * shoulders, hands, feet, every frame), so nothing about how the game moves or hits is different. Until a model
 * has arrived, or if it never does, the block puppet is drawn instead.
 *
 * A model is 13 bones, each a segment from joint to joint. Every frame each bone is moved from where its segment
 * is in the model to where the pose wants it, and the vertex shader blends the two bones a point belongs to.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
// The models, in the order they're fetched: the runners, then the foes as the districts bring them, then the Den.
// size is over the usual height; lit is the colour of their lit parts when nothing else decides it.
const R3_CAST = {
  vex: {},
  jinx: {},
  raze: { size: 1.03 },
  nova: {},
  ganger: { lit: '#ffc63d' },
  sec: { lit: '#7fd4ff' },
  orc: { size: 1.06, lit: '#ffb040' },
  gutterking: { size: 1.08, lit: '#ff7a2a' },
  mei: { lit: '#ff3d8b' },
  shaman: { lit: '#45d2ff' },
  ghoul: { lit: '#ff4a4a' },
  thrall: { lit: '#ff3d4a' },
  ninja: { lit: '#ff3d4a' },
  vane: { lit: '#b98cff' },
  saint: { lit: '#ff4a4a' },
  avatar: { lit: '#b98cff' },
  vesper: { lit: '#ff3d4a' },
  voss: { lit: '#ffc63d' },
  docker: { lit: '#ffe28a' },
  rook: { lit: '#ff7a2a' },
  juno: { lit: '#ff3d8b' },
  sal: { lit: '#ffc63d' },
  doc: { lit: '#45d2ff' },
  wen: { lit: '#b98cff' },
  ratchet: { lit: '#ff6a3d' },
  kit: { lit: '#2fd98c' },
  pixel: { lit: '#2fd98c' },
  suit: { lit: '#c9d2e6' }
};
const R3_RUNNERS = ['vex', 'jinx', 'raze', 'nova'];
// Who wears which: [model, coat colour, lit colour]. Foes that share a body are told apart by their kit.
const R3_WEARS = {
  ganger: ['ganger'],
  biker: ['ganger', '#3a2430'],
  sec: ['sec'],
  riot: ['sec', '#2f4468', '#9fb4d8'],
  spotter: ['sec', '#6a5a2c', '#ff6a3d'],
  medic: ['sec', '#7d828c', '#ff3d4a'],
  cop: ['sec', '#1d2f5a', '#ff3d4a'],
  interceptor: ['sec', '#23262f', '#ff3d4a'],
  orc: ['orc'],
  troll: ['gutterking'],
  blade: ['mei'],
  shaman: ['shaman'],
  ghoul: ['ghoul'],
  thrall: ['thrall'],
  ninja: ['ninja'],
  glitch: ['ninja', '#0b4a66', '#45d2ff'],
  rival: ['vane'],
  saint: ['saint'],
  avatar: ['avatar'],
  vesper: ['vesper'],
  archmage: ['voss'],
  docker: ['docker'],
  rook: ['rook'],
  // companions and Juno's crew, by e.ally
  'ally:crew': ['ganger', '#1f5a52', '#45d2ff'],
  'ally:brick': ['gutterking'],
  'ally:kestrel': ['mei'],
  'ally:pixel': ['pixel'],
  'ally:moss': ['shaman'],
  // the Den's regulars and the ending's extras, by id
  'npc:juno': ['juno'],
  'npc:sal': ['sal'],
  'npc:doc': ['doc'],
  'npc:wen': ['wen'],
  'npc:ratchet': ['ratchet'],
  'npc:kit': ['kit'],
  'npc:pixel': ['pixel'],
  'npc:sable': ['juno', '#4a2a68', '#b98cff'],
  'npc:suit': ['suit']
};
function r3Wears(e) {
  if (e.kind === 'ally') return R3_WEARS['ally:' + e.ally];
  if (e.kind === 'npc') {
    // people standing about carry no id, only their own palette
    const n = NPCS.find(q => q.pal === e.pal);
    return R3_WEARS['npc:' + (n ? n.id : e === sableEnt ? 'sable' : e.pal === SUIT.pal ? 'suit' : '')];
  }
  return R3_WEARS[e.kind];
}
const R3M = { got: {}, asked: {} };
// the single-file build carries the models inside the page (see tools/build.mjs); the site fetches them
async function r3ModelBytes(name) {
  const inl = typeof MODEL_DATA !== 'undefined' && MODEL_DATA[name];
  if (inl) {
    const s = atob(inl),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b.buffer;
  }
  if (typeof BUNDLED !== 'undefined') throw new Error('no models in this copy');
  const r = await fetch('models/' + name + '.ccm');
  if (!r.ok) throw new Error(name + ' ' + r.status);
  return r.arrayBuffer();
}
async function r3ModelImage(bytes, srgb) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    c.getContext('2d').drawImage(im, 0, 0);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function r3ModelLoad(name) {
  const buf = await r3ModelBytes(name),
    dv = new DataView(buf),
    n = dv.getUint32(4, true);
  if (dv.getUint32(0, false) !== 0x43434d31) throw new Error(name + ': not a CCM1 file');
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))),
    at = 8 + n,
    part = (k, C) => new C(buf.slice(at + head.parts[k][0], at + head.parts[k][0] + head.parts[k][1]));
  const T = THREE,
    g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(part('pos', Int16Array), 4, true));
  g.setAttribute('normal', new T.BufferAttribute(part('nor', Int8Array), 4, true));
  g.setAttribute('uv', new T.BufferAttribute(part('uv', Uint16Array), 2, true));
  g.setAttribute('aBone', new T.BufferAttribute(part('bone', Uint8Array), 4));
  g.setIndex(new T.BufferAttribute(part('idx', Uint16Array), 1));
  const [map, mask] = await Promise.all([
    r3ModelImage(part('map', Uint8Array), true),
    r3ModelImage(part('mask', Uint8Array), false)
  ]);
  const B = {};
  head.bones.forEach((b, i) => {
    B[b[0]] = { i, a: b.slice(1, 4), b: b.slice(4, 7) };
  });
  // a fighter's shoulders are set at the height the 2D figure's are, and everything else follows from its own build;
  // a weapon, machine or beast has its size given (r3things.js)
  const own = head.thing && R3_THINGS[name],
    k = own ? own.size : (35.2 / B.chest.b[1]) * ((R3_CAST[name] && R3_CAST[name].size) || 1) * 1.07;
  // a little stouter than painted: at street distance a slim fighter disappears
  const fat = own ? k : k * ((R3_CAST[name] && R3_CAST[name].girth) || 1.2);
  for (const id in B) {
    const b = B[id];
    b.a = [b.a[0] * fat, b.a[1] * k, b.a[2] * fat];
    b.b = [b.b[0] * fat, b.b[1] * k, b.b[2] * fat];
    const d = [b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]];
    b.L = Math.hypot(d[0], d[1], d[2]) || 0.001;
    // the bone's own frame: first tilted sideways (about x), then swung forward (about z), from hanging straight down
    b.inv = r3BoneFrame(
      new T.Matrix4(),
      b.a,
      d.map(v => v / b.L),
      1
    ).invert();
  }
  return {
    name,
    geo: g,
    map,
    mask,
    B,
    k: new T.Vector3(fat, k, fat).multiplyScalar(head.span),
    coatL: head.coatL,
    own: own ? 1 : 0,
    reach: head.reach ? head.reach * k : 0,
    tris: head.tris
  };
}
// a matrix that takes a segment hanging from the origin to one that starts at a and points along the unit vector d
const R3MT = {};
function r3BoneFrame(m, a, d, stretch) {
  const th = Math.atan2(d[0], -d[1]),
    ph = -Math.asin(clamp(d[2], -1, 1)),
    c = Math.cos(th),
    s = Math.sin(th),
    cp = Math.cos(ph),
    sp = Math.sin(ph);
  // Rz(th) · Rx(ph) · scale(1, stretch, 1), then moved to a
  return m.set(
    c,
    -s * cp * stretch,
    s * sp,
    a[0],
    s,
    c * cp * stretch,
    -c * sp,
    a[1],
    0,
    sp * stretch,
    cp,
    a[2],
    0,
    0,
    0,
    1
  );
}
const r3ModelName = e => {
  if (e.kind === 'player') return R3_RUNNERS[e.idx || 0] || null;
  const w = r3Wears(e);
  return w ? w[0] : null;
};
function r3ModelAsk(name) {
  if (R3M.asked[name]) return R3M.asked[name];
  return (R3M.asked[name] = r3ModelLoad(name)
    .then(m => {
      R3M.got[name] = m;
      if (!R3M.warm) {
        // one kept far below the street, like the puppet in r3InitFigs(): its shaders compile with each district
        R3M.warm = r3ModelMesh(m).mesh;
        R3M.warm.frustumCulled = true;
        R3M.warm.position.y = -5000;
        R3.figs.add(R3M.warm);
      }
    })
    .catch(() => {
      R3M.got[name] = null; // offline before it was cached, or an old browser: the puppet stays
    }));
}
// the model for a fighter, or null until it's here
function r3ModelFor(e) {
  const name = r3ModelName(e);
  if (!name) return null;
  if (R3M.got[name] === undefined) r3ModelAsk(name);
  return R3M.got[name] || null;
}
// Everyone, a few at a time in the background from the moment the 3D view starts: the runners first, then the
// foes in the order the districts bring them, so a model is ready well before its fighter walks in.
// What they hold comes right after the runners.
const r3ModelNames = () => {
  const cast = Object.keys(R3_CAST);
  return [...cast.slice(0, 4), ...Object.keys(R3_THINGS), ...cast.slice(4)];
};
async function r3ModelWarm() {
  // three at a time, still in order: one at a time spent most of it waiting for the network
  const left = r3ModelNames();
  const next = async () => {
    while (left.length) await r3ModelAsk(left.shift());
  };
  await Promise.all([next(), next(), next()]);
}
const r3ModelsReady = () => r3ModelNames().every(k => R3M.got[k] !== undefined);
const R3_SKIN_GLSL =
  'attribute vec4 aBone; uniform mat4 uB[13]; uniform vec3 uK;\n' +
  'mat4 ccSkin() { float w = aBone.z / 255.0; return uB[int(aBone.x + 0.5)] * (1.0 - w) + uB[int(aBone.y + 0.5)] * w; }\n';
// what the painted skin does with its second picture: red may be dyed, green is lit. `inputs` declares the rest
function r3PaintShader(sh, inputs) {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + inputs)
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 ccMask = texture2D(uMask, vMapUv).rgb;
      float ccLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.rgb = mix(diffuseColor.rgb, uCoat * clamp(ccLum * uCoatL, 0.25, 2.2), ccMask.r * uCoatK);
      diffuseColor.rgb = diffuseColor.rgb * 1.2 + 0.012; // black trousers on a black street
      vec3 ccLit = mix(uLit, diffuseColor.rgb * 1.5, uOwn);
      diffuseColor.rgb = mix(diffuseColor.rgb, ccLit * 0.6, ccMask.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.008, 0.01), uChar);`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += ccLit * ccMask.g * ccMask.g * 0.8 * uGlow * (1.0 - uChar) + vec3(1.0, 0.5, 0.26) * uFlash;`
    );
}
function r3ModelMesh(M) {
  const T = THREE,
    U = {
      uB: { value: Array.from({ length: 13 }, () => new T.Matrix4()) },
      uK: { value: M.k },
      uMask: { value: M.mask },
      uCoat: { value: new T.Color('#888888') },
      uCoatK: { value: 0 }, // 0 keeps the painted coat, 1 dyes it
      uCoatL: { value: 1 / Math.max(0.08, M.coatL * M.coatL) },
      uLit: { value: new T.Color('#45d2ff') },
      uOwn: { value: M.own }, // 1: what's lit keeps its painted colour
      uGlow: { value: 1 },
      uFlash: { value: 0 },
      uChar: { value: 0 }
    };
  const mt = new T.MeshStandardMaterial({
    map: M.map,
    roughness: 0.62,
    metalness: 0.06,
    envMapIntensity: 0.7
  });
  mt.onBeforeCompile = function r3ModelShader(sh) {
    r3Rim.call(this, sh);
    // smooth skin catches far more edge light than the puppets' flat facets, and is painted darker
    sh.fragmentShader = sh.fragmentShader
      .replace('), 2.4);', '), 4.6);')
      .replace('rimF * uRimK', 'rimF * uRimK * 0.45')
      .replace('diffuseColor.rgb * uLift', 'diffuseColor.rgb * uLift * 1.7');
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + R3_SKIN_GLSL)
      .replace(
        '#include <beginnormal_vertex>',
        'mat4 ccM = ccSkin(); vec3 objectNormal = normalize(mat3(ccM) * normal);'
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = (ccM * vec4(position * uK, 1.0)).xyz;');
    r3PaintShader(
      sh,
      'uniform sampler2D uMask; uniform vec3 uCoat; uniform float uCoatK; uniform float uCoatL; uniform vec3 uLit; uniform float uOwn; uniform float uGlow; uniform float uFlash; uniform float uChar;'
    );
  };
  const mesh = new T.Mesh(M.geo, mt);
  mesh.frustumCulled = false; // the box of a skinned mesh is wherever its bones are
  mesh.castShadow = true;
  mesh.customDepthMaterial = new T.ShaderMaterial({
    uniforms: { uB: U.uB, uK: U.uK },
    vertexShader:
      R3_SKIN_GLSL +
      'void main() { gl_Position = projectionMatrix * modelViewMatrix * ccSkin() * vec4(position * uK, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }'
  });
  return { M, mesh, mt, U };
}
function r3ModelDrop(P) {
  if (!P.mdl) return;
  P.body.remove(P.mdl.mesh);
  P.mdl.mt.dispose();
  P.mdl.mesh.customDepthMaterial.dispose();
  P.mdl = null;
}
// Put a fighter's model on their puppet when it's ready. Returns true when the model is what should be posed.
const R3_KEEPS = { wpn: 1, wpn2: 1, orb: 1, shield: 1 };
function r3ModelDress(P, e) {
  const M = r3ModelFor(e);
  if (P.mdl && P.mdl.M !== M) {
    r3ModelDrop(P);
    for (const m of P.body.children) m.visible = true;
  }
  if (!M) return false;
  if (!P.mdl) {
    P.mdl = r3ModelMesh(M);
    P.mdl.mt.userData.rim = P.rim; // the team-coloured edge light, shared with the puppet
    if (P.ex) {
      for (const m of P.ex.list) P.body.remove(m);
      P.ex = null;
    }
    const keep = Object.keys(R3_KEEPS).map(k => P[k]);
    for (const m of P.body.children) m.visible = keep.includes(m);
    P.body.add(P.mdl.mesh);
  }
  return true;
}
// colours: coats and armour dye the jacket, lit trim takes the accent, hits flash and fire chars
function r3ModelPaint(P, e) {
  const U = P.mdl.U,
    pal = e.pal || {},
    isP = e.kind === 'player',
    fl = e.flash > 0 && e.flash % 2,
    wear = r3Wears(e),
    own = isP ? PALS[e.idx] || {} : null,
    dye = isP
      ? e.eq && e.eq.armor && e.eq.armor.rar
        ? ['', e.idx ? '#6a2f80' : '#1d3f63', '#4a3a18', '#3a2a50', '#4a3010'][e.eq.armor.rar]
        : pal.coat !== own.coat
          ? pal.coat
          : null
      : wear && wear[1],
    lit = e.elite && ELITES[e.elite] ? ELITES[e.elite].col : isP ? pal.acc : (wear && wear[2]) || null,
    elem = e.state === 'dead' ? e.elem : null;
  U.uFlash.value = fl ? 0.3 : 0;
  U.uChar.value = elem === 'fire' ? Math.min(0.8, e.t / 30) : 0;
  const key = (dye || '-') + (lit || '-');
  if (P.mdl.key === key) return;
  P.mdl.key = key;
  U.uCoatK.value = dye ? 1 : 0;
  if (dye) U.uCoat.value.set(dye).multiplyScalar(1.5);
  U.uLit.value.set(lit || R3_CAST[P.mdl.M.name].lit || '#45d2ff');
}
// two bones of fixed length from a to c: where the joint between them goes, bending toward side (+1 or -1) in the
// plane of the picture. A target out of reach stretches the limb a little instead of leaving the hand behind.
function r3Joint(a, c, l1, l2, side) {
  const dx = c[0] - a[0],
    dy = c[1] - a[1],
    dz = c[2] - a[2],
    d = Math.max(0.01, Math.hypot(dx, dy, dz)),
    r = Math.min(d, (l1 + l2) * 0.998),
    x = clamp((l1 * l1 - l2 * l2 + r * r) / (2 * r), -l1, l1),
    h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
    f = x / r,
    p = Math.hypot(dx, dy) || 0.01;
  return [a[0] + dx * f + (dy / p) * h * side, a[1] + dy * f - (dx / p) * h * side, a[2] + dz * f];
}
function r3ModelBone(P, id, a, c) {
  const b = P.mdl.M.B[id],
    dx = c[0] - a[0],
    dy = c[1] - a[1],
    dz = c[2] - a[2],
    L = Math.hypot(dx, dy, dz) || 0.001,
    m = P.mdl.U.uB.value[b.i];
  r3BoneFrame(m, a, [dx / L, dy / L, dz / L], L / b.L);
  m.multiply(b.inv);
}
// Pose the model from the 2D figure's eased pose. Same inputs as the puppet in r3Pose().
function r3ModelPose(P, e) {
  const p = e._pose,
    B = P.mdl.M.B,
    st = e.state;
  r3ModelPaint(P, e);
  // the model's legs are longer than the 2D figure's, so its hips ride higher between the same feet and shoulders
  const legs = B.thighF.a[1],
    lift = legs - 20,
    sh = [p[2] + p[14], -p[3]],
    hipY = -p[1],
    up = lift * clamp((sh[1] - hipY) / 15.2, 0, 1),
    // a fighter's stance: a little sunk, knees soft (not lying down or in the air)
    sink = st === 'idle' || st === 'walk' || st === 'punch' || st === 'block' ? 1.3 : 0,
    hip = [p[0] + (sh[0] - p[0]) * (lift / 15.2), hipY + up - sink],
    top = B.chest.b[1] - 35.2,
    shY = sh[1] + top - sink;
  // shoulders turn with the hands: whichever hand is out in front brings its shoulder with it
  const fh = [p[8], -p[9] + top],
    bh = [p[10], -p[11] + top],
    yaw = clamp((fh[0] - bh[0]) * 0.028, -0.6, 0.75),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    breathe = st === 'idle' ? 0.25 * Math.sin(G.t * 0.07 + (e.x || 0)) : 0;
  const waist = [hip[0] + (sh[0] - hip[0]) * 0.3, hip[1] + (B.chest.a[1] - B.hips.a[1]), 0];
  r3ModelBone(P, 'hips', [hip[0], hip[1], 0], waist);
  r3ModelBone(P, 'chest', waist, [sh[0], shY + breathe, 0]);
  const T = R3MT.t || (R3MT.t = new THREE.Matrix4()),
    turn = (id, x, y, a) => {
      // turn a bone about the upright line through (x, y)
      const m = P.mdl.U.uB.value[B[id].i],
        c = Math.cos(a),
        s = Math.sin(a);
      T.set(c, 0, s, x - c * x, 0, 1, 0, 0, -s, 0, c, s * x, 0, 0, 0, 1);
      m.premultiply(T);
    };
  turn('chest', sh[0], shY, yaw);
  // the head sits on the neck and looks where the fighter faces, leaning a little with the body
  const lean = (sh[0] - hip[0]) * 0.02,
    nk = [sh[0] + 0.4 + lean * 4 + B.head.a[0], shY + breathe + (B.head.a[1] - B.chest.b[1]), 0];
  r3ModelBone(P, 'head', nk, [
    nk[0] + Math.sin(lean * 0.6) * B.head.L,
    nk[1] + Math.cos(lean * 0.6) * B.head.L,
    0
  ]);
  turn('head', nk[0], nk[1], st === 'idle' ? -0.2 : 0.05);
  for (const [tag, hand, foot] of [
    ['F', fh, [p[4], -p[5]]],
    ['B', bh, [p[6], -p[7]]]
  ]) {
    const U = B['armU' + tag],
      L = B['armL' + tag],
      z0 = U.a[2],
      s = [sh[0] + U.a[0] + sy * z0, U.a[1] - B.chest.b[1] + shY + breathe, cy * z0],
      // the reach is measured from the shoulder, so a shoulder that swings forward carries the fist with it, and a
      // long arm thrown out goes out to its own length
      hx = hand[0] + 1 + Math.max(0, sy * z0) * 0.9,
      out = hx - s[0],
      h = [
        s[0] + out * (1 + clamp((out - 8) / 6, 0, 1) * clamp((U.L + L.L) / 16.5 - 1, 0, 0.4)),
        hand[1],
        z0 * 0.62 + (tag === 'F' ? 0.6 : -0.6)
      ],
      el = r3Joint(s, h, U.L, L.L, 1);
    r3ModelBone(P, 'armU' + tag, s, el);
    r3ModelBone(P, 'armL' + tag, el, h);
    if (tag === 'F') P.mdl.hand = [h, el];
    const TH = B['thigh' + tag],
      SH = B['shin' + tag],
      FT = B['foot' + tag],
      hz = TH.a[2],
      a = [hip[0] + TH.a[0], hip[1], hz],
      an = [foot[0] + FT.a[0] + (foot[0] > 15 ? 3 : 0), foot[1] + FT.a[1], hz * 1.25], // a kick goes all the way out
      kn = r3Joint(a, an, TH.L, SH.L, -1); // knees only ever bend forward
    r3ModelBone(P, 'thigh' + tag, a, kn);
    r3ModelBone(P, 'shin' + tag, kn, an);
    // a foot stays flat on the ground, and turns with the shin once it's off it: a kick lands sole first
    const air = clamp((foot[1] - 3) / 9, 0, 1) * 0.85,
      ang = Math.atan2(an[0] - kn[0], kn[1] - an[1]) * air,
      tx = FT.b[0] - FT.a[0],
      ty = FT.b[1] - FT.a[1];
    r3ModelBone(P, 'foot' + tag, an, [
      an[0] + tx * Math.cos(ang) - ty * Math.sin(ang),
      an[1] + tx * Math.sin(ang) + ty * Math.cos(ang),
      an[2] + FT.b[2] - FT.a[2]
    ]);
  }
}
