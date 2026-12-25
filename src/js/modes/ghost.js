/* Cyber City Tactics · src/js/modes/ghost.js
 * Ghost races on the driving jobs. Your best run of each job is kept as the path you rode, and rides beside you
 * as a see-through bike the next time. A finished run can be sent to a friend as a link: opening it lines their
 * ghost up against you.
 *
 * Only where the rider was is recorded, four times a second, so nothing depends on the run replaying the same:
 * the traffic is yours, the line is theirs. A code is CCR1.<job>.<runner>.<steps, base 36>.<path>, two
 * characters a sample (how far along, which lane), about 900 in all. It comes from other people, so
 * ghostParse() checks every part of it before anything uses it.
 * GHOST is this device's own: it isn't in G, so an online partner's screen never needs it.
 * Loaded as a classic script after drive.js: every file shares one global scope. */
'use strict';
const GH_STEP = 15, // game steps between samples
  GH_DX = 2, // pixels along the road per unit
  GH_X0 = 90, // where startDrive() lines everyone up
  GH_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const GHOST = {
  rec: null, // the run being ridden: { q, path }, q the x the path adds up to so far
  run: null, // the ghost on the road: { job, arch, time, xs, ys, mine }
  e: null, // the figure drawn for it (never in G.ents, so nothing can hit it)
  last: '' // the code of the run that just finished, to share
};
const ghostLaneY = c => DRIVE.top + (c / 63) * (DRIVE.bot - DRIVE.top);
/** One sample onto the path. Rounding carries over, so the path never drifts from the ride. */
function ghostSample(p) {
  const R = GHOST.rec;
  if (!R) return;
  const dx = clamp(Math.round((p.x - R.q) / GH_DX), 0, 63),
    ly = clamp(Math.round(((p.y - DRIVE.top) / (DRIVE.bot - DRIVE.top)) * 63), 0, 63);
  R.q += dx * GH_DX;
  R.path += GH_ABC[dx] + GH_ABC[ly];
}
const ghostCode = (job, arch, time, path) => `CCR1.${job}.${arch}.${time.toString(36)}.${path}`;
/** A ghost from its code or a link holding one; null unless every part of it is what a real run would write. */
function ghostParse(raw) {
  const m = String(raw || '')
    .slice(0, 4000)
    .match(/CCR1\.([a-z]{1,12})\.([a-z]{1,12})\.([0-9a-z]{1,4})\.([A-Za-z0-9_-]{20,2000})/);
  if (!m) return null;
  const [code, job, arch, t36, path] = m,
    J = Object.prototype.hasOwnProperty.call(DRIVE_JOBS, job) && DRIVE_JOBS[job],
    time = parseInt(t36, 36);
  if (!J || !Object.prototype.hasOwnProperty.call(ARCH, arch) || path.length % 2) return null;
  // the length has to match the time, and the time has to fit on the job's clock
  if (!(time > 0 && time <= J.time) || Math.abs(path.length / 2 - time / GH_STEP) > 2) return null;
  const xs = [GH_X0],
    ys = [212];
  for (let i = 0; i < path.length; i += 2) {
    xs.push(xs[xs.length - 1] + GH_ABC.indexOf(path[i]) * GH_DX);
    ys.push(ghostLaneY(GH_ABC.indexOf(path[i + 1])));
  }
  // and it has to have crossed the line
  if (xs[xs.length - 1] < J.len - 200) return null;
  return { code, job, arch, time, xs, ys };
}
/** Your own best run of a job, if one was kept. */
function ghostBest(job) {
  const s = store.load('cs_ghosts'),
    g = isObj(s) && Object.prototype.hasOwnProperty.call(s, job) ? ghostParse(s[job]) : null;
  return g && g.job === job ? g : null;
}
/** A friend's code: remember it for the Jobs board. */
function ghostTake(raw) {
  const g = ghostParse(raw);
  if (!g) return false;
  G.ghostPre = g.code;
  return true;
}
function ghostRace() {
  const g = ghostParse(G.ghostPre);
  if (!g) return;
  cjobClear();
  startDrive(g.job, false);
}
/** Called as a driving job starts: begin recording, and put a ghost on the road if there is one. */
function ghostStart(id) {
  GHOST.rec = { q: GH_X0, path: '' };
  GHOST.run = GHOST.e = null;
  GHOST.last = '';
  if (NET.live) return;
  const f = ghostParse(G.ghostPre),
    run = f && f.job === id ? Object.assign(f, { mine: false }) : prefs.ghosts !== false && ghostBest(id);
  if (!run) return;
  if (run.mine === undefined) run.mine = true;
  GHOST.run = run;
  const e = newRunner(0);
  applyArch(e, run.arch);
  e.coat = 'sig';
  e.trail = 'none';
  e.pal = Object.assign({}, PALS[0], { coat: '#5fb8d8', acc: '#9fe9ff', hair: '#bff3ff' });
  e.spectral = true;
  e.name = run.mine ? 'YOUR BEST' : 'GHOST';
  driveMount(e);
  e.bk.car = !!DRIVE_JOBS[id].car;
  e.x = GH_X0;
  e.y = 212;
  GHOST.e = e;
}
/** Once a step, after the riders have moved. */
function ghostTick() {
  const t = G.dtime;
  if (!G.drive.done && t % GH_STEP === 0) ghostSample(PL[0]);
  const g = GHOST.run,
    e = GHOST.e;
  if (!g || !e) return;
  const k = t / GH_STEP,
    i = Math.floor(k),
    n = g.xs.length - 1,
    x0 = e.x;
  e.px = e.x;
  e.py = e.y;
  if (i < n) {
    e.x = g.xs[i] + (g.xs[i + 1] - g.xs[i]) * (k - i);
    e.y = g.ys[i] + (g.ys[i + 1] - g.ys[i]) * (k - i);
  } else e.x += DRIVE.cruise; // over the line: it rides on out of the picture
  e.walk += Math.max(0, e.x - x0);
  e.bk.v = Math.max(1, e.x - x0);
  e.t++;
}
/** Steps between you and the ghost at this spot on the road: below zero, you're ahead. */
function ghostGap() {
  const g = GHOST.run;
  if (!g || !PL[0]) return null;
  const x = PL[0].x;
  let lo = 0,
    hi = g.xs.length - 1;
  if (x >= g.xs[hi]) return G.dtime - g.time;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (g.xs[m] <= x) lo = m;
    else hi = m;
  }
  const d = g.xs[hi] - g.xs[lo];
  return G.dtime - (lo + (d > 0 ? clamp((x - g.xs[lo]) / d, 0, 1) : 0)) * GH_STEP;
}
/** The run is over: keep its path if it's the best yet, and say how it went against the ghost. */
function ghostFinish(win, best) {
  const R = GHOST.rec,
    g = GHOST.run,
    job = G.drive.id;
  GHOST.rec = null;
  let res = null;
  if (win && R && R.path) {
    const code = ghostCode(job, PL[0].arch, G.dtime, R.path);
    // a run that can't be read back (a hop past the edge of a sample) is never handed out
    if (ghostParse(code)) {
      GHOST.last = code;
      if (best || !ghostBest(job)) {
        const s = store.load('cs_ghosts');
        store.set('cs_ghosts', Object.assign({}, isObj(s) ? s : {}, { [job]: code }));
      }
    }
  }
  if (g) {
    res = { mine: g.mine, time: g.time, gap: win ? G.dtime - g.time : null };
    if (win && !g.mine && res.gap < 0) feat('tail');
  }
  return res;
}
const ghostLink = () => (GHOST.last ? HOME + '?ghost=' + GHOST.last : '');
/** A ghost link opened: straight to the Jobs board with the race on top. True if there was one. */
function ghostFromLink(qs) {
  if (!ghostTake(qs.get('ghost'))) return false;
  setMode('jobs');
  return true;
}

/* ---------- on the road ---------- */
/** The 2D view's ghost (the 3D view draws the same figure see-through: r3UpdateFigs). */
function drawGhost() {
  const e = GHOST.e;
  if (!G.drive || !e || e.x < G.camX - 60 || e.x > G.camX + W + 60) return;
  ctx.save();
  ctx.globalAlpha = 0.42;
  drawBike(e);
  drawFig(e);
  ctx.restore();
  ctx.globalAlpha = 1;
}
/** Its name over it, or an arrow at the edge of the screen when it's out of sight. */
function drawGhostTag() {
  const e = GHOST.e;
  if (!G.drive || !e || G.mode === 'driveover') return;
  const off = e.x < G.camX - 10 ? -1 : e.x > G.camX + W + 10 ? 1 : 0;
  if (off)
    txt(
      off < 0 ? '◀ GHOST' : 'GHOST ▶',
      off < 0 ? 8 : W - 8,
      BAND + 128,
      11,
      '#9fe9ff',
      off < 0 ? 'left' : 'right'
    );
  else txt(e.name, viewX(e.x, e.y), BAND + viewY(e.x, e.y, 66), 10, '#9fe9ff', 'center');
}

/* ---------- screens ---------- */
/** The top of the Jobs board: a friend's ghost waiting, or the box to paste one into. */
function ghostBoardHtml() {
  const g = ghostParse(G.ghostPre);
  if (g) {
    const b = ghostBest(g.job);
    return `<div class="job" style="border-color:var(--mana)"><b>A friend's ghost is waiting on ${esc(DRIVE_JOBS[g.job].name)}</b>
    <span style="color:var(--muted);font-size:13px">${esc(ARCH[g.arch].name)}, across in ${fmtSplit(g.time)}.${b ? ` Your best is ${fmtSplit(b.time)}.` : ' You have no finished run there yet.'}</span>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-a="ghostgo">Race it</button><button class="btn sm ghost" data-a="ghostdrop">Clear it</button></div></div>`;
  }
  return `<div class="job"><b>Race a friend's ghost</b><span style="color:var(--muted);font-size:13px">Paste the link they sent. Finish any driving job to get one of your own.</span>
    <div class="row" style="align-items:center"><input id="ghostCode" class="seedin wide" placeholder="Ghost link" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000" aria-label="Ghost link or code"><button class="btn sm" data-a="ghostseed">Line it up</button></div>
    ${G.ghostErr ? '<span style="color:var(--neon);font-size:13px">That link has no ghost in it. Copy the whole thing and try again.</span>' : ''}</div>`;
}
/** Under the results: how you did against the ghost, and the link to send. */
function ghostOverHtml(r) {
  const g = r.ghost,
    who = g && (g.mine ? 'your best run' : 'the ghost');
  return `${g ? `<p>${g.gap === null ? `${g.mine ? 'Your best run' : 'The ghost'} got across in ${fmtSplit(g.time)}.` : g.gap < 0 ? `<b style="color:var(--ok)">You beat ${who} by ${(-g.gap / 60).toFixed(1)} seconds.</b>` : `${(g.gap / 60).toFixed(1)} seconds behind ${who}.`}</p>` : ''}${
    GHOST.last
      ? `<div class="job"><b>Send this run as a ghost</b><span style="color:var(--muted);font-size:13px">Whoever opens the link races you on the same job.</span><div class="row" style="margin-top:6px"><button class="btn sm ghost" data-a="copyghost" id="ghostBtn">Copy ghost link</button></div></div>`
      : ''
  }`;
}
