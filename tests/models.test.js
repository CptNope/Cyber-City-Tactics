/* The painted fighters (models/*.ccm, src/js/render/r3model.js): every person in the game has one, every file is
 * whole and small enough, and the limb maths keeps bones their own length. Drawing them is tests/view3d.browser.js. */
'use strict';
require('./harness');
const fs = require('fs'),
  path = require('path');
const A = __api;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const { R3_CAST, R3_WEARS, R3_THINGS, DEF, NPCS, ALLIES } = A;
const dir = path.join(__dirname, '..', 'models');

/* ---------- who wears what ---------- */
const person = d =>
  d &&
  d.pal &&
  !['turret', 'passive', 'ice', 'spirit', 'fly', 'quad', 'mech', 'dragon', 'crane', 'forklift'].some(
    k => d[k]
  );
const foes = Object.keys(DEF).filter(k => person(DEF[k]));
const bare = foes.filter(k => !A.r3ModelName({ kind: k, d: DEF[k], pal: DEF[k].pal }));
ok(foes.length > 20 && !bare.length, `all ${foes.length} kinds of people to fight have a model ${bare}`);
ok(
  NPCS.every(n => A.r3ModelName({ kind: 'npc', pal: n.pal }) === n.id),
  'and everyone in the Den has their own'
);
ok(A.r3ModelName({ kind: 'npc', pal: A.SUIT.pal }) === 'suit' && A.r3ModelName(A.sableEnt), 'and the extras');
ok(
  Object.keys(ALLIES)
    .filter(k => !ALLIES[k].d || !ALLIES[k].d.fly)
    .every(k => A.r3ModelName({ kind: 'ally', ally: k })),
  'and every companion on two legs'
);
ok(
  [0, 1, 2, 3].every(i => R3_CAST[A.r3ModelName({ kind: 'player', idx: i })]) &&
    new Set([0, 1, 2, 3].map(i => A.r3ModelName({ kind: 'player', idx: i }))).size === 4,
  'four runners, four models'
);
ok(
  !A.r3ModelName({ kind: 'npc', pal: {} }) && !A.r3ModelName({ kind: 'nobody' }),
  'a stranger falls back to the puppet'
);
ok(
  Object.values(R3_WEARS).every(w => R3_CAST[w[0]]),
  'nobody is sent to a model that isn’t in the cast'
);

/* ---------- what they hold ---------- */
const { BASES, CLUBS } = A,
  gear = BASES,
  looks = [...Object.values(gear.weapon || {}), ...Object.values(CLUBS)]
    .map(w => w.look)
    .filter(l => l !== 'whip'),
  guns = Object.keys(gear.gun || {});
const held = (rig, look, gun) =>
  A.r3ToolName({ kind: 'player', eq: { gun: gun && { base: gun } } }, rig, look);
ok(
  looks.length > 6 && looks.every(l => R3_THINGS[held({}, l)]),
  `every melee weapon and street club has a model: ${[...new Set(looks)].join(' ')}`
);
ok(
  guns.length === 8 &&
    new Set(guns.map(g => held({ gun: true }, null, g))).size === 8 &&
    guns.every(g => R3_THINGS[held({ gun: true }, null, g)]),
  'and every gun has its own'
);
ok(
  held({ gun: true }, null, null) === 'w_light' &&
    held({ staff: true }) === 'w_staff' &&
    held({}, 'whip') === null,
  'a bare gun hand gets the pistol, a shaman the staff, and the whip is drawn'
);

/* ---------- the files ---------- */
const files = fs.readdirSync(dir).filter(f => f.endsWith('.ccm')),
  things = Object.keys(R3_THINGS),
  names = [...Object.keys(R3_CAST), ...things];
ok(
  names.every(n => files.includes(n + '.ccm')) && files.length === names.length,
  `${files.length} files for ${names.length - things.length} in the cast and ${things.length} things`
);
const BONES = 'hips chest head armUF armLF armUB armLB thighF shinF footF thighB shinB footB';
let bad = [],
  total = 0,
  most = 0,
  tris = 0;
for (const f of files) {
  const b = fs.readFileSync(path.join(dir, f)),
    n = b.readUInt32LE(4),
    h = JSON.parse(b.toString('utf8', 8, 8 + n)),
    at = 8 + n,
    part = k => b.subarray(at + h.parts[k][0], at + h.parts[k][0] + h.parts[k][1]);
  total += b.length;
  const why = [];
  if (b.toString('latin1', 0, 4) !== 'CCM1') why.push('magic');
  const thing = things.includes(f.slice(0, -4));
  if (!thing) {
    most = Math.max(most, b.length);
    tris = Math.max(tris, h.tris);
  }
  if (!!h.thing !== thing || (!thing && h.bones.map(q => q[0]).join(' ') !== BONES)) why.push('bones');
  if (
    part('pos').length !== h.verts * 8 ||
    part('bone').length !== h.verts * 4 ||
    part('uv').length !== h.verts * 4
  )
    why.push('sizes');
  const idx = part('idx'),
    bone = part('bone');
  let hi = 0;
  for (let i = 0; i < idx.length; i += 2) hi = Math.max(hi, idx.readUInt16LE(i));
  if (hi >= h.verts || idx.length !== h.tris * 6) why.push('index');
  const used = new Set();
  for (let i = 0; i < bone.length; i += 4) {
    if (bone[i] >= h.bones.length || bone[i + 1] >= h.bones.length) why.push('bone id');
    used.add(bone[i]);
    if (bone[i + 2]) used.add(bone[i + 1]);
  }
  if (used.size !== h.bones.length || used.size > 13) why.push('unused bones ' + used.size);
  for (const k of ['map', 'mask']) if (part(k).toString('latin1', 8, 12) !== 'WEBP') why.push(k);
  if (thing) {
    // a weapon is held: its grip is at the hand and it reaches forward from there. The rest stand on the street
    const w = f.startsWith('w_');
    if (w ? !(h.reach > 0.3 && h.reach <= 1) || h.tris > 1500 : h.tris > 6000)
      why.push('reach ' + h.reach + ' tris ' + h.tris);
    // the dragon is the biggest thing in the game; the rest are no heavier than a fighter
    if (b.length > (w ? 60 : f === 'dragon.ccm' ? 300 : 200) * 1024) why.push('heavy');
    if (why.length) bad.push(f + ': ' + [...new Set(why)].join(' '));
    continue;
  }
  // a body with its joints in a sensible order, bottom to top
  const y = Object.fromEntries(h.bones.map(q => [q[0], q[2]]));
  if (!(
    y.footF < y.shinF &&
    y.shinF < y.thighF &&
    y.thighF < y.chest &&
    y.chest < y.armUF &&
    y.armLF < y.armUF
  ))
    why.push('joints');
  if (why.length) bad.push(f + ': ' + [...new Set(why)].join(' '));
}
ok(!bad.length, 'every file is whole, and every bone moves something ' + bad.join('; '));
ok(
  most < 240 * 1024 && total < 6 * 1024 * 1024,
  `the biggest fighter is ${(most / 1024) | 0} KB, all ${(total / 1048576).toFixed(1)} MB`
);
// the Gutter King has the most: his entrance is filmed from right behind his back
ok(tris <= 5000, `no fighter is over ${tris} triangles`);

/* ---------- the limbs ---------- */
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let worst = 0;
for (let i = 0; i < 2000; i++) {
  const a = [0, 35, 4],
    r = 1 + Math.random() * 15,
    t = Math.random() * 6.283,
    c = [a[0] + Math.cos(t) * r, a[1] + Math.sin(t) * r, a[2] - Math.random() * 2],
    j = A.r3Joint(a, c, 9, 8, 1);
  if (len(a, c) > 1.2 && len(a, c) < 16.8)
    worst = Math.max(worst, Math.abs(len(a, j) - 9), Math.abs(len(j, c) - 8));
}
ok(
  worst < 0.35,
  `an elbow keeps both halves of the arm their length, wherever the hand goes (${worst.toFixed(2)})`
);
const far = A.r3Joint([0, 35, 0], [40, 35, 0], 9, 8, 1);
ok(far.every(Number.isFinite) && Math.abs(far[1] - 35) < 1, 'out of reach, the arm goes straight');
ok(A.r3Joint([0, 25, 0], [0, 4, 0], 12, 11, -1)[0] > 0, 'a knee bends forward');
ok(A.r3Joint([0, 35, 0], [9, 27, 0], 9, 8, 1)[1] < 33, 'an elbow hangs down');
ok(
  A.r3Joint([0, 0, 0], [0, 0, 0], 9, 8, 1).every(Number.isFinite),
  'and a hand on the shoulder breaks nothing'
);
