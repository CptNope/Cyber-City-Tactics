/* The title screen and the first five minutes: Play puts a new player straight on the street, the coach shows
 * each control when it is useful and only once, and nobody who has played before ever sees it. */
'use strict';
require('./harness');
const G = __G,
  A = __api;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const html = () => els.ov._h;
A.prefs.tips = true;
A.prefs.story = true;

/* ---------- the title ---------- */
A.prefs.seen = {};
A.setMode('title');
ok(
  /class="btn play" data-a="play"/.test(html()) && /Learn the moves as you fight/.test(html()),
  'a new player gets one big Play'
);
ok(
  ['pick', 'modes', 'online', 'settings', 'controls', 'trainpick', 'codex'].every(a =>
    html().includes(`data-a="${a}"`)
  ),
  'and everything else is on the title or one step away'
);
click('modes');
ok(
  G.mode === 'modes' &&
    ['pick', 'worldpick', 'arenapick', 'gauntpick', 'jobs', 'back2title'].every(a =>
      html().includes(`data-a="${a}"`)
    ),
  'Game modes lists every mode'
);
click('back2title');
click('controls');
ok(G.mode === 'controls' && /Runner 1/.test(html()), 'Controls has its own page');
click('back2title');
// the fight behind it is only a picture
{
  const saves = JSON.stringify(localStorage._d),
    kills = JSON.stringify(A.LEG.kills || {});
  let hit = 0,
    far = 0;
  for (let i = 0; i < A.DEMO_LOOP * 2; i++) {
    A.attractStep();
    if (G.fx.some(f => f.k === 'star')) hit++;
    for (const e of G.ents) if (Math.abs(e.x - A.DEMO_X) > A.W * 0.75 || !Number.isFinite(e.x)) far++;
  }
  ok(hit > 30, 'the title shows a fight, blows landing');
  ok(!far, 'that never leaves the picture');
  ok(
    saves === JSON.stringify(localStorage._d) &&
      kills === JSON.stringify(A.LEG.kills || {}) &&
      __PL().length === 1,
    'and saves nothing, counts nothing and adds nobody to the party'
  );
}

/* ---------- the first run ---------- */
click('play');
const P = __PL()[0];
ok(G.mode === 'play' && G.stage === 0 && !!G.coach, 'one press and a new player is on the street');
ok(__PARTY.contract && __PARTY.contract.idx === 0, 'with the first job already taken');
ok(!G.cut, 'and no story scene in the way');
for (let i = 0; i < 110 && !G.coach.cur; i++) step(1);
ok(G.coach.cur && G.coach.cur.id === 'move', 'first prompt: move');
ok(
  A.coachCaps('move').join('') === 'WASD' && A.coachCaps('punch', 3).join('') === 'JJJ',
  'shown as the real keys'
);
A.setKey('0', 'punch', 'KeyN');
ok(A.coachCaps('punch', 1)[0] === 'N', 'including remapped ones');
A.prefs.keys = {};
A.applyKeys();
key('KeyD', true);
step(60);
key('KeyD', false);
ok(G.coach.did.move, 'walking ticks it off');
step(90);
// one foe, held at arm's length, for each prompt in turn
const only = o => {
  G.ents = G.ents.filter(e => e.team !== 1);
  const e = A.spawnEnemy('ganger', 1);
  Object.assign(e, { x: P.x + 30, y: P.y, hp: 900, maxHp: 900, cool: 9999, elite: null }, o);
  P.face = 1;
  return e;
};
G.waveLive = true;
only();
for (let i = 0; i < 60 && !(G.coach.cur && G.coach.cur.id === 'punch'); i++) step(1);
ok(G.coach.cur && G.coach.cur.id === 'punch', 'a foe in reach: punch');
for (let i = 0; i < 12 && !G.coach.did.punch; i++) {
  only();
  tap('KeyJ');
  step(9);
}
ok(G.coach.did.punch, 'three punches and it is done');
step(90);
let e = only();
A.setS(e, 'windup');
step(1); // (the harness clears slow motion before every step)
ok(
  G.coach.cur && G.coach.cur.id === 'dodge' && G.slow > 0,
  'a swing winding up: dodge, in slow motion so it can be read'
);
tap('KeyO');
step(8);
ok(G.coach.did.dodge, 'rolling ticks it off');
step(60);
G.slow = 0;
P.hp = 5;
P.state = 'idle';
step(1);
ok(P.hp >= Math.ceil(P.maxHp * 0.3), 'the first two fights cannot end the run');
P.hp = Math.ceil(P.maxHp * 0.4);
step(3);
ok(G.coach.cur && G.coach.cur.id === 'item', 'hurt: use a medkit');
// a prompt nobody follows steps aside, and is dropped after three tries
G.coach.did.item = 1;
G.coach.cur = null;
for (const s of A.COACH) if (s.id !== 'kick') G.coach.did[s.id] = 1;
for (let i = 0; i < 6000 && (G.coach.tries.kick || 0) < 3; i++) {
  if (i % 40 === 0) only();
  P.hp = P.maxHp;
  step(1);
}
ok(G.coach && G.coach.tries.kick === 3 && !G.coach.cur, 'an ignored prompt steps aside, three times at most');
// Juno's line waits for the first crew to go down
G.ents = G.ents.filter(x => x.team !== 1);
G.waveLive = false;
G.wave = 1;
G.camX = 0;
step(2);
ok(G.cut && G.cut.lines[0].who === 'comms', 'Juno speaks once the first crew is down');
G.cut = null;

/* ---------- and never again ---------- */
G.coachNext = false;
click('quit');
A.setMode('title');
ok(
  /data-a="cont"/.test(html()) && /Continue/.test(html()) && /District 1, Rustline Barrens/.test(html()),
  'back on the title, the big button continues the run'
);
localStorage.removeItem('cs_save3');
A.setMode('title');
click('play');
ok(G.mode === 'pick', 'with no save, Play opens the run setup for someone who has played');
click('new');
if (G.mode === 'brief') click('go');
ok(G.mode === 'play' && !G.coach, 'and their next run has no coach');
