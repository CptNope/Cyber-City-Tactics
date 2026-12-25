/* Cyber City Tactics · src/js/modes/heist.js
 * The Kagemori heist: one job in three stages, built from the jobs that were already here. You pick the way in
 * (a drone through the vents, a VTOL onto the roof, or the front door), and what happens there decides how the
 * vault goes: how high the alarm starts, what's on the lock, how far the drive home is. In the vault you load
 * bags for as long as you dare while the alarm climbs. Then everything you took has to survive the getaway.
 *
 * G.heist is the whole job: { step, way, alarm (0 to 5), bags, val, ... }. The way in runs on STEALTH_JOBS.tower
 * or FLIGHT_JOBS.tower, the drive on DRIVE_JOBS.getaway; when one of those finishes it calls heistStage()
 * instead of its own results card. The lobby and the vault are rooms like a Sprawl building's: G.dun is set, with
 * dun.heist on it. All plain fields, so couch and online co-op need nothing extra.
 * Loaded as a classic script after flight.js: every file shares one global scope. */
'use strict';
const HEIST_WAYS = {
  vents: {
    name: 'Through the vents',
    kind: 'Drone stealth',
    what: 'Fly a drone up through the tower and pull the vault plans. Get in unseen and nobody is waiting for you.',
    gain: 'Quiet start, easier lock'
  },
  roof: {
    name: 'Onto the roof',
    kind: 'Flight, then a brawl',
    what: 'A VTOL drop past the gunship and a fight on the pad. The pilot leaves the car halfway home.',
    gain: 'Alarm 1, shorter getaway'
  },
  front: {
    name: 'Through the front door',
    kind: 'Lobby brawl',
    what: 'Walk in and hit everyone. The lobby chief carries a keycard, and the whole building hears you.',
    gain: 'Alarm 2, no lock, fewer guards'
  }
};
const HEIST = {
  bags: 8,
  load: 200, // steps of standing at the vault to fill one bag
  quiet: 0, // alarm at which nobody is looking for you
  loud: 1700, // steps for the alarm to climb one notch by itself, once it's up
  perBag: 0.3, // and how much each bag adds
  shutter: 900, // steps between the lockdown and the shutters coming down
  leave: 70, // steps in the lift before it goes
  karma: 160
};
const bagWorth = i => 90 + i * 15; // the good stuff is at the back
const heistOn = () => !!G.heist;
const heistRoom = () => (G.dun && G.dun.heist ? G.heist && G.heist.room : null);
const heistStars = H => Math.min(5, Math.floor(H.alarm + 0.001));
// who comes up to the vault, by how high the alarm is
const VAULT_FOES = [
  ['sec', 'sec'],
  ['sec', 'sec', 'drone'],
  ['sec', 'riot', 'drone'],
  ['riot', 'ninja', 'sec'],
  ['ninja', 'riot', 'sec', 'mech'],
  ['mech', 'ninja', 'riot']
];
const LOBBY_WAVES = [
  ['sec', 'sec', 'sec'],
  ['riot', 'sec', 'drone', 'sec'],
  ['riot', 'ninja', 'sec', 'sec']
];

/* ---------- starting, and moving between stages ---------- */
function heistPlan(coop) {
  G.heistCoop = !!coop;
  setMode('heistplan');
}
function heistStart(way, coop) {
  if (!Object.prototype.hasOwnProperty.call(HEIST_WAYS, way)) way = 'vents';
  if (NET.role === 'host' && NET.live) coop = true;
  cjobClear();
  G.heist = null;
  jobCrew(coop); // one crew for the whole job: jobCrew() leaves it alone once G.heist is set
  G.heist = {
    way,
    step: 'way',
    room: null,
    alarm: 0,
    code: false, // the vault plans: an easier lock
    key: false, // the lobby chief's keycard: no lock
    near: way === 'roof', // the car is waiting halfway home
    bags: 0,
    val: 0,
    t: 0,
    k0: 0,
    note: '',
    S: null
  };
  if (way === 'vents') startStealth('tower', coop);
  else if (way === 'roof') startFlight('tower', coop);
  else heistEnter('lobby');
}
/** The crew between stages: off the drone or out of the car, on its feet, patched up. */
function heistPatch() {
  for (const p of PL) {
    p.drone = null;
    p.ride = false;
    p.bk = null;
    p.holding = null;
    p.grab = null;
    if (p.out) {
      p.out = false;
      p.lives = 0;
      p.outX = null;
    }
    const hp = p.state === 'dead' ? 0 : p.hp / (p.maxHp || 1);
    refresh(p);
    p.hp = Math.round(p.maxHp * clamp(hp + 0.35, 0.7, 1));
    p.mp = Math.max(p.mp, Math.round(p.maxMp * 0.6));
    p.ammo = Math.max(p.ammo, 12);
  }
}
/** A stage is over (called by the drone job, the flight, the lobby and the vault): what it means for the next. */
function heistStage(r) {
  const H = G.heist;
  if (!H) return;
  if (H.step === 'way') {
    if (r.down) return heistEnd(false, 'The crew went down before anyone saw the vault.');
    if (H.way === 'vents') {
      // the manager is the one with the phone: dart him and the building stays calmer
      H.alarm = r.win ? Math.max(0, r.alarm - (r.aide ? 1 : 0)) : 3;
      H.code = r.win;
      H.note = !r.win
        ? 'They found the drone and locked the floor. You go up the stairs instead, loud, with no plans.'
        : H.alarm
          ? 'You have the vault plans, but somebody upstairs is asking questions.'
          : 'You have the vault plans and nobody knows. The floor is empty until you touch something.';
    } else if (H.way === 'roof') {
      H.alarm = r.win ? 1 : 3;
      H.near = r.win;
      H.note = r.win
        ? 'The roof is yours. The pilot is leaving the car halfway home.'
        : 'The VTOL went down on the plaza. You climb out, walk in, and the car is a long way off.';
    } else {
      H.alarm = 2;
      H.key = true;
      H.note = 'The lobby chief won’t miss his keycard. The rest of the building is on its way down.';
    }
    H.step = 'vault';
  } else if (H.step === 'vault') {
    if (r.down) return heistEnd(false, 'The crew went down in the vault. The bags stay in the tower.');
    if (!H.bags)
      return heistEnd(false, 'The vault shut before you filled a single bag. You got out, and that’s all.');
    H.step = 'drive';
    H.note =
      heistStars(H) >= 4
        ? 'Every car Kagemori owns is looking for you.'
        : heistStars(H) >= 2
          ? 'They know the car. Keep it moving.'
          : 'They’re only just working out what’s missing.';
  }
  musicPlay('den');
  setMode('heistnext');
}
function heistGo() {
  const H = G.heist;
  if (!H) return;
  if (H.step === 'vault') heistEnter('vault');
  else if (H.step === 'drive') startDrive('getaway', G.coop);
}
// how hard the drive home is: the alarm you left behind, and the weight in the boot
const heistPursuit = () => (G.heist ? 0.55 + 0.2 * heistStars(G.heist) : 1);
const heistWeight = () => (G.heist ? 0.02 + 0.035 * G.heist.bags : 1);
const heistLen = J => (G.heist && G.heist.near ? Math.round(J.len * 0.68) : J.len);

/* ---------- the rooms ---------- */
function heistEnter(room) {
  const H = G.heist,
    vault = room === 'vault';
  G.arena = G.den = G.training = G.world = false;
  G.stage = 1; // a level-4 crew: the tower hits like the Neon Market, and the alarm brings more of them
  resetWorld();
  heistPatch();
  H.room = room;
  H.S = Object.assign({}, STAGES[4], {
    name: vault ? 'The Kagemori vault' : 'The Kagemori lobby',
    sub: vault ? 'Load what you can carry. The lift is your way out' : 'Nobody told them you were coming',
    len: W,
    waves: [],
    props: [],
    passives: [],
    rain: false,
    weather: 'clear'
  });
  G.dun = {
    heist: true,
    b: {
      id: 'heist-' + room,
      type: vault ? 'kvault' : 'klobby',
      name: H.S.name,
      tier: 3,
      seed: vault ? 9601 : 9100,
      dirty: false
    },
    room: 0,
    rooms: 1
  };
  G.bg = genBg(H.S, 9000);
  placeRunners(vault ? W * 0.5 - 70 : 50);
  for (const p of PL) G.ents.push(p);
  if (vault) {
    Object.assign(H, {
      x: Math.round(W / 2),
      open: false,
      openT: 0,
      lockT: 0,
      lockTier: H.code ? 2 : 3,
      hackKind: H.code ? 'trace' : 'wall',
      load: 0,
      loading: false,
      leaveT: 0,
      spawnT: 120,
      lockdown: 0,
      shut: false,
      endT: 0,
      over: false
    });
    if (H.key) heistOpen();
    G.props = [
      { kind: 'crate', x: W - 60, y: FY0 + 30, z: 0 },
      { kind: 'drum', x: W - 130, y: FY1 - 12, z: 0 },
      clubProp('pipe', 96, FY1 - 20)
    ].filter(Boolean);
  } else {
    Object.assign(H, { wave: 0, live: false, nextT: 100, endT: 0, over: false });
    G.props = [
      { kind: 'crate', x: W * 0.62, y: FY0 + 24, z: 0 },
      { kind: 'can', x: W * 0.4, y: FY1 - 14, z: 0 }
    ];
  }
  G.rain = [];
  G.fade = 1;
  G.banner = 150;
  musicPlay(vault && H.alarm < 1 ? 'den' : 'd4');
  setMode('play');
  if (vault)
    tip(
      'heist',
      'Crack the vault, then stand on the gold square to load bags. Every bag brings the alarm up. Stand in the lift on the left when you’ve had enough.',
      'Press J at the vault to crack it, then stand on the gold square to load bags. Every bag brings the alarm up. Stand in the lift on the left when you’ve had enough.'
    );
}
/** One step of whichever room you're in (update.js). */
function heistTick() {
  const H = G.heist;
  if (H.over) {
    if (--H.endT <= 0 && G.mode === 'play') heistStage({ down: H.down, win: !H.down });
    return;
  }
  H.t++;
  if (H.room === 'lobby') lobbyTick(H);
  else vaultTick(H);
}
const heistFoes = () =>
  G.ents.filter(e => e.team === 1 && e.state !== 'dead' && !(e.d && e.d.passive)).length;
function heistShout(s, c, big) {
  G.texts.push({ x: G.camX + W / 2, y: 150, z: 0, s, c, life: 100, big: big !== false });
}
function lobbyTick(H) {
  const foes = heistFoes();
  if (H.live && !foes) {
    H.live = G.waveLive = false;
    H.wave++;
    if (H.wave >= LOBBY_WAVES.length) {
      PARTY.creds += 120;
      heistShout('KEYCARD', '#ffc63d');
      sfx.level();
      H.over = true;
      H.endT = 110;
      return;
    }
    sfx.loot();
    H.nextT = 90;
  }
  if (!H.live && --H.nextT <= 0) {
    H.live = G.waveLive = true;
    crewWave(LOBBY_WAVES[H.wave].map(k => [k, null])).forEach(([k], i) => {
      const e = spawnEnemy(k, i % 2 ? -1 : 1);
      e.x += (i >> 1) * (i % 2 ? -18 : 18);
      // the last man in is the chief: he has the card
      if (H.wave === LOBBY_WAVES.length - 1 && i === 0) {
        e.name = 'Lobby chief';
        e.hp = e.maxHp = Math.round(e.maxHp * 1.5);
      }
    });
  }
}

/* ---------- the vault ---------- */
const inPad = (p, x, y, w, h) => p.z < 12 && Math.abs(p.x - x) < w / 2 && Math.abs(p.y - y) < h / 2;
const LOADPAD = { w: 74, h: 26, y: FY0 + 15 };
const LIFTPAD = { w: 44, h: 28, y: FY0 + 16 };
// the lift: on the left, where no phone button sits over it, and clear of the edge a tilted camera cuts off
const liftX = () => (heistRoom() === 'lobby' ? Math.round(W * 0.77) : 74);
// hands free: standing or walking, not swinging, hurt or on the floor
const handsFree = p => p.state === 'idle' || p.state === 'walk' || p.state === 'run';
/** PUNCH at the locked vault door: true if the press was used (runners.js). */
function heistPunch(p) {
  const H = G.heist;
  if (heistRoom() !== 'vault' || H.open || H.lockT > 0 || H.over || G.mode !== 'play') return false;
  if (!inPad(p, H.x, LOADPAD.y, LOADPAD.w, LOADPAD.h + 8)) return false;
  // someone in your face comes first
  if (
    G.ents.some(
      e =>
        e.team === 1 &&
        e.state !== 'dead' &&
        e.state !== 'down' &&
        !e.d.passive &&
        Math.abs(e.x - p.x) < 34 &&
        Math.abs(e.y - p.y) < 14
    )
  )
    return false;
  startHack({ tier: H.lockTier, name: 'The Kagemori vault', type: 'blacksite' }, H);
  return true;
}
const heistCrackable = p => {
  const H = G.heist;
  return heistRoom() === 'vault' && !H.open && inPad(p, H.x, LOADPAD.y, LOADPAD.w, LOADPAD.h + 8);
};
/** After the lock (hacking.js): the vault opens, or it locks for a few seconds and the alarm goes up. */
function heistHackDone(H) {
  H.vaultDone = false;
  if (H.bonus) return heistOpen();
  H.lockT = 240;
  heistAlarm(0.8);
  heistShout('LOCKED OUT', '#ff3d4a');
}
function heistOpen() {
  const H = G.heist;
  H.open = true;
  H.bonus = false;
  H.openT = G.t;
  heistShout('VAULT OPEN', '#ffc63d');
  sfx.level();
  G.shake = Math.max(G.shake, 4);
}
function heistAlarm(n) {
  const H = G.heist,
    was = heistStars(H);
  H.alarm = Math.min(5, H.alarm + n);
  const now = heistStars(H);
  if (now <= was) return;
  if (now >= 5) {
    H.lockdown = HEIST.shutter;
    heistShout('LOCKDOWN · GET TO THE LIFT', '#ff3d4a');
    sfx.cue('lockdown');
    musicPlay('boss');
    return;
  }
  G.flash = 0.2;
  sfx.cue('alarm');
  heistShout('ALARM ' + now, '#ff3d4a');
  if (was < 1) musicPlay('d4');
}
function vaultTick(H) {
  const up = alive(),
    foes = heistFoes(),
    st = heistStars(H);
  if (H.lockT > 0) H.lockT--;
  // once it's up the alarm only climbs; until then the floor is asleep
  if (H.alarm >= 1 && H.alarm < 5) heistAlarm(1 / HEIST.loud);
  if (H.lockdown > 0 && --H.lockdown === 0) {
    H.shut = true;
    H.load = 0;
    heistShout('THE VAULT IS SHUT', '#ff3d4a');
    sfx.cue('shutter');
    G.shake = 8;
  }
  // guards: nobody at all while it's quiet, then more and harder ones at a time (you already met some of them
  // in the lobby, if that's the way you came)
  const want =
    H.alarm < 1
      ? 0
      : 1 + Math.ceil(st * 0.7) + Math.min(3, PL.length - 1) + (H.shut ? 1 : 0) - (H.key ? 1 : 0);
  if (H.spawnT > 0) H.spawnT--;
  else if (foes < want) {
    spawnEnemy(pick(VAULT_FOES[st]), Math.random() < 0.3 ? -1 : 1);
    H.spawnT = Math.max(50, 150 - st * 20);
  }
  G.waveLive = foes > 0;
  // loading: someone with their hands free on the gold square
  const loaders = up.filter(p => inPad(p, H.x, LOADPAD.y, LOADPAD.w, LOADPAD.h) && handsFree(p)).length;
  H.loading = H.open && !H.shut && H.bags < HEIST.bags && loaders > 0;
  if (H.loading) {
    H.load += 1 + Math.min(2, loaders - 1) * 0.5; // many hands
    if (G.t % 18 === 0) sfx.click();
    if (H.load >= HEIST.load) {
      const v = bagWorth(H.bags);
      H.load = 0;
      H.bags++;
      H.val += v;
      G.texts.push({
        x: H.x,
        y: LOADPAD.y,
        z: 74,
        s: `BAG ${H.bags} · ¥${v}`,
        c: '#ffc63d',
        life: 70
      });
      sfx.coin();
      heistAlarm(H.alarm < 1 ? 0.5 : HEIST.perBag); // the first two bags wake a sleeping floor
      if (H.bags >= HEIST.bags) heistShout('THAT’S ALL OF IT', '#ffc63d');
    }
  }
  // the lift: no leaving empty-handed, unless the vault has shut on you
  G.exitOpen = H.bags > 0 || H.shut;
  const at = G.exitOpen ? up.filter(p => inPad(p, liftX(), LIFTPAD.y, LIFTPAD.w, LIFTPAD.h)) : [];
  H.leaveT = at.some(handsFree) ? H.leaveT + 1 : Math.max(0, H.leaveT - 3);
  if (H.leaveT >= HEIST.leave) {
    H.over = true;
    H.down = false;
    H.endT = 50;
    H.loading = false;
    if (H.bags) heistShout('OUT WITH ¥' + H.val, '#7dffb0');
    sfx.level();
    for (const e of G.ents) if (e.team === 1 && e.state !== 'dead') e.stunT = 200;
  }
}
/** Everyone's down in the lobby or the vault (runners.js). */
function heistDown() {
  const H = G.heist;
  if (H.over) return;
  H.over = true;
  H.down = true;
  H.endT = 100;
  heistShout('BUSTED', '#ff3d4a');
  sfx.boom();
}

/* ---------- the results ---------- */
/** The getaway is over: what's left in the car is what you're paid. */
function heistDriven(D) {
  const share = D.win ? (D.cargo || 0) / 100 : 0;
  heistEnd(
    D.win,
    D.win
      ? ''
      : D.cargoLost
        ? 'The last bag went out of the back window on the causeway.'
        : 'Kagemori boxed the car in. The bags went back up in the lift.',
    share,
    D
  );
}
function heistEnd(win, why, share, D) {
  const H = G.heist,
    got = win ? Math.round(H.val * share) : 0,
    quiet = win && heistStars(H) <= 2,
    bonus = win ? (D && D.takedowns ? D.takedowns * 8 : 0) + (quiet ? 120 : 0) : 0,
    karma = win ? HEIST.karma + H.bags * 12 : H.bags * 4;
  PARTY.creds += got + bonus;
  jobKarma(karma);
  const rec = heistRec();
  const best = win && got > (rec.best || 0);
  if (win) {
    rec.best = Math.max(rec.best || 0, got);
    rec.ways = Object.assign({}, rec.ways, { [H.way]: Math.max((rec.ways || {})[H.way] || 0, got) });
    store.set('cs_heist', rec);
    bump('heists');
    feat('heist');
    if (Object.keys(HEIST_WAYS).every(k => rec.ways[k])) feat('heist3');
    if (H.bags >= HEIST.bags && share >= 0.9) feat('heistall');
  }
  logRun('Job', 'The Kagemori heist', win ? '¥' + got + ' out' : 'Busted');
  G.hresult = {
    win,
    why,
    way: H.way,
    bags: H.bags,
    val: H.val,
    share: Math.round((share || 0) * 100),
    got,
    quiet,
    bonus,
    alarm: heistStars(H),
    drove: !!D,
    karma,
    best,
    coop: G.coop,
    take: jobTake()
  };
  musicPlay('title');
  setMode('heistover');
}
const heistRec = () => {
  const r = store.load('cs_heist');
  return isObj(r) ? r : {};
};

/* ---------- screens ---------- */
/** The job at the top of the board (drive.js). */
function heistJobHtml() {
  const r = heistRec(),
    n = Object.keys(r.ways || {}).filter(k => HEIST_WAYS[k]).length;
  return `<h3>The big one</h3>
    <div class="job"><div class="row" style="justify-content:space-between"><b>The Kagemori heist</b><span class="st" style="color:var(--gold)">Three stages</span></div>
    <span style="color:var(--muted);font-size:13px">Pick a way into the tower, empty the vault for as long as you dare, then drive it all home.${r.best ? ` Your best: ¥${Number(r.best)} out${n ? `, by ${n} of 3 ways in` : ''}.` : ''}</span>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-a="heistplan:1">Plan it solo</button><button class="btn sm ghost" data-a="heistplan:2">Plan it co-op</button></div></div>`;
}
/** The tower, with the three ways in and the vault marked. `on` lights one of them. */
function heistTowerSvg(on, step) {
  const lit = k => (on === k ? 'on' : on ? 'off' : ''),
    rows = [];
  for (let y = 34; y < 196; y += 9)
    for (let x = 0; x < 6; x++)
      if ((x * 7 + y * 3) % 5 > 1) rows.push(`<rect x="${64 + x * 9}" y="${y}" width="5" height="4"/>`);
  return `<svg class="tower" viewBox="0 0 180 230" role="img" aria-label="The Kagemori tower: vents on the left side, a landing pad on the roof, the lobby at street level and the vault in the middle">
    <path class="shell" d="M58 26h64v190H58z M50 176h80v40H50z"/>
    <path class="mast" d="M90 26V6"/><circle class="beacon" cx="90" cy="6" r="2.5"/>
    <g class="win">${rows.join('')}</g>
    <g class="vaultmark ${step === 'vault' ? 'on' : ''}"><circle cx="90" cy="92" r="15"/><circle cx="90" cy="92" r="6"/><path d="M90 77v30M75 92h30"/></g>
    <g class="way ${lit('roof')}"><path d="M10 14C34 4 60 8 76 22"/><path d="M70 14l7 9-11 1"/><path d="M90 26V74"/></g>
    <g class="way ${lit('vents')}"><path d="M12 148H58"/><path d="M50 142l8 6-8 6"/><path d="M58 148H72V104"/></g>
    <g class="way ${lit('front')}"><path d="M14 210H50"/><path d="M42 204l8 6-8 6"/><path d="M50 210H90V110"/></g>
    <g class="way ${step === 'drive' ? 'on' : 'off'}"><path d="M130 210h38"/><path d="M160 204l8 6-8 6"/></g>
    <path class="street" d="M4 217h172"/>
  </svg>`;
}
function heistPlanHtml() {
  const r = heistRec().ways || {};
  return `<div class="card"><p class="eyebrow">Job · The Kagemori heist${G.heistCoop ? ' · co-op' : ''}</p><h2>Pick your way in</h2>
    <div class="heistplan">${heistTowerSvg()}<div class="modes">${Object.keys(HEIST_WAYS)
      .map(k => {
        const w = HEIST_WAYS[k];
        return `<button class="mode" data-a="heistgo:${k}"><b>${esc(w.name)}</b><span>${esc(w.what)}</span><i>${esc(w.gain)}${r[k] ? ` · best ¥${Number(r[k])}` : ''}</i></button>`;
      })
      .join('')}</div></div>
    <p style="font-size:13px;color:var(--muted)">Then the vault: stand at the open door to load bags. Each one is worth more than the last and brings the alarm up. The bags that are still in the car when you get home are your pay.</p>
    <div class="row"><button class="btn ghost" data-a="jobs">Back</button></div></div>`;
}
const heistPips = n =>
  `<span class="pips" aria-label="Alarm ${n} of 5">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
/** Between stages: what just happened, and what it means for the next one. */
function heistNextHtml() {
  const H = G.heist;
  if (!H) return '';
  const st = heistStars(H),
    vault = H.step === 'vault';
  const facts = vault
    ? [
        ['Alarm', heistPips(st)],
        [
          'The lock',
          H.key ? 'Open: you have the keycard' : H.code ? 'You have the plans: easier' : 'Kagemori’s best'
        ],
        ['The drive home', H.near ? 'Short: the car is halfway' : 'The whole way']
      ]
    : [
        ['In the car', `${H.bags} bag${H.bags === 1 ? '' : 's'} · ¥${H.val}`],
        ['Alarm', heistPips(st)],
        ['The drive home', H.near ? 'Short: the car is halfway' : 'The whole way'],
        ['Weight', H.bags >= 6 ? 'Heavy: every hit costs more' : H.bags >= 3 ? 'Loaded' : 'Light']
      ];
  return `<div class="card"><p class="eyebrow">The Kagemori heist · stage ${vault ? 2 : 3} of 3</p><h2>${vault ? 'The vault' : 'The getaway'}</h2>
    <div class="heistplan">${heistTowerSvg(vault ? H.way : 'none', H.step)}<div><p>${esc(H.note)}</p>
    <div class="list">${facts.map(([a, b]) => `<div class="item"><div><div class="nm">${a}</div></div><div class="acts">${b}</div></div>`).join('')}</div></div></div>
    <div class="row"><button class="btn go" data-a="heistnext">${vault ? 'Go to the vault' : 'Drive'}</button><button class="btn ghost" data-a="quit">Walk away</button></div></div>`;
}
function heistOverHtml() {
  const r = G.hresult || {},
    w = HEIST_WAYS[r.way] || HEIST_WAYS.vents;
  const row = (a, b, gold) =>
    `<div class="item"><div><div class="nm">${a}</div></div><div class="acts"${gold ? ' style="color:var(--gold)"' : ''}>${b}</div></div>`;
  return `<div class="card"><p class="eyebrow">Job · The Kagemori heist${r.coop ? ' · co-op' : ''}</p><h1>${r.win ? (r.bags >= HEIST.bags && r.share >= 90 ? 'Cleaned out' : 'Got away') : 'Busted'}</h1>
    <p>${r.win ? `${r.bags} bag${r.bags === 1 ? '' : 's'} out of the tower and ${r.share}% of it home.${r.best ? ' Your best haul yet.' : ''}` : esc(r.why || '')}</p>
    <div class="list">
      ${row('Way in', esc(w.name))}
      ${row('Out of the vault', r.bags ? `${r.bags} of ${HEIST.bags} bags · ¥${r.val}` : 'Nothing')}
      ${r.drove ? row('Made it home', r.win ? `${r.share}% · ¥${r.got}` : 'Nothing') : ''}
      ${r.quiet ? row('Kept it quiet', 'Alarm ' + r.alarm + ' (+¥120)') : row('Alarm', heistPips(r.alarm || 0))}
      ${row('Paid', `¥${r.take ? r.take.creds : 0}${r.karma ? ` · ${r.karma} karma` : ''}`, true)}
    </div>
    ${jobEndHtml(r.take, '<button class="btn" data-a="heistagain">Plan another</button>')}</div>`;
}
