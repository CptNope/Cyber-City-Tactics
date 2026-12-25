/* Cyber City Tactics · src/js/modes/bossrush.js
 * Boss rush: the campaign's seven bosses back to back, each on their own street, against the clock. A perk and a
 * patch-up between each. Finishing the campaign unlocks it. The best time is kept per difficulty, solo and
 * co-op apart, with a split for every boss, so each kill says how far ahead of your best run you are.
 *
 * It runs on the Arena's rules (G.arena is set: one screen, three lives, the Arena's perks); G.rush holds the
 * run: { i, t, splits, ref }. The clock counts game steps while a boss is up, so menus, perk picks and slow
 * frames never cost time. arenaTick() and arenaOver() hand over to rushTick() and rushEnd() while it's on.
 * Loaded as a classic script after arena.js: every file shares one global scope. */
'use strict';
const RUSH = ['troll', 'blade', 'saint', 'vesper', 'archmage', 'blackice', 'crane']; // each on the street of STAGES[i]
const rushOn = () => !!(G.arena && G.rush);
const rushOpen = () => !!LEG.feats.win;
const rushKey = () => G.diff + (G.coop ? 'c' : '');
/** m:ss.t from game steps (60 a second) */
const fmtSplit = f => {
  const s = Math.max(0, f) / 60;
  return Math.floor(s / 60) + ':' + (Math.floor((s % 60) * 10) / 10).toFixed(1).padStart(4, '0');
};
const fmtGap = f => (f <= 0 ? '−' : '+') + (Math.abs(f) / 60).toFixed(1) + 's';
/** The kept records, with anything that isn't one left out. */
function rushBests() {
  const rec = store.load('cs_rush'),
    out = {};
  if (rec && isObj(rec.best))
    for (const k of Object.keys(rec.best)) {
      const b = rec.best[k];
      if (
        /^[0-2]c?$/.test(k) &&
        isObj(b) &&
        b.t > 0 &&
        Array.isArray(b.splits) &&
        b.splits.length === RUSH.length
      )
        out[k] = b; // a time from when there were six bosses isn't comparable
    }
  return out;
}

function rushStart(coop) {
  if (!rushOpen()) return false;
  G.diff = G.pendDiff;
  G.challenge = null; // no modifier, no seed
  G.rngW = G.rngP = null;
  arenaCrew(coop, 6, 8, 4);
  G.rush = { i: -1, t: 0, splits: [], ref: null };
  const best = rushBests()[rushKey()];
  if (best) G.rush.ref = best.splits.slice(0, RUSH.length);
  G.nextWaveT = 60;
  rushStreet(0);
  setMode('play');
  tip(
    'rush',
    'Boss rush: seven bosses, one clock. It only runs while a boss is up. Spend your points from CHAR first.',
    'Boss rush: seven bosses, one clock. It only runs while a boss is up. Press C to spend your points first.'
  );
  return true;
}
/** Set the next boss's street, with something to throw on it. */
function rushStreet(i) {
  const S = STAGES[i];
  G.theme = i;
  G.stage = i;
  G.bg = genBg(S, 3000 + i * 77);
  G.ents = G.ents.filter(e => e.kind === 'player' || e.kind === 'ally');
  G.projs = [];
  G.fx = [];
  G.props = [];
  G.picks = [];
  G.ko = null;
  makeRain(S.rain || S.weather === 'sleet');
  placeRunners(150);
  G.props.push(
    { kind: 'drum', x: W * 0.45, y: FY0 + 26, z: 0 },
    { kind: 'crate', x: W * 0.62, y: FY1 - 10, z: 0 },
    clubProp(CLUB_KINDS[i % CLUB_KINDS.length], W * 0.5, FY0 + 52)
  );
  spawnPassive('vend', W * 0.3, 182);
  G.fade = 1;
  musicPlay('d' + i);
}
function rushNext() {
  const R = G.rush;
  R.i++;
  G.awave = R.i + 1;
  if (R.i > 0) rushStreet(R.i);
  const e = spawnEnemy(RUSH[R.i], 1);
  e.x = W - 40;
  e.y = (FY0 + FY1) / 2;
  e.inv = 40;
  // a crew of three or four meets the boss's own people too
  for (let k = 2; k < PL.length; k++) spawnEnemy('ganger', k % 2 ? -1 : 1);
  G.waveLive = true;
  G.banner = -120;
  musicPlay('boss');
}
function rushTick() {
  const R = G.rush;
  if (G.waveLive) {
    R.t++;
    if (!G.ents.some(e => e.d && e.d.boss && e.team === 1 && e.state !== 'dead')) rushDown();
    return;
  }
  if (G.nextWaveT > 0 && --G.nextWaveT === 0) {
    if (R.i < 0) rushNext();
    else if (R.i >= RUSH.length - 1) rushEnd(true);
    else offerPerks();
  }
}
/** A boss is down: whoever came with them goes down too, the split goes up, the crew gets patched up. */
function rushDown() {
  const R = G.rush;
  G.waveLive = false;
  R.splits.push(R.t);
  for (const e of G.ents.slice()) if (e.team === 1 && e.state !== 'dead' && !e.d.passive) kill(e, 1, {});
  for (const p of active()) {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5));
    p.mp = p.maxMp;
    p.ammo += 6;
  }
  const ref = R.ref && R.ref[R.i],
    gap = ref ? R.t - ref : null;
  G.texts.push({
    x: G.camX + W / 2,
    y: 160,
    z: 0,
    s: fmtSplit(R.t) + (gap === null ? '' : '  ' + fmtGap(gap)),
    c: gap === null ? '#ffc63d' : gap <= 0 ? '#7dffb0' : '#ff8a5c',
    life: 130,
    big: true
  });
  G.nextWaveT = 130;
}
function rushEnd(win) {
  const R = G.rush,
    rec = store.load('cs_rush') || {},
    best = rushBests(),
    k = rushKey(),
    prev = best[k],
    first = win && (!prev || R.t < prev.t);
  if (first) best[k] = { t: R.t, splits: R.splits.slice(), arch: PL[0].arch, date: dayId() };
  store.set('cs_rush', { best, runs: (rec.runs || 0) + 1 });
  logRun(
    'Boss rush',
    win ? 'All seven down' : 'Fell to ' + DEF[RUSH[Math.max(0, R.i)]].name,
    win ? fmtSplit(R.t) : R.splits.length + ' of ' + RUSH.length
  );
  if (win) feat('rush');
  G.rushres = { win, t: R.t, splits: R.splits.slice(), i: Math.max(0, R.i), best: first, prev: prev || null };
  musicPlay(win ? 'title' : null);
  setMode('rushover');
}

/* ---------- screens ---------- */
const diffRow = () =>
  `<div class="row" role="group" aria-label="Difficulty">${DIFF.map((d, i) => `<button class="btn sm${G.pendDiff === i ? '' : ' ghost'}" data-a="diff:${i}" aria-pressed="${G.pendDiff === i}">${d.name}</button>`).join('')}</div>`;
function rushPickHtml() {
  const best = rushBests(),
    b1 = best[G.pendDiff],
    b2 = best[G.pendDiff + 'c'];
  if (!rushOpen())
    return `<div class="card"><h2>Boss rush</h2><p>Seven bosses, one clock. Finish the campaign once and it opens.</p>
    <div class="row"><button class="btn" data-a="${store.load('cs_save3') ? 'cont' : 'pick'}">${store.load('cs_save3') ? 'Continue the campaign' : 'Start a campaign'}</button><button class="btn ghost" data-a="modes">Back</button></div></div>`;
  return `<div class="card"><h2>Boss rush</h2>
    <p>${RUSH.map(k => esc(DEF[k].name)).join(', ')}. Back to back, each on their own street, three lives, a perk between each. The clock only runs while a boss is up.</p>
    ${diffRow()}
    <div class="row"><button class="btn go" data-a="rush1">Start solo</button><button class="btn ghost" data-a="rush2">Start co-op · ${crewN(true)}</button><button class="btn ghost" data-a="modes">Back</button></div>
    <p class="ds">${b1 || b2 ? `Best on ${DIFF[G.pendDiff].name}: ${[b1 && fmtSplit(b1.t) + ' solo', b2 && fmtSplit(b2.t) + ' co-op'].filter(Boolean).join(', ')}.` : `No time on ${DIFF[G.pendDiff].name} yet.`}</p>
    ${archHtml()}</div>`;
}
function rushShareLine() {
  const r = G.rushres || { splits: [] },
    how = `${DIFF[G.diff].name}, ${G.coop ? 'co-op' : 'solo'}`;
  return r.win
    ? `Cyber City Tactics boss rush: all seven bosses in ${fmtSplit(r.t)} (${how}). Beat it: ${HOME}`
    : `Cyber City Tactics boss rush: ${r.splits.length} of ${RUSH.length} bosses down in ${fmtSplit(r.t)} (${how}). ${HOME}`;
}
function rushOverHtml() {
  const r = G.rushres || { splits: [], i: 0 },
    ref = r.prev && r.prev.splits;
  let last = 0;
  const rows = RUSH.map((k, i) => {
    const s = r.splits[i],
      own = s === undefined ? '' : fmtSplit(s - last),
      gap = s !== undefined && ref && ref[i] ? s - ref[i] : null;
    if (s !== undefined) last = s;
    return `<div class="item"><div><div class="nm">${esc(DEF[k].name)}</div><div class="ds">${s === undefined ? (i === r.i && !r.win ? 'You fell here' : 'Not reached') : 'took ' + own}</div></div><div class="acts">${s === undefined ? '' : `<b>${fmtSplit(s)}</b>${gap === null ? '' : ` <span style="color:${gap <= 0 ? 'var(--ok)' : 'var(--neon)'}">${fmtGap(gap)}</span>`}`}</div></div>`;
  }).join('');
  return `<div class="card"><h1>${r.win ? fmtSplit(r.t) : r.splits.length + ' of ' + RUSH.length}</h1>
    <p>${r.win ? `All seven bosses down on ${DIFF[G.diff].name}.${r.best ? ' Your best time yet.' : r.prev ? ` Your best is ${fmtSplit(r.prev.t)}.` : ''}` : `${esc(DEF[RUSH[r.i]].name)} put you down.${r.prev ? ` Your best full run is ${fmtSplit(r.prev.t)}.` : ''}`}</p>
    <div class="row"><button class="btn" data-a="rushagain">Run it again</button><button class="btn ghost" data-a="rushpick">Change setup</button><button class="btn ghost" data-a="quit">Title</button></div>
    <div class="list">${rows}</div>
    ${statsHtml()}
    <h3>Share</h3><div class="sharebox" id="shareTxt">${esc(rushShareLine())}</div>
    <div class="row"><button class="btn sm" data-a="copyshare" id="copyBtn">Copy</button></div></div>`;
}
