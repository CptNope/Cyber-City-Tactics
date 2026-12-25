/* Cyber City Tactics · src/js/modes/ending.js
 * The campaign's last minute. Juno's closing words (endingLines in modes/choices.js) used to be a paragraph on
 * the results card; now they play as a scene first: the Kagemori Maru goes down off the quay, then one of four
 * endings, staged with the people it's about in the place it happened. Which one depends on the two choices.
 *
 * It borrows the story scenes' machinery (G.cut, systems/story.js): the street is frozen, any button moves on,
 * DODGE or pause goes straight to the results. The 3D view adds the camera work (render/r3shots.js); the 2D view
 * stages the same people. Nothing here changes the run: it's won and logged before the first frame.
 * Off with Settings → Story scenes, and online, where friends would only be waiting on the host's screen.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const END_X = 700, // where on the street the last scene is staged
  END_SHIP = 330, // and where the ship's bridge stands over the stacks
  END_FADE = 24;
const SUIT = {
  style: 'runner',
  pal: {
    skin: '#d9b79a',
    coat: '#23262f',
    coat2: '#171a21',
    pants: '#1b1e26',
    hair: '#3a3430',
    acc: '#c9d2e6',
    boot: '#0c0d10'
  }
};
/* Each ending: where, who is there, and a shot for each of its lines (the last one holds if there are more).
 *   cast   [who, steps right of centre, depth, which way they face, extras]
 *          who: p0 to p3 a runner, a Den regular by id, 'suit', or a foe by kind
 *          extras: walk (speed), state (a held pose), holo (see-through), box (standing on a crate)
 *   shots  as in render/r3shots.js, with y and s in pixels and dx where to look, from the centre */
const ENDINGS = {
  // paid twice, and nobody will ever know: out of the front door, past the guards
  'sell:wipe': {
    place: 4,
    cast: [
      ['p0', -8, 226, 1, { walk: 0.5 }],
      ['p1', -46, 238, 1, { walk: 0.5 }],
      ['p2', -84, 222, 1, { walk: 0.5 }],
      ['p3', -120, 240, 1, { walk: 0.5 }],
      ['suit', 62, 196, -1],
      ['riot', 104, 196, -1],
      ['riot', 14, 196, 1],
      ['juno', 210, 232, -1]
    ],
    shots: [
      { dx: [40, 60], y: [52, 40], s: [210, 150], yaw: [36, 26], tilt: [16, 8] },
      { on: 'p0', dx: [10, 14], y: [36, 38], s: [92, 80], yaw: [44, 34], tilt: [4, 4] },
      { on: 'suit', y: [48, 50], s: [60, 52], yaw: [-24, -34], tilt: [2, 2] },
      { on: 'p0', dx: [-20, 30], y: [44, 70], s: [130, 330], yaw: [30, -10], tilt: [6, 24] }
    ]
  },
  // Pixel has Voss in a box
  'sell:keep': {
    place: 'den',
    cast: [
      ['pixel', -34, 222, 1],
      ['archmage', 22, 214, -1, { holo: 1, box: 1 }],
      ['p0', 88, 236, -1],
      ['p1', 126, 224, -1],
      ['p2', 160, 238, -1],
      ['p3', -120, 238, 1],
      ['juno', -92, 212, 1]
    ],
    shots: [
      { dx: [40, 10], y: [50, 42], s: [220, 150], yaw: [-28, -12], tilt: [14, 8] },
      { on: 'archmage', y: [44, 48], s: [96, 74], yaw: [-40, -26], tilt: [3, 3] },
      { on: 'pixel', y: [36, 38], s: [64, 54], yaw: [36, 26], tilt: [4, 4] },
      { dx: [10, 30], y: [44, 60], s: [150, 300], yaw: [-18, 14], tilt: [6, 22] }
    ]
  },
  // the feeds ran it for a week: three suits in cuffs, and everybody filming
  'leak:wipe': {
    place: 1,
    cast: [
      ['suit', 16, 214, 1, { walk: 0.34 }],
      ['suit', 48, 220, 1, { walk: 0.34 }],
      ['suit', 80, 214, 1, { walk: 0.34 }],
      ['cop', -22, 226, 1, { walk: 0.34 }],
      ['cop', 116, 218, 1, { walk: 0.34 }],
      ['p0', -40, 246, 1],
      ['p1', -80, 236, 1],
      ['p2', -112, 248, 1],
      ['p3', -146, 236, 1],
      ['pixel', -8, 250, 1]
    ],
    shots: [
      { dx: [90, 60], y: [56, 44], s: [230, 170], yaw: [24, 12], tilt: [16, 9] },
      { on: 'suit', dx: [30, 34], y: [42, 42], s: [104, 92], yaw: [38, 20], tilt: [5, 5] },
      { on: 'p0', dx: [-14, -10], y: [40, 40], s: [104, 90], yaw: [34, 24], tilt: [4, 4] },
      { on: 'p0', dx: [-10, 40], y: [44, 72], s: [130, 340], yaw: [26, -8], tilt: [6, 26] }
    ]
  },
  // the street owns the tower
  'leak:keep': {
    place: 4,
    cast: [
      ['pixel', 10, 236, 1],
      ['p0', 58, 220, 1],
      ['p1', -22, 238, 1],
      ['p2', 80, 224, -1],
      ['p3', -56, 226, 1],
      ['ganger', -96, 214, 1],
      ['ganger', 118, 240, -1],
      ['orc', 150, 214, -1],
      ['juno', -130, 236, 1],
      ['docker', 186, 232, -1]
    ],
    shots: [
      { dx: [-70, 20], y: [54, 46], s: [210, 180], yaw: [-26, -6], tilt: [14, 9] },
      { on: 'pixel', y: [36, 38], s: [66, 56], yaw: [34, 24], tilt: [2, 2] },
      { dx: [110, -40], y: [44, 44], s: [130, 130], yaw: [12, -14], tilt: [5, 5] },
      { on: 'p0', dx: [-10, 10], y: [46, 84], s: [140, 380], yaw: [-22, 10], tilt: [4, 24] }
    ]
  },
  // no choices on record (a run from before they existed): noodles with Juno
  none: {
    place: 'den',
    cast: [
      ['juno', -30, 214, 1],
      ['p0', 24, 230, -1],
      ['p1', 62, 222, -1],
      ['p2', 96, 236, -1],
      ['p3', -84, 236, 1],
      ['pixel', -112, 222, 1]
    ],
    shots: [
      { dx: [30, 10], y: [50, 42], s: [200, 140], yaw: [-26, -10], tilt: [14, 8] },
      { on: 'p0', y: [40, 42], s: [84, 74], yaw: [-34, -24], tilt: [4, 4] },
      { dx: [0, 10], y: [44, 66], s: [140, 300], yaw: [-10, 14], tilt: [6, 24] }
    ]
  }
};
// the ship going down behind the quay, for Juno's first line
const END_SINK = { y: [128, 104], s: [330, 270], yaw: [26, 8], tilt: [9, 6], z: -230 };
const endingKey = () => {
  const k = choiceOf('books') + ':' + choiceOf('voss');
  return ENDINGS[k] ? k : 'none';
};
/** How long a line stays up on its own: long enough to read it without hurrying. */
const endingHold = s => clamp(100 + s.length * 2.7, 170, 460);
/** Play the ending, then `then()`. False (and nothing happens) where there are no story scenes. */
function endingStart(done, then) {
  if (prefs.story === false || (typeof NET !== 'undefined' && NET.live)) return false;
  const lines = endingLines(done);
  resetWorld();
  G.den = false;
  G.stage = STAGES.length - 1;
  G.ending = { k: endingKey(), at: 'ship', then, hold: 0, out: 0, x: END_SHIP };
  G.cut = { key: 'ending', lines: lines.map(s => ({ who: 'comms', s })), i: 0, t: 0, wait: 0 };
  G.sink = 0;
  G.banner = 0;
  G.fade = 1;
  G.bg = genBg(STAGES[G.stage], 1000 + G.stage * 77);
  G.camX = clamp(END_SHIP - W / 2, 0, STAGES[G.stage].len - W);
  makeRain(true);
  PL.forEach((p, i) => endingPut(p, END_SHIP - 20 - i * 34, 214 + (i % 2) * 18, 1));
  return true;
}
/** Stand someone on their mark. */
function endingPut(e, x, y, face, o) {
  Object.assign(e, {
    x,
    y,
    z: 0,
    vx: 0,
    vz: 0,
    face,
    out: false,
    holding: null,
    grab: null,
    inv: 0,
    flash: 0
  });
  setS(e, 'idle');
  e.dead = false;
  if (e.hp !== undefined) e.hp = Math.max(1, e.hp);
  if (o && o.walk) {
    e.stroll = o.walk;
    setS(e, 'walk');
  } else e.stroll = 0;
  if (o && o.holo) e.spectral = true;
  if (o && o.box) {
    e.z = 14; // up out of the crate she's kept in
    G.props.push({ kind: 'crate', x, y, z: 0 });
  }
  if (!G.ents.includes(e)) G.ents.push(e); // (spawnEnemy has already added its own)
  return e;
}
/** The second place: whoever this ending is about, on their marks. */
function endingPlace() {
  const E = G.ending,
    cut = G.cut,
    D = ENDINGS[E.k];
  resetWorld();
  G.ending = E;
  G.cut = cut;
  G.den = D.place === 'den';
  if (!G.den) G.stage = D.place;
  G.banner = 0;
  const S = curS();
  E.x = Math.min(END_X, S.len - 260);
  G.bg = genBg(S, G.den ? 4242 : 1000 + G.stage * 77);
  G.camX = clamp(E.x - W / 2, 0, Math.max(0, S.len - W));
  makeRain(S.rain || S.weather === 'sleet');
  E.cast = {};
  for (const [who, dx, y, face, o] of D.cast) {
    let e;
    if (/^p\d$/.test(who)) e = PL[+who[1]];
    else if (who === 'suit') e = endingExtra(SUIT);
    else if (DEF[who]) {
      e = spawnEnemy(who, 1);
      e.elite = null;
      e.team = 2; // one of the cast, not a foe
    } else e = endingExtra(NPCS.find(n => n.id === who));
    if (!e) continue;
    if (e.kind !== 'player') e.extra = true; // lit like the street, not in a side's colour
    endingPut(e, E.x + dx, y, face, o);
    if (!E.cast[who]) E.cast[who] = e;
  }
  E.at = 'end';
}
const endingExtra = n =>
  n && {
    kind: 'npc',
    style: n.style,
    pal: n.pal,
    scale: n.scale || 1,
    state: 'idle',
    t: 0,
    walk: 0,
    team: 2
  };
/** Is the place still being built for the 3D view? Its first seconds are held on black, never shown flat. */
const endingLoading = () =>
  typeof R3 !== 'undefined' && R3.ok === true && G.ending.deep && R3.key !== r3Key(curS());
/** One step of the ending: called by cutTick() in place of an ordinary scene's. */
function endingTick(c, any) {
  const E = G.ending;
  if (!E) return (G.cut = null);
  if (E.deep === undefined) E.deep = typeof R3 !== 'undefined' && !!R3.on;
  if (any('dodge')) return endingDone();
  // on black: wait for the next place to be ready
  if (E.hold > 0) {
    G.fade = 1;
    if (endingLoading() && ++E.hold < 600) return;
    E.hold = 0;
    c.t = 0;
  }
  for (const e of G.ents) {
    e.t++;
    if (!e.stroll) continue;
    e.x += e.stroll * e.face;
    e.walk = (e.walk || 0) + e.stroll * 0.32;
  }
  if (E.at === 'ship') G.sink = (G.sink || 0) + 1;
  if (E.out > 0) {
    // out to black, then on with the next place (or the results)
    G.fade = 1 - (E.out - 1) / END_FADE;
    if (--E.out > 0) return;
    endingPlace();
    E.hold = 1;
    c.i = 1;
    c.t = 0;
    G.fade = 1;
    return;
  }
  c.t++;
  const L = c.lines[c.i];
  if ((c.t >= CUT_MIN && (any('punch') || any('kick') || any('jump'))) || c.t >= endingHold(L.s)) {
    sfx.click();
    if (c.i >= c.lines.length - 1) return endingDone();
    if (E.at === 'ship') {
      E.out = END_FADE;
      return;
    }
    c.i++;
    c.t = 0;
  }
}
/** On to the results card. The last picture stays up behind it. */
function endingDone() {
  const E = G.ending;
  if (!E) return;
  if (E.at === 'end') E.at = 'over'; // (skipped on the quay, the ship stays behind the card)
  G.cut = null;
  G.fade = 0;
  E.then();
}
/** The camera for the ending, for shotNow() in render/r3shots.js. */
function endingShot() {
  const E = G.ending,
    c = G.cut;
  if (E.at === 'ship') {
    const k = shotEase(clamp((G.sink || 0) / 330, 0, 1)),
      p = shotPose(END_SINK, k, { x: 262, y: FY0 }, null, 1);
    p.z = END_SINK.z;
    return p;
  }
  const shots = ENDINGS[E.k].shots,
    over = !c || E.at === 'over',
    n = over ? shots.length - 1 : Math.min(shots.length - 1, Math.max(0, c.i - 1)),
    // the wide shot that closes the scene is kept for the last line
    d = !over && c.i === c.lines.length - 1 ? shots[shots.length - 1] : shots[n],
    a = (d.on && E.cast && E.cast[d.on]) || { x: E.x, y: 224 },
    still = RM ? 0.5 : over ? 1 : c.t / endingHold(c.lines[c.i].s);
  return shotPose(d, still, a, null, 1);
}
