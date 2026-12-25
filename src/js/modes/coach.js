/* Cyber City Tactics · src/js/modes/coach.js
 * The first five minutes. A new player who presses Play goes straight to the street, and the controls come to
 * them: a keycap over the runner's head at the moment it's useful (punch when somebody is in reach, dodge as
 * a swing winds up, the medkit when they're hurt), ticked off once done and never shown again.
 * Nothing waits for it and nothing blocks: ignore a prompt and it steps aside. Juno's fourteen drills
 * (modes/training.js) are still there for anyone who wants the full lesson.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
// nobody has played here yet: no save, no training, and never asked about it
const newHere = () =>
  !prefs.trained && !(prefs.seen && prefs.seen.trainoffer) && !store.load('cs_save3') && !gauntOn();
const COACH_GAP = 34, // steps between one prompt and the next
  COACH_SNOOZE = 420; // a prompt nobody follows steps aside after this long
const coachFoe = (p, dx, dy, f) =>
  G.ents.find(
    e =>
      e.team === 1 &&
      e.state !== 'dead' &&
      !(e.d && e.d.passive) &&
      Math.abs(e.x - p.x) < dx &&
      Math.abs(e.y - p.y) < (dy || 99) &&
      (!f || f(e))
  );
// In the order they matter. ready: worth showing right now. done: they did it. now: can't wait its turn.
const COACH = [
  { id: 'move', act: 'move', s: 'Move', ready: () => true, done: (p, c) => c.dist > 70 },
  {
    id: 'punch',
    act: 'punch',
    n: 3,
    s: 'Punch, punch, uppercut',
    ready: p => coachFoe(p, 70, 26),
    done: p => p.state === 'upper'
  },
  {
    id: 'dodge',
    act: 'dodge',
    s: 'Dodge the swing',
    now: true,
    slow: true,
    after: 'punch',
    ready: p => coachFoe(p, 48, 14, e => e.state === 'windup'),
    done: p => p.state === 'roll'
  },
  {
    id: 'item',
    asked: true, // only counts once it has been shown
    act: 'item',
    s: 'Use a medkit',
    now: true,
    ready: p => p.hp < p.maxHp * 0.5 && PARTY.med > 0,
    start: (p, c) => (c.med = PARTY.med),
    done: (p, c) => PARTY.med < c.med
  },
  {
    id: 'throw',
    asked: true,
    act: 'throw',
    s: 'Pick a direction and throw',
    now: true,
    ready: p => p.state === 'grab',
    done: (p, c) => c.t > 6 && p.state !== 'grab'
  },
  {
    id: 'grab',
    act: 'move',
    s: 'Dazed: walk into it to grab',
    now: true,
    after: 'dodge',
    ready: p => coachFoe(p, 70, 20, e => e.dazeUntil > G.t),
    done: p => p.state === 'grab'
  },
  {
    id: 'kick',
    act: 'kick',
    s: 'Kick',
    after: 'punch',
    ready: p => coachFoe(p, 60, 20),
    done: p => p.state === 'kick' || p.state === 'jkick'
  },
  {
    id: 'gun',
    act: 'gun',
    s: 'Shoot',
    after: 'kick',
    ready: p => p.eq.gun && p.ammo > 0 && coachFoe(p, 300) && !coachFoe(p, 90),
    done: p => p.state === 'shoot'
  },
  {
    id: 'spell',
    act: 'spell',
    s: 'Cast a spell',
    after: 'gun',
    ready: p => p.mp >= spellCost(p, SPELLS[p.spells[p.spell]]) && coachFoe(p, 240, 40),
    done: p => p.state === 'cast'
  },
  {
    id: 'special',
    asked: true,
    act: 'special',
    s: 'Your special is ready',
    after: 'kick',
    ready: p => (p.sp || 0) >= 100 && coachFoe(p, 160),
    done: p => (p.sp || 0) < 50
  }
];
function coachBegin(si) {
  const go = G.coachNext && !G.ng && !G.coop && prefs.tips !== false;
  G.coachNext = false;
  if (go && si === 0)
    G.coach = { did: {}, tries: {}, cur: null, t: 0, gap: 70, dist: 0, n: 0, ok: 0, cut: true };
  else if (G.coach && si > 1) coachEnd(); // two districts in, they know how to fight
  if (G.coach) prefs.seen.move = 1; // the old written tip says the same thing
  return !!G.coach;
}
function coachEnd() {
  G.coach = null;
  coachGlow(null);
}
// on a phone the prompt also lights the button itself
function coachGlow(act) {
  for (const k in TB) if (TB[k] && TB[k].classList) TB[k].classList.toggle('coach', k === act);
  if (stick && stick.classList) stick.classList.toggle('coach', act === 'move');
}
function coachTick() {
  const c = G.coach,
    p = PL[0];
  if (!c || !p) return;
  if (G.coop || G.arena || G.world || G.training) return coachEnd();
  // the first two fights can hurt, but they can't end the run
  if (G.stage === 0 && G.wave < 2 && p.state !== 'dead') p.hp = Math.max(p.hp, Math.ceil(p.maxHp * 0.3));
  // Juno talks once the first crew is down, not before the player has thrown a punch
  if (c.cut && G.wave > 0 && !G.waveLive) {
    c.cut = false;
    if (cutOpen(0)) return;
  }
  c.dist += Math.abs(p.x - (c.x === undefined ? p.x : c.x));
  c.x = p.x;
  if (c.st !== p.state) {
    c.st = p.state;
    if (p.state === 'punch' || p.state === 'upper') c.n = p.state === 'upper' ? 3 : Math.min(2, c.n + 1);
  }
  if (c.ok > 0) {
    // a moment to see it turn green
    if (--c.ok === 0) {
      c.cur = null;
      c.gap = COACH_GAP;
      coachGlow(null);
      if (COACH.every(s => c.did[s.id])) coachEnd();
    }
    return;
  }
  if (c.gap > 0) c.gap--;
  // doing it unprompted counts just the same: nobody is told to walk while they're walking
  for (const s of COACH) if (s !== c.cur && !c.did[s.id] && !s.asked && s.done(p, c)) c.did[s.id] = 1;
  const open = s =>
    !c.did[s.id] && (c.tries[s.id] || 0) < 3 && (!s.after || c.did[s.after] || c.tries[s.after] >= 3);
  const rush = COACH.find(s => s.now && s !== c.cur && open(s) && s.ready(p, c));
  if (rush && !(c.cur && c.cur.now)) coachShow(rush, p, c);
  if (!c.cur) {
    if (c.gap > 0) return;
    const s = COACH.find(x => open(x) && x.ready(p, c));
    if (s) coachShow(s, p, c);
    return;
  }
  const s = c.cur;
  c.t++;
  if (s.done(p, c)) {
    c.did[s.id] = 1;
    c.ok = 40;
    sfx.click();
    return;
  }
  c.idle = s.ready(p, c) ? 0 : c.idle + 1;
  if (c.idle > (s.now ? 24 : 60) || c.t > COACH_SNOOZE) {
    if (c.t > 90 || s.now) c.tries[s.id] = (c.tries[s.id] || 0) + 1;
    c.cur = null;
    c.gap = COACH_GAP;
    coachGlow(null);
  }
}
function coachShow(s, p, c) {
  c.cur = s;
  c.t = 0;
  c.idle = 0;
  c.n = 0;
  if (s.start) s.start(p, c);
  // the first swings come at them slowly enough to read the key and press it
  if (s.slow) G.slow = Math.max(G.slow, c.tries[s.id] ? 45 : 80);
  coachGlow(s.act === 'throw' ? 'kick' : s.act);
}
/** The keycaps for one action, on whatever the player is holding: [label, ...]. */
function coachCaps(act, n) {
  const one = a =>
    PAD.active
      ? PAD_BTN[a]
      : isTouch()
        ? a === 'item'
          ? 'MED'
          : a === 'special'
            ? '★'
            : a.toUpperCase()
        : keysOf(0, a)[0] || a;
  if (act === 'move')
    return PAD.active
      ? ['Left stick']
      : isTouch()
        ? ['Drag on the left']
        : ['up', 'left', 'down', 'right'].map(one);
  if (act === 'throw') return [one('kick')];
  return Array(n || 1).fill(one(act));
}
function drawCoach() {
  const c = G.coach,
    p = PL[0];
  if (!c || !c.cur || G.cut || G.mode !== 'play' || !p) return;
  const s = c.cur,
    caps = coachCaps(s.act, s.n),
    k = RM ? 1 : Math.min(1, c.t / 8),
    out = c.ok ? Math.min(1, c.ok / 12) : 1,
    size = 15;
  ctx.font = `600 ${size}px Teko, Impact, sans-serif`;
  const ws = caps.map(l => Math.max(20, ctx.measureText(l).width + 11)),
    tw = ws.reduce((a, b) => a + b, 0) + (caps.length - 1) * 4,
    half = Math.max(tw, ctx.measureText(s.s).width * 1.1) / 2 + 6,
    x = clamp(viewX(p.x, p.y), half, W - half),
    y = clamp(viewY(p.x, p.y, (p.z || 0) + 78), 84, 190) + (1 - k) * 8;
  ctx.save();
  ctx.globalAlpha = k * out;
  let cx = x - tw / 2;
  caps.forEach((l, i) => {
    const lit = c.ok > 0 || (s.n && i < c.n),
      w = ws[i];
    // a keycap: dark side, pale face, the letter; green once it's done
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(cx - 1.5, y - 21.5, w + 3, 24);
    ctx.fillStyle = lit ? '#2f8f5b' : '#8d7fb0';
    ctx.fillRect(cx, y - 20, w, 21);
    ctx.fillStyle = lit ? '#7dffb0' : '#efe9ff';
    ctx.fillRect(cx, y - 20, w, 18);
    txt(l, cx + w / 2, y - 5.5, size, '#0c0a14', 'center', false);
    cx += w + 4;
  });
  txt(s.s, x, y + 16, size + 1, c.ok ? '#7dffb0' : '#ffffff', 'center');
  ctx.restore();
}
