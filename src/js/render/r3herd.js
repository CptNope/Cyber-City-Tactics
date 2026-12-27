/* Cyber City Tactics · src/js/render/r3herd.js
 * Many copies of one painted model for the price of one: the onlookers, the parked cars and the clutter on the
 * pavement, and the crates, drums and cans in the fight. Every kind in view is a single draw call, however many
 * there are. Each frame starts empty: whoever wants a copy asks for it with r3Put(), and r3HerdEnd() sends the lot
 * to the graphics card. A copy can be dyed, and an onlooker's arms and legs are swung in the shader, so a street
 * full of people costs no more than a street full of boxes did.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const R3_HERD = 64, // the most copies of one model in view at once
  R3_LOOKERS = ['onlook1', 'onlook2', 'onlook3', 'onlook4'];
// Bones, in the order an onlooker has them: body, two arms, two legs. aPose: stride, one arm raised, sitting, the
// other arm raised (in radians). Everything else stands still with all four at nought.
const R3_HERD_GLSL = `attribute vec4 aBone; attribute vec4 aDye; attribute vec4 aPose;
  uniform vec3 uK; uniform vec3 uP[5]; varying vec4 vDye;
  float ccA(float b) {
    return b < 0.5 ? 0.0 : b < 1.5 ? aPose.y - aPose.x * 0.6 : b < 2.5 ? aPose.w + aPose.x * 0.6
      : b < 3.5 ? aPose.z + aPose.x : aPose.z - aPose.x;
  }
  vec3 ccR(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
  vec3 ccB(vec3 p, float b) { vec3 o = uP[int(min(b, 4.0) + 0.5)]; return ccR(p - o, ccA(b)) + o; }
  vec3 ccPos(vec3 p) { return mix(ccB(p, aBone.x), ccB(p, aBone.y), aBone.z / 255.0); }
  vec3 ccNor(vec3 n) { return normalize(mix(ccR(n, ccA(aBone.x)), ccR(n, ccA(aBone.y)), aBone.z / 255.0)); }
`;
function r3HerdMake(M) {
  const T = THREE,
    g = new T.BufferGeometry(), // the model's own numbers, plus a dye and a pose for every copy. Never disposed
    P = Object.values(M.B).map(b => new T.Vector3(...b.a));
  for (const k in M.geo.attributes) g.setAttribute(k, M.geo.attributes[k]);
  g.setIndex(M.geo.index);
  while (P.length < 5) P.push(new T.Vector3());
  const U = {
    uK: { value: M.k },
    uP: { value: P.slice(0, 5) },
    uMask: { value: M.mask },
    uCoatL: { value: 1 / Math.max(0.08, M.coatL * M.coatL) },
    uGlow: { value: 1.2 }
  };
  const mt = new T.MeshStandardMaterial({
    map: M.map,
    roughness: 0.62,
    metalness: 0.06,
    envMapIntensity: 0.7
  });
  mt.onBeforeCompile = function r3HerdShader(sh) {
    r3Rim.call(this, sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('), 2.4);', '), 4.6);')
      .replace('rimF * uRimK', 'rimF * uRimK * 0.45');
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + R3_HERD_GLSL)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = ccNor(normal); vDye = aDye;')
      .replace('#include <begin_vertex>', 'vec3 transformed = ccPos(position * uK);');
    r3PaintShader(
      sh,
      `uniform sampler2D uMask; uniform float uCoatL; uniform float uGlow; varying vec4 vDye;
      #define uCoat vDye.rgb
      #define uCoatK (vDye.a > 3.0 ? vDye.a - 4.0 : vDye.a)
      #define uLit vec3(1.0)
      #define uOwn 1.0
      #define uFlash 0.0
      #define uChar 0.0`
    );
    // people in the background are a shade darker than the fight, so nobody mistakes them for it
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n  if (vDye.a > 3.0) diffuseColor.rgb *= 0.6;'
    );
  };
  const mesh = new T.InstancedMesh(g, mt, R3_HERD);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // this copy of three.js doesn't hand out its per-copy attribute class, so borrow it from the mesh's own matrices
  const each = () =>
      new mesh.instanceMatrix.constructor(new Float32Array(R3_HERD * 4), 4).setUsage(T.DynamicDrawUsage),
    dye = each(),
    pose = each();
  g.setAttribute('aDye', dye);
  g.setAttribute('aPose', pose);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.customDepthMaterial = new T.ShaderMaterial({
    uniforms: { uK: U.uK, uP: U.uP },
    vertexShader:
      R3_HERD_GLSL +
      'void main() { gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(ccPos(position * uK), 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }'
  });
  mesh.count = 0;
  R3.figs.add(mesh);
  return { M, mesh, dye, pose, n: 0 };
}
/** Draw one more copy of a model this frame. Returns false when it hasn't loaded, so the caller can draw the simple shape. */
const R3HT = {};
function r3Put(name, x, y, z, turn, size, col, pose, roll, squash, dim) {
  const M = r3Thing(name);
  if (!M) return false;
  const F = R3,
    H = F.herds || (F.herds = {}),
    h = H[name] || (H[name] = r3HerdMake(M));
  if (h.n >= R3_HERD) return true;
  if (!R3HT.m) {
    const T = THREE;
    Object.assign(R3HT, {
      m: new T.Matrix4(),
      p: new T.Vector3(),
      s: new T.Vector3(),
      q: new T.Quaternion(),
      r: new T.Quaternion(),
      Z: new T.Vector3(0, 0, 1),
      c: new T.Color()
    });
  }
  const { m, p, s, q, r, Z, c } = R3HT,
    i = h.n++;
  q.setFromAxisAngle(F.up, turn || 0);
  if (roll) q.premultiply(r.setFromAxisAngle(Z, roll));
  h.mesh.setMatrixAt(
    i,
    m.compose(p.set(x, y, z), q, s.set(size || 1, (size || 1) * (squash || 1), size || 1))
  );
  if (col) {
    c.set(col);
    h.dye.setXYZW(i, c.r, c.g, c.b, dim ? 5 : 1);
  } else h.dye.setXYZW(i, 0, 0, 0, dim ? 4 : 0);
  if (pose) h.pose.setXYZW(i, pose[0], pose[1], pose[2], pose[3]);
  else h.pose.setXYZW(i, 0, 0, 0, 0);
  return true;
}
function r3HerdStart() {
  const F = R3;
  for (const k in F.herds) F.herds[k].n = 0;
  // what stands about on this street and never moves
  for (const o of F.still || [])
    if (Math.abs(o.x - G.camX - W / 2) < W * 1.1) r3Put(o.name, o.x, o.y, o.z, o.turn, o.size, o.col);
  // and the simple shapes that stood there until the models came
  for (const o of F.olds || []) o.g.visible = !R3M.got[o.name];
}
function r3HerdEnd() {
  const F = R3;
  let first = true;
  for (const k in F.herds) {
    const h = F.herds[k];
    // one copy is kept far below the street, so the shader is ready before it's needed
    if (first && !h.n) {
      h.mesh.setMatrixAt(0, R3HT.m.makeTranslation(0, -5000, 0));
      h.n = 1;
    }
    first = false;
    h.mesh.count = h.n;
    h.mesh.visible = h.n > 0;
    if (!h.n) continue;
    h.mesh.instanceMatrix.needsUpdate = h.dye.needsUpdate = h.pose.needsUpdate = true;
  }
}
/* ---------- the people ---------- */
const r3LookersIn = () => R3_LOOKERS.every(k => r3Thing(k));
// Where an onlooker's raised hand is, in the street
function r3LookerHand(name, x, y, z, turn, size, up, out) {
  const b = R3M.got[name].B.armF,
    h = r3Swing(b.a, b.b, up),
    c = Math.cos(turn),
    s = Math.sin(turn);
  return out.set(x + (h[0] * c + h[2] * s) * size, y + h[1] * size, z + (h[2] * c - h[0] * s) * size);
}
