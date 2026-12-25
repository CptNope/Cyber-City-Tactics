/* Cyber City Tactics · src/js/modes/nightshift.js
 * Night Shift: hold one Sprawl block from 10 p.m. until dawn. Trouble never stops walking in, and every hour
 * brings a different crowd: gangs, ghouls at midnight, corp dogs, then at 3 a.m. the cops sweep the block under
 * a helicopter's searchlight. Stand in the light and more of them come. A perk at midnight, two and four.
 *
 * It runs on the Arena's rules (G.arena is set: score, three lives, the Arena's perks) but on a street three
 * screens long that scrolls both ways. G.night holds the shift: { t, h, S, light, ... }; an hour is HOUR steps.
 * Loaded as a classic script after bossrush.js: every file shares one global scope. */
'use strict';
const HOUR = 45 * 60; // 45 seconds of play: the whole shift is six minutes
const NIGHT = [
  { at: '10 PM', name: 'Closing time', n: 3, pool: ['ganger', 'ganger', 'orc'] },
  { at: '11 PM', name: 'The gangs are out', n: 4, pool: ['ganger', 'orc', 'hound', 'ganger'] },
  { at: '12 AM', name: 'Things with teeth', n: 4, pool: ['ghoul', 'ghoul', 'feral', 'shaman'] },
  { at: '1 AM', name: 'The King wants his block', n: 3, pool: ['ganger', 'orc', 'hound'], boss: 'troll' },
  { at: '2 AM', name: 'Corp dogs', n: 4, pool: ['sec', 'drone', 'hound', 'sec'] },
  {
    at: '3 AM',
    name: 'Police sweep: stay out of the light',
    n: 4,
    pool: ['cop', 'cop', 'drone', 'riot'],
    sweep: true
  },
  { at: '4 AM', name: 'Knives in the dark', n: 5, pool: ['ninja', 'ghoul', 'feral', 'ganger'] },
  { at: '5 AM', name: 'Last call', n: 4, pool: ['sec', 'orc', 'ninja', 'hound'], boss: 'blade' }
];
const shiftOn = () => !!(G.arena && G.night);
const nightHour = N => Math.min(NIGHT.length - 1, Math.floor(N.t / HOUR));
/** The clock on the wall: 10:00 PM to 6:00 AM */
function nightClock(N) {
  const m = Math.min(NIGHT.length * 60, Math.floor((N.t / HOUR) * 60)),
    h = (22 + Math.floor(m / 60)) % 24;
  return ((h + 11) % 12) + 1 + ':' + String(m % 60).padStart(2, '0') + (h >= 12 ? ' PM' : ' AM');
}

function nightStart(coop) {
  G.diff = G.pendDiff;
  G.challenge = null; // no modifier, no seed
  G.rngW = G.rngP = null;
  arenaCrew(coop, 4, 6, 3);
  const S = Object.assign({}, DEN, {
    name: 'Night Shift',
    sub: 'Hold the block until dawn',
    len: W + 960,
    weather: 'rain',
    waves: [],
    signs: [
      ['24H', '#45d2ff'],
      ['NOODLE', '#ff3d8b'],
      ['PAWN', '#ffc63d'],
      ['HOTEL', '#b98cff'],
      ['SOYCAF', '#ff6a3d']
    ]
  });
  G.night = { t: 0, h: -1, S, light: null, spawnT: 60, seen: 0, perk: false, dawn: 0 };
  G.bg = genBg(S, 7411);
  makeRain(true);
  placeRunners(S.len / 2 - 20);
  G.camX = S.len / 2 - W / 2;
  G.pcamX = G.camX;
  nightHourStart(0);
  setMode('play');
  tip(
    'night',
    'Night Shift: hold the block until 6 AM. The street runs both ways, and vending machines come back every hour.',
    'Night Shift: hold the block until 6 AM. The street runs both ways, and vending machines come back every hour.'
  );
}
function nightHourStart(h) {
  const N = G.night,
    H0 = NIGHT[h];
  N.h = h;
  G.awave = h + 1;
  G.stage = Math.min(4, h >> 1); // the later it is, the tougher they come
  N.spawnT = 100; // a breath at the top of each hour
  N.light = H0.sweep ? { x: G.camX + W * 0.8, y: (FY0 + FY1) / 2, hot: 0 } : null;
  if (h > 0) {
    const pts = 200 + h * 100;
    G.score += pts;
    G.banner = 130;
  } else G.banner = 150;
  if (H0.boss) {
    const e = spawnEnemy(H0.boss, 1);
    e.inv = 40;
  }
  for (const f of [0.2, 0.5, 0.8]) {
    const x = Math.round(N.S.len * f);
    if (!G.ents.some(e => e.kind === 'vend' && e.state !== 'dead' && Math.abs(e.x - x) < 30))
      spawnPassive('vend', x, 182);
    if (G.props.length < 7 && !G.props.some(o => Math.abs(o.x - x) < 90))
      G.props.push(
        h % 2 ? { kind: 'drum', x: x + 60, y: FY1 - 12, z: 0 } : clubProp(pick(CLUB_KINDS), x + 50, FY0 + 40)
      );
  }
  if (H0.sweep) sfx.cue('siren');
  musicPlay(H0.boss || H0.sweep ? 'boss' : h < 2 ? 'den' : 'd' + Math.min(4, h - 1));
  N.perk = h === 2 || h === 4 || h === 6;
}
function nightTick() {
  const N = G.night;
  if (N.dawn > 0) {
    if (--N.dawn === 0) nightEnd(true);
    return;
  }
  N.t++;
  if (N.t >= HOUR * NIGHT.length) return nightDawn();
  const h = nightHour(N);
  if (h !== N.h) nightHourStart(h);
  // the hour's perk comes once its banner has been read, never on top of a runner mid-blow
  if (N.perk && N.t % HOUR === 70) {
    N.perk = false;
    offerPerks();
    return;
  }
  const H0 = NIGHT[N.h],
    foes = G.ents.filter(e => e.team === 1 && e.state !== 'dead' && !e.d.passive),
    want = H0.n + Math.min(3, PL.length - 1) + (N.light && N.light.hot > 0 ? 2 : 0);
  if (N.spawnT > 0) N.spawnT--;
  else if (foes.length < want) {
    spawnEnemy(pick(H0.pool), Math.random() < 0.5 ? -1 : 1);
    N.spawnT = N.light && N.light.hot > 0 ? 30 : Math.max(28, 62 - N.h * 4);
  }
  if (N.light) nightLight(N.light);
}
const LIGHT = { rx: 52, ry: 17 }; // the searchlight's pool on the road
const inLight = (L, p) => ((p.x - L.x) / LIGHT.rx) ** 2 + ((p.y - L.y) / LIGHT.ry) ** 2 < 1 && p.z < 60;
/** The helicopter's light hunts the nearest runner, slower than they run. Caught in it, more cops come. */
function nightLight(L) {
  const a = alive();
  if (!a.length) return;
  const p = a.reduce((b, q) => (Math.abs(q.x - L.x) < Math.abs(b.x - L.x) ? q : b));
  // it overshoots and swings back, so it can be read and slipped
  const tx = p.x + Math.sin(G.t * 0.021) * 90,
    ty = p.y + Math.sin(G.t * 0.034) * 16;
  L.x += clamp(tx - L.x, -1.25, 1.25);
  L.y = clamp(L.y + clamp(ty - L.y, -0.5, 0.5), FY0 + 8, FY1 - 4);
  if (a.some(q => inLight(L, q))) {
    if (L.hot <= 0) {
      G.texts.push({ x: p.x, y: p.y, z: 78, s: 'SPOTTED', c: '#ff3d4a', life: 50 });
      sfx.click();
    }
    L.hot = 150;
  } else if (L.hot > 0) L.hot--;
}
/** Six o'clock: whoever is left runs for it. */
function nightDawn() {
  const N = G.night;
  N.t = HOUR * NIGHT.length;
  N.dawn = 200;
  N.light = null;
  for (const e of G.ents.slice()) if (e.team === 1 && e.state !== 'dead' && !e.d.passive) kill(e, 1, {});
  G.slow = 0;
  G.ko = null;
  G.score += 3000 + active().reduce((t, p) => t + p.lives, 0) * 500;
  G.texts.push({
    x: G.camX + W / 2,
    y: 150,
    z: 0,
    s: 'DAWN',
    c: '#ffc63d',
    life: 170,
    big: true
  });
  sfx.level();
  musicPlay('title');
}
/** How far the sky has turned: 0 in the dark, 1 at six o'clock. The last hour of the shift. */
const nightDawnK = N => clamp((N.t / HOUR - (NIGHT.length - 1)) * 1.1 - 0.1, 0, 1);
function nightEnd(win) {
  const N = G.night,
    rec = store.load('cs_night') || {},
    best = isObj(rec.best) && rec.best.score >= 0 ? rec.best : null,
    hours = win ? NIGHT.length : N.h,
    clock = nightClock(N),
    first = !best || G.score > best.score;
  store.set('cs_night', {
    runs: (rec.runs || 0) + 1,
    dawns: (rec.dawns || 0) + (win ? 1 : 0),
    best: first ? { score: G.score, clock, dawn: win, diff: G.diff, coop: G.coop, date: dayId() } : best
  });
  logRun('Night Shift', win ? 'Held until dawn' : 'Fell at ' + clock, G.score.toLocaleString() + ' pts');
  if (win) feat('dawn');
  G.nightres = { win, clock, hours, score: G.score, best: first, prev: best };
  musicPlay(win ? 'title' : null);
  setMode('nightover');
}
/** The searchlight, drawn on the road with its beam above it (over the 3D street through r3Affine). */
function drawNightLight() {
  const N = shiftOn() ? G.night : null,
    L = N && N.light;
  if (!L) return;
  const x = L.x - G.camX,
    hot = L.hot > 0,
    c = hot ? '255,120,110' : '190,225,255';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const top = L.y - 230,
    b = ctx.createLinearGradient(0, top, 0, L.y);
  b.addColorStop(0, `rgba(${c},0)`);
  b.addColorStop(1, `rgba(${c},0.16)`);
  ctx.fillStyle = b;
  ctx.beginPath();
  ctx.moveTo(x + 34, top);
  ctx.lineTo(x + 42, top);
  ctx.lineTo(x + LIGHT.rx, L.y);
  ctx.lineTo(x - LIGHT.rx, L.y);
  ctx.fill();
  ctx.fillStyle = `rgba(${c},${hot && !RM ? 0.24 + 0.08 * Math.sin(G.t * 0.4) : 0.24})`;
  ctx.beginPath();
  ctx.ellipse(x, L.y, LIGHT.rx, LIGHT.ry, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = `rgba(${c},0.75)`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/* ---------- screens ---------- */
function nightPickHtml() {
  const rec = store.load('cs_night') || {},
    b = isObj(rec.best) ? rec.best : null;
  return `<div class="card"><h2>Night Shift</h2>
    <p>Hold one block from 10 PM until dawn. Six minutes, three lives, and a different crowd every hour. The police sweep the street at 3 AM: keep out of the searchlight. Perks at midnight, two and four.</p>
    ${diffRow()}
    <div class="row"><button class="btn go" data-a="night1">Start solo</button><button class="btn ghost" data-a="night2">Start co-op · ${crewN(true)}</button><button class="btn ghost" data-a="modes">Back</button></div>
    <p class="ds">${b ? `Best: ${Number(b.score).toLocaleString()} points, ${b.dawn ? 'held until dawn' : 'fell at ' + esc(b.clock)} on ${(DIFF[b.diff] || DIFF[1]).name}.${rec.dawns ? ` ${rec.dawns} dawn${rec.dawns === 1 ? '' : 's'} seen.` : ''}` : 'Nobody has held this block until dawn yet.'}</p>
    ${archHtml()}</div>`;
}
function nightShareLine() {
  const r = G.nightres || {};
  return `Cyber City Tactics Night Shift: ${r.win ? 'held the block until dawn' : 'made it to ' + r.clock}, ${(r.score || 0).toLocaleString()} points (${DIFF[G.diff].name}, ${G.coop ? 'co-op' : 'solo'}). Take a shift: ${HOME}`;
}
function nightOverHtml() {
  const r = G.nightres || {};
  return `<div class="card"><h1>${r.win ? 'Dawn' : r.clock}</h1>
    <p>${r.win ? 'The sun is up and the block is still yours.' : `The block took you at ${r.clock}. Dawn is at 6:00 AM.`} ${(r.score || 0).toLocaleString()} points.${r.best ? ' Your best shift yet.' : r.prev ? ` Your best is ${Number(r.prev.score).toLocaleString()}.` : ''}</p>
    <div class="row"><button class="btn" data-a="nightagain">Work another shift</button><button class="btn ghost" data-a="nightpick">Change setup</button><button class="btn ghost" data-a="quit">Title</button></div>
    ${statsHtml()}
    <h3>Share</h3><div class="sharebox" id="shareTxt">${esc(nightShareLine())}</div>
    <div class="row"><button class="btn sm" data-a="copyshare" id="copyBtn">Copy</button></div></div>`;
}
