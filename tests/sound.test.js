/* The sound of the place: where each effect comes from, footsteps, echoes, warnings and their captions, the
 * settings, and what a friend online hears. Headless there is no Web Audio, so A.tone and A.noise are listened to
 * instead of played; tools and the browser suite cover the real graph. */
'use strict';
require('./harness');
const A = __api,
  G = __G;
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
A.prefs.tips = false;
const S = A.A; // the audio object
let heard = [];
S.tone = (f, d, type, v) => heard.push({ at: S.at, f, v });
S.noise = (d, v, cut) => heard.push({ at: S.at, n: cut, v });
const listen = fn => {
  heard = [];
  fn();
  return heard;
};
const P = () => __PL()[0];

/* ---------- every effect plays, and says where it is ---------- */
const names = Object.keys(A.sfx).filter(k => k !== 'at' && k !== 'cue');
ok(
  names.every(k => listen(() => A.sfx[k](2)).length > 0),
  names.length + ' effects all make a sound'
);
ok(
  names.every(k => listen(() => A.sfx[k](2)).every(h => h.v > 0 && h.v < 0.6 && !Number.isNaN(h.v))),
  'none of them silent or far too loud'
);
A.newRun(false, true);
A.startStage(0);
G.camX = 100;
const mid = 100 + A.W / 2;
ok(S.where(null)[0] === 0 && S.where(mid)[0] === 0, 'no place, or the middle of the street, is the middle');
ok(S.where(110)[0] < -0.7 && S.where(100 + A.W - 10)[0] > 0.7, 'the edges of the screen are left and right');
ok(S.where(100 + A.W + 300)[1] < 0.5 && S.where(mid)[1] === 1, 'something off the screen is further away');
const foe = A.spawnEnemy('ganger', 1);
Object.assign(foe, { x: 400, y: 220, elite: null });
G.ents = G.ents.filter(e => e.kind === 'player' || e === foe);
ok(
  listen(() => A.hurt(foe, 5, 1, { src: P() })).some(h => h.at === 400),
  'a punch is heard where it lands'
);
Object.assign(P(), { x: 180, y: 220, state: 'idle' });
foe.x = 900;
const sw = listen(() => {
  tap('KeyJ');
  step(12);
});
ok(
  sw.length && sw.some(h => h.at !== null && Math.abs(h.at - P().x) < 40),
  'a swing comes from whoever swings'
);
step(1);
ok(S.at === null, 'and between steps nothing is left pointing anywhere');
ok(A.again('t', 1) === 1 && A.again('t', 1) < 1, 'a repeat right behind another sits further back');

/* ---------- places ---------- */
const at = si => (A.startStage(si), (G.cut = null), A.soundPlace());
ok(
  [at(0), at(2), at(5), at(6)].join() === 'street,tunnel,host,docks',
  'a street, a tunnel, the Host and the Docks each have their own echo'
);
ok(
  Object.values(A.PLACES).every(p => p.len > 0 && p.len < 3 && p.wet >= 0 && p.wet <= 0.6),
  'and none of them drowns the fight'
);
ok(A.footing(200) === 'wet' && A.footing(A.DOCK_SHIP + 50) === 'metal', 'the ship’s deck rings underfoot');
A.startStage(0);
ok(A.footing(100) === 'wet', 'the Barrens are wet');
A.startStage(2);
ok(A.footing(100) === 'stone', 'the tunnels are stone');
A.heistStart('front');
ok(A.soundPlace() === 'hall' && A.footing(100) === 'tile', 'the tower has marble floors');
click('drive:causeway:1');
let lv = A.cityLevels();
const slow = lv[1].pitch;
P().bk.v = 7;
lv = A.cityLevels();
ok(lv[0].engine > 0.04 && lv[1].pitch > slow, 'your engine climbs with your speed');
A.startStage(1);
G.cut = null;
ok(A.cityLevels()[0].rain > 0 && A.cityLevels()[0].crowd > 0, 'the Neon Market has rain and voices');
ok(!A.cityLevels()[0].engine, 'and no engine once you’re on foot');

/* ---------- footsteps ---------- */
A.newRun(false, true);
A.startStage(2);
G.cut = null;
G.ents = G.ents.filter(e => e.kind === 'player');
Object.assign(P(), { x: G.camX + 100, z: 0, state: 'walk', walk: 0 });
A.footsteps();
let n = 0;
const st0 = JSON.stringify([G.t, P().x, P().hp]);
for (let i = 0; i < 100; i++) {
  P().walk += 1.6;
  n += listen(() => A.footsteps()).length ? 1 : 0;
}
ok(n >= 6 && n <= 9, 'walking 160 along is ' + n + ' footfalls');
ok(JSON.stringify([G.t, P().x, P().hp]) === st0, 'and listening changes nothing in the game');
P().state = 'idle';
P().walk += 40;
ok(!listen(() => A.footsteps()).length, 'standing still makes none');

/* ---------- warnings and captions ---------- */
const caps = () => require('vm').runInThisContext('CAPS');
ok(
  Object.keys(A.CUES).every(k => A.CUES[k].s && listen(() => A.cuePlay(k)).length),
  Object.keys(A.CUES).length + ' warnings, each with a sound and a caption'
);
ok(!caps().length, 'captions are off until you ask for them');
A.prefs.captions = true;
S.at = G.camX + 5;
A.sfx.cue('horn');
S.at = null;
ok(
  caps().length === 1 && caps()[0].s === 'Forklift horn' && caps()[0].side === -1,
  'a horn on the left says so'
);
for (const k of ['alarm', 'load', 'breath', 'alarm']) A.cuePlay(k);
ok(caps().length === 3 && caps()[2].s === 'Alarm', 'three at most, and never the same one twice');
A.soundFrame(200);
ok(!caps().length, 'they clear by themselves');
A.cuePlay('__proto__');
ok(!caps().length, 'an unknown name does nothing');
A.heistStart('front');
A.heistStage({ win: true });
A.heistGo();
A.heistAlarm(1.2);
ok(
  caps().some(c => c.s === 'Alarm'),
  'the heist’s alarm is captioned'
);
A.startStage(6);
G.cut = null;
G.load = { x: G.camX + A.W - 30, y: 215, t: 0, c: 1 };
A.docksTick();
ok(
  caps().some(c => c.s === 'Crane load coming down' && c.side === 1),
  'so is a crane load, and which side it’s on'
);

/* ---------- settings ---------- */
const html = A.settingsHtml();
ok(/pref:vsfx:low/.test(html) && /pref:vmus:high/.test(html), 'effects and music each have a volume');
ok(
  /pref:city:off/.test(html) && /pref:mono:true/.test(html) && /pref:captions:true/.test(html),
  'the city, mono and captions have switches'
);
click('pref:city:off');
ok(A.prefs.city === 'off', 'and they stick');
click('pref:city:mid');
click('pref:vsfx:low');
click('pref:vsfx:off');
ok(!A.prefs.sound && A.prefs.vsfx === 'low', 'Off is off, and remembers how loud it was');
click('pref:vsfx:mid');
ok(A.prefs.sound && A.prefs.vsfx === 'mid', 'and picking a volume turns it back on');
A.prefs.captions = false;

/* ---------- online ---------- */
A.NET.live = true;
A.NET.inUpd = true;
A.NET.sfxQ = [];
A.NET.sfxAt = '';
S.at = 512.4;
A.sfx.hit(1);
A.sfx.whiff();
S.at = null;
A.sfx.coin();
A.NET.live = A.NET.inUpd = false;
ok(
  JSON.stringify(A.NET.sfxQ) === '[["at",512],["hit",1],["whiff"],["at",""],["coin"]]',
  'a friend online is told where each sound came from, once per change'
);
const far = listen(() => {
  for (const a of A.NET.sfxQ) A.sfx[a[0]].apply(A.sfx, a.slice(1));
});
ok(far[0].at === 512 && far[far.length - 1].at === null, 'and hears it there');
