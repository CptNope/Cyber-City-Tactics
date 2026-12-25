/* Cyber City Tactics · src/js/ui/overlay.js
 * Mode switching (setMode) and renderOv(), which draws whichever menu is open; NPC shops; pause and
 * character-sheet toggles; new runs.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
function setMode(m) {
  if (m !== 'settings') G.rebind = null; // a key change left half-done never grabs a key in play
  if (m === 'title' && NET.role === 'host' && NET.live) m = 'nethub'; // online, the hub stands in for the title
  if (legDirty) saveLeg();
  // closing the character sheet means you've seen what's new in the bag
  if (G.mode === 'sheet' && m !== 'sheet') for (const it of PARTY.bag) it.fresh = false;
  wake(m === 'play' || m === 'den');
  G.mode = m;
  ov.hidden = m === 'play' || m === 'den';
  if (m !== 'play' && m !== 'den') for (const s of INP) for (const k in s.held) s.held[k] = false;
  renderOv();
}
// The title: the city behind, one thing to press, and everything else a step away
function titleHtml(sv, boot) {
  const mi = (a, s) => `<button class="mi" data-a="${a}">${s}</button>`,
    fresh = newHere(),
    where = sv
      ? `${sv.phase === 'den' ? 'The Den, after district ' + (sv.stage + 1) : 'District ' + (sv.stage + 1) + ', ' + esc(STAGES[sv.stage] ? STAGES[sv.stage].name : '')} · ${(DIFF[sv.diff] || DIFF[1]).name}${sv.ng ? ' NG+' + sv.ng : ''}`
      : '';
  return `<div class="card home"><h1 class="wordmark${boot}" aria-label="Cyber City Tactics"><span class="wm-city">Cyber City</span><span class="wm-bar">Tactics</span></h1>
    <div class="tmenu"><p class="pitch">Fight across a neon Seattle with fists, guns and magic. One to four runners, on one couch or online.</p>
    <button class="btn play" data-a="${sv ? 'cont' : 'play'}"><b>${sv ? 'Continue' : 'Play'}</b><span>${sv ? where : fresh ? 'Learn the moves as you fight' : 'Pick a runner and go'}</span></button>
    <nav class="mis" aria-label="Main menu">${mi('pick', sv ? 'New run' : 'Set up a run')}${mi('modes', 'Game modes')}${mi('online', 'Play online')}${mi('settings', 'Settings')}</nav>
    <nav class="mis small" aria-label="More">${mi('controls', 'Controls')}${mi('trainpick', 'Training')}${mi('codex', 'Codex')}${PWA.deferred && !PWA.installed ? mi('install', 'Install app') : ''}</nav></div></div>`;
}
// Every way to play, each with what it is and how you've done at it
function modesHtml() {
  const sv = store.load('cs_save3'),
    sw = store.load('cs_world'),
    best = (store.load('cs_arena') || [])[0],
    dy = thisDay(),
    nb = (store.load('cs_night') || {}).best,
    rb = Object.values(rushBests()).sort((a, b) => a.t - b.t)[0],
    row = (a, name, what, note) =>
      `<button class="mode" data-a="${a}"><b>${name}</b><span>${what}</span>${note ? `<i>${note}</i>` : ''}</button>`;
  return `<div class="card"><h2>Game modes</h2><div class="modes">
    ${row('pick', 'Campaign', 'Seven districts, from the gang turf to Kagemori’s last ship, with the Den to spend your pay in.', sv ? `Saved in district ${sv.stage + 1}` : '')}
    ${row('worldpick', 'The Sprawl', 'An open street of fourteen doors. Raid gangs and corps, win turf, run from the cops.', sw && sw.wd ? `Saved on block ${sw.wd.level}` : '')}
    ${row('arenapick', 'Arena', `Endless waves, a perk every third. Today's daily: ${esc(MODS[dy.mod].name)}.`, best && best.score ? `Best score ${Number(best.score).toLocaleString()}` : '')}
    ${row('gauntpick', 'Gauntlet', 'Every district in a random order, on one life.', '')}
    ${row('nightpick', 'Night Shift', 'Hold one block from 10 PM to dawn. The cops sweep it at 3 AM.', nb ? (nb.dawn ? 'Held until dawn' : 'Best shift ended at ' + esc(nb.clock)) : '')}
    ${row('rushpick', 'Boss rush', 'All seven bosses back to back, against the clock.', rushOpen() ? (rb ? `Best time ${fmtSplit(rb.t)}` : '') : 'Finish the campaign to unlock it')}
    ${row('jobs', 'Jobs', 'Rob the Kagemori tower, chase a courier over the rooftops, ride through traffic, fly a drone or a VTOL.', heistRec().best ? `Best heist ¥${Number(heistRec().best).toLocaleString()}` : '')}
    </div><div class="row"><button class="btn ghost" data-a="back2title">Back</button></div></div>`;
}
// The very first run: no forms, no briefing, straight onto the street with the coach (modes/coach.js)
function quickStart() {
  G.pendDiff = 1;
  G.pendMuts = [];
  prefs.seen = prefs.seen || {};
  prefs.seen.trainoffer = 1;
  savePrefs();
  newRun(false);
  G.coachNext = true;
  startStage(0);
}
function soundBtns() {
  return `<button class="btn ghost" data-a="mute">${prefs.sound ? 'Sound on' : 'Sound off'}</button><button class="btn ghost" data-a="music">${prefs.music ? 'Music on' : 'Music off'}</button>`;
}
function renderOv() {
  const m = G.mode;
  let h = '';
  if (m === 'title') {
    const sv = store.load('cs_save3'),
      boot = G.booted ? '' : ' boot'; // the sign powers on once per session, never on later visits
    G.booted = true;
    if (G.mode === 'title') G.pendDiff = sv && DIFF[sv.diff] ? sv.diff : 1;
    h = titleHtml(sv, boot);
  }
  if (m === 'modes') h = modesHtml();
  if (m === 'controls')
    h = `<div class="card"><h2>Controls</h2><div class="row"><button class="btn" data-a="back2title">Back</button><button class="btn ghost" data-a="trainpick">Training</button><button class="btn ghost" data-a="settings">Settings</button></div>${helpHtml()}</div>`;
  if (m === 'pick') {
    h = `<div class="card"><p class="eyebrow">New run</p><h2>How hard are the streets?</h2>${prefs.trained ? '' : '<p>New here? <button class="btn sm ghost" data-a="trainpick">Try training first</button></p>'}
    <div class="list">${DIFF.map((d, i) => `<div class="item"><div><div class="nm">${d.name}</div><div class="ds">${d.desc}</div></div><div class="acts"><button class="btn sm${G.pendDiff === i ? '' : ' ghost'}" data-a="diff:${i}" aria-pressed="${G.pendDiff === i}">${G.pendDiff === i ? 'Selected' : 'Choose'}</button></div></div>`).join('')}</div>
    ${archHtml()}
    <h3>Mutators <small style="color:var(--muted);font-weight:400;text-transform:none;letter-spacing:0">optional · +20% karma each</small></h3>
    <div class="row">${Object.keys(MUTS)
      .map(k => {
        const on = (G.pendMuts || []).includes(k);
        return `<button class="btn sm${on ? '' : ' ghost'}" data-a="mut:${k}" aria-pressed="${on}" title="${esc(MUTD[k])}">${on ? '✓ ' : ''}${MUTS[k]}</button>`;
      })
      .join('')}</div>
    <span style="color:var(--muted);font-size:12.5px">${(G.pendMuts || []).length ? (G.pendMuts || []).map(k => MUTD[k]).join(' ') : 'Make the campaign harder for more karma and feats.'}</span>
    <p style="font-size:12.5px">Elites have a colored aura and a name tag: ${Object.values(ELITES)
      .map(x => `<b style="color:${x.col}">${x.name}</b> ${x.hint}`)
      .join(', ')}. They drop better gear.</p>
    <div class="row"><button class="btn" data-a="new">Start solo</button><button class="btn ghost" data-a="new2">Start co-op · ${crewN(true)}</button><button class="btn ghost" data-a="back2title">Back</button></div></div>`;
  }
  if (m === 'trainpick') {
    h = `<div class="card"><p class="eyebrow">Training · Juno's back alley</p><h2>Learn the moves</h2>
    <p>Fourteen short drills with harmless sparring partners: moving, combos, guard breaks, air attacks, dodging, parries, grabs and throws, a jump slam, breaking free of a grab, throwing a drum, heavy blows, guns and spells, your special, and street weapons. You can't lose. Skip it from the pause menu any time.</p>
    ${archHtml(1)}
    <div class="row"><button class="btn" data-a="train">Start training</button><button class="btn ghost" data-a="back2title">Back</button></div></div>`;
  }
  if (m === 'trader') h = traderHtml();
  if (m === 'jobs') h = jobsHtml();
  if (m === 'driveover') h = driveOverHtml();
  if (m === 'stealthover') h = stealthOverHtml();
  if (m === 'gauntpick') h = gauntPickHtml();
  if (m === 'gauntover') h = gauntOverHtml();
  if (m === 'rushpick') h = rushPickHtml();
  if (m === 'rushover') h = rushOverHtml();
  if (m === 'nightpick') h = nightPickHtml();
  if (m === 'nightover') h = nightOverHtml();
  if (m === 'photo') h = photoHtml();
  if (m === 'flightover') h = flightOverHtml();
  if (m === 'parkover') h = parkOverHtml();
  if (m === 'heistplan') h = heistPlanHtml();
  if (m === 'heistnext') h = heistNextHtml();
  if (m === 'heistover') h = heistOverHtml();
  if (m === 'online' || m === 'netwait' || m === 'netmenu' || m === 'netlost' || m === 'nethub')
    h = netHtml(m);
  if (m === 'locker') {
    h = `<div class="card"><p class="eyebrow">The Den · Ratchet's back room</p><div class="row" style="justify-content:space-between;align-items:baseline"><h2>Your locker</h2><span class="wallet">¥${PARTY.creds}</span></div>${stashHtml()}
    <div class="row"><button class="btn" data-a="lockerback">Back to Ratchet</button><button class="btn ghost" data-a="sheet">Character</button></div></div>`;
  }
  if (m === 'trainoffer') {
    // shown once, the first time someone starts a run without having trained
    h = `<div class="card"><p class="eyebrow">First time on the street?</p><h2>Two minutes with Juno first?</h2>
    <p class="say"><b>Juno · fixer</b>I don't send runners out who can't throw a punch. Fourteen quick drills: punches, kicks, dodges, parries, grabs, throws, breaking free, guns, spells, your special and street weapons. Then the job's yours.</p>
    <div class="row"><button class="btn" data-a="trainfirst">Train first</button><button class="btn ghost" data-a="trainskip">Skip, start the run</button></div>
    <p style="color:var(--muted);font-size:13px">Training is always on the title screen if you want it later.</p></div>`;
  }
  if (m === 'trained') {
    const then = G.trainThen;
    h = `<div class="card"><p class="eyebrow">Training complete</p><h2>You're ready for the streets</h2>
    <p class="say"><b>Juno · fixer</b>Not bad. Now go break something that's worth money.</p>
    <div class="row">${then ? `<button class="btn" data-a="trainrun">Start the run${then.coop ? ' (co-op)' : ''}</button>` : ''}<button class="btn${then ? ' ghost' : ''}" data-a="pick">${then ? 'Change settings' : 'Start a run'}</button><button class="btn ghost" data-a="arenapick">Arena</button><button class="btn ghost" data-a="quit">Title</button></div></div>`;
  }
  if (m === 'arenapick') {
    const wk = thisWeek(),
      wb = store.load('cs_week');
    h = `<div class="card"><p class="eyebrow">Arena · endless waves</p><h2>How long can you last?</h2>${G.seedPre ? seedBoxHtml('Play the same waves and perk offers.') : ''}
    <p>One street, no exits. Waves get bigger and meaner, the street changes every five waves, and a boss shows up every fifth. Clear three waves and pick a perk. You start at level 3 with points to spend.</p>
    <div class="job"><div class="row" style="justify-content:space-between"><b>Weekly challenge · ${wk.id}</b><span class="st" style="color:var(--gold)">${esc(MODS[wk.mod].name)}</span></div>
    <span style="color:var(--muted);font-size:13px">${esc(MODS[wk.mod].desc)} Same waves and perk offers for everyone this week, on Runner difficulty.${wb && wb.id === wk.id ? ` Your best this week: ${wb.score.toLocaleString()} (wave ${wb.wave}).` : ''}</span>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-a="week1">Play solo</button><button class="btn sm ghost" data-a="week2">Play co-op · ${crewN(true)}</button></div></div>
    ${(() => {
      const dy = thisDay(),
        dd = store.load('cs_day') || {};
      return `<div class="job"><div class="row" style="justify-content:space-between"><b>Daily challenge · ${dy.day}</b><span class="st" style="color:var(--gold)">${esc(MODS[dy.mod].name)} · ${ARCH[dy.arch].short}</span></div>
    <span style="color:var(--muted);font-size:13px">A new seed every day, on Runner difficulty. Today you play as the ${ARCH[dy.arch].name}. ${esc(MODS[dy.mod].desc)}${dd.id === dy.id && dd.score ? ` Today's best: ${dd.score.toLocaleString()} (wave ${dd.wave}).` : ''}${dd.streak > 1 ? ` Streak: ${dd.streak} days.` : ''}</span>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-a="day1">Play solo</button><button class="btn sm ghost" data-a="day2">Play co-op · ${crewN(true)}</button></div></div>`;
    })()}
    ${archHtml()}
    <h3>Open arena</h3>
    <div class="row" role="group" aria-label="Difficulty">${DIFF.map((d, i) => `<button class="btn sm${G.pendDiff === i ? '' : ' ghost'}" data-a="diff:${i}" aria-pressed="${G.pendDiff === i}">${d.name}</button>`).join('')}</div>
    ${G.seedPre ? '' : seedBoxHtml('Play the same waves and perk offers.')}
    <div class="row"><button class="btn" data-a="arena1">Start solo</button><button class="btn ghost" data-a="arena2">Start co-op · ${crewN(true)}</button><button class="btn ghost" data-a="online">Play online</button><button class="btn ghost" data-a="back2title">Back</button></div>
    <h3>Best runs</h3>${scoreTable()}</div>`;
  }
  if (m === 'perk') {
    h = `<div class="card"><p class="eyebrow">${gauntOn() ? `Gauntlet · ${G.gaunt.i} of ${G.gaunt.order.length} cleared · next: ${esc(STAGES[G.gaunt.order[G.gaunt.i]].name)}` : rushOn() ? `Boss rush · ${esc(DEF[RUSH[G.rush.i]].name)} down · ${fmtSplit(G.rush.t)} · next: ${esc(DEF[RUSH[G.rush.i + 1]].name)}` : shiftOn() ? `Night Shift · ${nightClock(G.night)}` : `Arena · wave ${G.awave} cleared · score ${G.score.toLocaleString()}`}</p><h2>Pick a perk</h2>
    <div class="list">${G.perks
      .map(id => {
        const pk = PERKS.find(x => x.id === id);
        return `<div class="item"><div><div class="nm">${esc(pk.name)}</div><div class="ds">${esc(pk.desc)}</div></div><div class="acts"><button class="btn sm" data-a="perk:${id}">Take it</button></div></div>`;
      })
      .join('')}</div>
    <div class="row"><button class="btn ghost" data-a="sheet">Character${PL.some(p => p.pts || p.spts) ? ' (points to spend)' : ''}</button></div></div>`;
  }
  if (m === 'arenaover') {
    const e = G.lastEntry || { score: 0, wave: 0 },
      list = store.load('cs_arena') || [],
      rank = list.findIndex(x => x.id === e.id);
    h = `<div class="card"><p class="eyebrow">Arena · ${G.challenge ? (G.challenge.daily ? 'daily ' + G.challenge.day : 'weekly ' + G.challenge.id) + ' · ' + esc(MODS[G.challenge.mod].name) : DIFF[G.diff].name}${G.coop ? ' · co-op' : ''}</p><h1>${e.score.toLocaleString()}</h1>
    <p>You made it to wave ${e.wave} at level ${e.lvl}.${rank === 0 ? ' That is your best run yet.' : rank > 0 ? ` That ranks #${rank + 1} on this device.` : ''}</p>
    ${statsHtml()}${shareHtml()}
    <div class="row"><button class="btn" data-a="arenaagain">Run it again</button><button class="btn ghost" data-a="arenapick">Change difficulty</button><button class="btn ghost" data-a="quit">Title</button></div>
    <h3>Best runs</h3>${scoreTable(e.id)}</div>`;
  }
  if (m === 'brief') {
    const C = CONTRACTS[G.stage],
      S = STAGES[G.stage];
    h = `<div class="card"><p class="eyebrow">Job ${G.stage + 1} of ${STAGES.length} · ${esc(S.name)} · ${DIFF[G.diff].name}${G.ng ? ' NG+' + G.ng : ''}</p><h2>${esc(C.title)}</h2>
    <p class="say"><b>Juno · fixer</b>${esc(C.say)}</p>${gauntOn() ? gauntBriefLine() : ''}${jobHtml(PARTY.contract)}
    <div class="row"><button class="btn" data-a="go">Take the job</button><button class="btn ghost" data-a="sheet">Character</button>${G.briefFromDen && !gauntOn() ? '<button class="btn ghost" data-a="notyet">Not yet</button>' : ''}</div></div>`;
  }
  if (m === 'sheet') {
    h = `<div class="card"><p class="eyebrow">${G.ret === 'brief' ? 'Before the job' : G.ret === 'den' ? 'The Den' : G.arena ? (G.ret === 'perk' ? 'Before the next fight · ' : 'Paused · ') + arenaLines().where : G.world ? 'The Sprawl · block ' + G.wd.level : 'Paused · district ' + (G.stage + 1)}</p><h2>Runners</h2>${charHtml()}${G.ret === 'play' && !G.arena ? jobHtml(PARTY.contract) : ''}
    <div class="row"><button class="btn" data-a="close">${G.ret === 'play' ? 'Back to the fight' : G.ret === 'perk' ? 'Back to the perks' : 'Done'}</button></div></div>`;
  }
  if (m === 'pause') {
    h = `<div class="card"><p class="eyebrow">Paused · ${G.world ? 'the Sprawl · block ' + G.wd.level + ' · heat ' + G.wd.heat : G.training ? 'training step ' + (G.tstep + 1) + ' of ' + TRAIN.length : G.arena ? arenaLines().where : G.den ? 'the Den' : 'district ' + (G.stage + 1)} · ${DIFF[G.diff].name}${G.ng && !G.arena ? ' NG+' + G.ng : ''}</p><h2>Catch your breath</h2>${G.den || G.arena ? '' : jobHtml(PARTY.contract)}
    <div class="row"><button class="btn" data-a="resume">Resume</button><button class="btn ghost" data-a="sheet">Character</button>${G.world && G.wd && !G.dun ? '<button class="btn ghost" data-a="map">Block map</button>' : ''}${netHost() ? '' : crewBtns()}${NET.live ? '' : '<button class="btn ghost" data-a="photo">Photo mode</button>'}${G.training ? '<button class="btn ghost" data-a="skipstep">Skip this step</button>' : ''}<button class="btn ghost" data-a="settings">Settings</button><button class="btn ghost" data-a="quit">${G.training ? 'Leave training' : 'Quit to title'}</button></div>${helpHtml()}</div>`;
  }
  if (m === 'npc') h = npcHtml(G.npc);
  if (m === 'settings') h = settingsHtml();
  if (m === 'codex') h = codexHtml();
  if (m === 'bcard') h = bcardHtml(G.bsel);
  if (m === 'map') h = mapHtml();
  if (m === 'shop') h = shopHtml(G.shop);
  if (m === 'hack') h = hackHtml();
  if (m === 'safe') h = safeHtml();
  if (m === 'worldpick') {
    const sw = store.load('cs_world');
    h = `<div class="card"><p class="eyebrow">Open world</p><h2>The Sprawl</h2>
    <p>One long block, fourteen doors. Hack your way into gang hideouts, corp black sites, businesses and homes. Every building is a randomly built run of rooms with its own guards, boss and loot tier.</p>
    <p class="say"><b>Juno · fixer</b>Hit the crews and the corps and the street will love you. Hit the noodle shop or some family's flat and the cops will be on you before you're out the door. Your call. It always is.</p>
    ${G.seedPre ? seedBoxHtml('Play the exact same street.') : ''}
    ${archHtml()}
    ${G.seedPre ? '' : seedBoxHtml('Play the exact same street.')}
    <div class="row"><button class="btn" data-a="world1">Start solo</button><button class="btn ghost" data-a="world2">Start co-op · ${crewN(true)}</button>${sw ? `<button class="btn ghost" data-a="worldcont">Continue · block ${sw.wd.level}, cred ${Math.round(sw.wd.rep)}</button>` : ''}<button class="btn ghost" data-a="back2title">Back</button></div></div>`;
  }
  if (m === 'wiped') {
    h = `<div class="card"><p class="eyebrow">The Sprawl · block ${G.wd.level}</p><h2 style="color:var(--neon)">Flatlined</h2>
    <p class="say"><b>${G.wipeMed ? 'Doc' : 'Kit'}</b>${G.wipeMed ? "Kit's people brought you in and I patched you up in the med bay. No charge, this once: next time on this block, the medics bill you." : `My people dragged you back to the safehouse. The medics took ¥${G.wipeLost}.`} Good news: nobody's looking for a corpse, so the heat is off.</p>
    <div class="row"><button class="btn" data-a="wake">Get back up</button><button class="btn ghost" data-a="quit">Title</button></div></div>`;
  }
  if (m === 'over') {
    h = `<div class="card"><p class="eyebrow">District ${G.stage + 1} · ${esc(STAGES[G.stage].name)}</p><h2 style="color:var(--neon)">Flatlined</h2>
    <p>You keep levels, karma, gear and cyberware. The district restarts with full health, three lives each and half your creds. The contract resets.${G.grace && G.grace.st === G.stage && G.grace.n >= 3 ? '' : ' The crews here come in a little lighter each time you fall.'}</p>
    <div class="row"><button class="btn" data-a="retry">Run it again</button><button class="btn ghost" data-a="quit">Quit to title</button></div></div>`;
  }
  if (m === 'win') {
    const d = G.debrief || {};
    h = `<div class="card"><p class="eyebrow">Run complete · ${DIFF[G.diff].name}${G.ng ? ' NG+' + G.ng : ''} · level ${PL[0].lvl}${G.coop ? ' and ' + PL[1].lvl : ''} · best combo ${G.bestCombo}</p><h1>Paid in full</h1>
    <p class="say"><b>Juno · fixer</b>${esc(endingText(d.done))}</p>
    <p>You walk out with ¥${PARTY.creds}, ${PARTY.bag.length} item${PARTY.bag.length === 1 ? '' : 's'} in the bag and a cyberarm that still hums.</p>
    ${statsHtml()}${shareHtml()}
    <p>New Game+ keeps your runners, levels, gear, cyberware and spells. Enemies get tougher, elites get more common and loot gets better.</p>
    <div class="row"><button class="btn" data-a="ngplus">New Game+ ${G.ng + 1}</button><button class="btn ghost" data-a="pick">Fresh run</button></div></div>`;
  }
  document.body.classList.toggle('at-title', m === 'title');
  ov.dataset.m = m; // which screen this is, for the stylesheet
  ov.innerHTML = h;
  if (G.justLearned) {
    const el = ov.querySelector(`[data-a="skill:${G.justLearned}"]`);
    if (el && el.classList) el.classList.add('pop');
  }
  if (m === 'hack') {
    hackInfo();
    hackStep();
    const hb = document.getElementById('hkBtn');
    if (hb) hb.focus({ preventScroll: true });
  }
  if (
    [
      'title',
      'modes',
      'controls',
      'pause',
      'over',
      'win',
      'brief',
      'pick',
      'settings',
      'arenapick',
      'perk',
      'arenaover',
      'gauntpick',
      'gauntover',
      'rushpick',
      'rushover',
      'nightpick',
      'nightover',
      'heistplan',
      'heistnext',
      'trainpick',
      'trained',
      'bcard',
      'worldpick',
      'wiped',
      'codex'
    ].includes(m)
  ) {
    const f =
      ov.querySelector('.btn.go') || ov.querySelector(m === 'modes' || m === 'heistplan' ? '.mode' : '.btn');
    if (f) f.focus({ preventScroll: true });
  }
  padRestoreFocus();
}
// Street shops: a back-alley clinic (rare cyberware) or a talisman shop (rare spells)
// Selling, at any counter. Ratchet is a fence and pays the full rate (and can scrap gear for parts); the clinics
// and talisman shops will take gear off your hands too, for three quarters of that. Grouped by slot,
// best first, each line showing how it compares with what the runner on this tab has equipped.
// lock toggle shown on every bag line; a locked item keeps its name marked so it's obvious in long lists
const lockName = it => (it.lock ? '🔒 ' : '') + esc(it.name) + newTag(it);
const lockBtn = it =>
  `<button class="btn sm ghost" data-a="lock:${it.uid}" aria-pressed="${!!it.lock}" aria-label="${it.lock ? 'Unlock' : 'Lock'} ${esc(it.name)}">${it.lock ? 'Unlock' : 'Lock'}</button>`;
const storeRate = kind => sellRate() * (kind === 'fence' ? 1 : 0.75);
// Ratchet's shelf: list price adjusted like everything else you buy (cred, Fence Contacts, haggling)
const stockPrice = it => Math.max(1, Math.round(it.price * buyMul()));
const sellPrice = (it, kind) => Math.max(1, Math.round(it.price * storeRate(kind)));
function sellHtml(kind) {
  const p = PL[G.sheetIdx] || PL[0],
    fence = kind === 'fence',
    bag = PARTY.bag,
    pct = Math.round(storeRate(kind) * 100);
  if (!bag.length) return `<h3>Sell</h3><p>Nothing in the bag to sell.</p>`;
  const commons = bag.filter(it => it.rar === 0 && !it.lock),
    cTotal = commons.reduce((s, it) => s + sellPrice(it, kind), 0);
  const groups = SLOTS.map(slot => {
    const its = bag.filter(it => it.slot === slot).sort(bagSort());
    if (!its.length) return '';
    return `<p class="eyebrow">${SLOTN[slot]} · ${its.length}</p>${its
      .map(
        it =>
          `<div class="item${it.lock ? ' locked' : ''}"><div><div class="nm r${it.rar}">${lockName(it)}</div><div class="ds">${itemLine(it)} · ${cmp(it, p)}</div></div><div class="acts">${lockBtn(it)}${it.lock ? '' : `<button class="btn sm ghost" data-a="sell:${it.uid}:${kind}">Sell ¥${sellPrice(it, kind)}</button>${fence && salvageParts(it) ? `<button class="btn sm ghost" data-a="salvage:${it.uid}">Scrap +${salvageParts(it)} parts</button>` : ''}`}</div></div>`
      )
      .join('')}`;
  }).join('');
  return `<div class="row" style="justify-content:space-between;align-items:center"><h3>Sell · bag ${bag.length}/${BAG_MAX}</h3>${sortSeg()}</div><p style="color:var(--muted);font-size:13px">${fence ? `Pays ${pct}% of value.` : `Pays ${pct}% of value. Ratchet in the Den pays more.`}</p>
  ${commons.length >= 2 ? `<div class="row"><button class="btn sm" data-a="sellcommon:${kind}">Sell all ${commons.length} Street-grade items · ¥${cTotal}</button></div>` : ''}
  <div class="list">${groups}</div>`;
}
// The stash: Ratchet's locker in the Den and the safehouse in the Sprawl share it. Gear here is safe from
// "Sell all", wipes and full bags, and waits for you between runs of the same save.
function stashHtml() {
  const bag = PARTY.bag,
    st = (PARTY.stash = PARTY.stash || []),
    p = PL[G.sheetIdx] || PL[0];
  const col = (list, act, label, room) =>
    SLOTS.map(slot => {
      const its = list.filter(it => it.slot === slot).sort(bagSort());
      return its.length
        ? `<p class="eyebrow">${SLOTN[slot]} · ${its.length}</p>` +
            its
              .map(
                it =>
                  `<div class="item${it.lock ? ' locked' : ''}"><div><div class="nm r${it.rar}">${lockName(it)}</div><div class="ds">${itemLine(it)} · ${cmp(it, p)}</div></div><div class="acts"><button class="btn sm ghost" data-a="${act}:${it.uid}" ${room ? '' : 'disabled'}>${label}</button></div></div>`
              )
              .join('')
        : '';
    }).join('') || '<p>Empty.</p>';
  return `<div class="row" style="justify-content:space-between;align-items:center"><h3>Stash · ${st.length}/${STASH_MAX}</h3>${sortSeg()}</div>
  <p style="color:var(--muted);font-size:13px">Shared between Ratchet's locker in the Den and your safehouse in the Sprawl. Stashed gear can't be sold by accident and stays put while you're out on the street.</p>
  <div class="list">${col(st, 'unstash', bag.length < BAG_MAX ? 'Take' : 'Bag full', bag.length < BAG_MAX)}</div>
  <h3>Party bag · ${bag.length}/${BAG_MAX}</h3>
  <div class="list">${col(bag, 'stash', st.length < STASH_MAX ? 'Stash' : 'Stash full', st.length < STASH_MAX)}</div>`;
}
// chrome techniques for the runner whose tab is open, at Doc's or a Sprawl clinic
function techHtml() {
  const p = PL[G.sheetIdx] || PL[0],
    row = k => {
      const t = TECH[k],
        have = hasTech(p, k),
        known = !have && t.innate && t.innate(p),
        c = Math.round(t.cost * buyMul()),
        ok = !have && !known && PARTY.creds >= c;
      return `<div class="item"><div><div class="nm">${t.name}</div><div class="ds">${t.desc}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="tech:${k}" ${ok ? '' : 'disabled'}>${have ? 'Installed' : known ? 'Known' : '¥' + c}</button></div></div>`;
    },
    ups = Object.keys(TECH).filter(k => !TECH[k].move),
    moves = Object.keys(TECH).filter(k => TECH[k].move);
  return `<h3>Chrome techniques</h3><p style="color:var(--muted);font-size:13px">One-off implants that change how you fight. Each costs ${TECH_MANA} max mana. ${esc(p.name)} has ${techN(p)} of ${Object.keys(TECH).length}.</p>
  <div class="list">${ups.map(row).join('')}</div>
  <h3>Chrome moves</h3><p style="color:var(--muted);font-size:13px">New moves, wired straight into the spine.</p>
  <div class="list">${moves.map(row).join('')}</div>`;
}
function shopHtml(b) {
  const p = PL[G.sheetIdx] || PL[0],
    clinic = b.type === 'clinic';
  const rows = clinic
    ? Object.keys(CYBER)
        .filter(k => CYBER[k].rare)
        .map(k => {
          const cy = CYBER[k],
            l = p.cy[k] || 0,
            c = Math.round(cy.cost(l) * buyMul()),
            ok = l < cyMax(k) && PARTY.creds >= c;
          return `<div class="item"><div><div class="nm">${cy.name}</div><div class="ds">${cy.desc} Costs 6 max mana.</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="cyber:${k}" ${ok ? '' : 'disabled'}>${l >= cyMax(k) ? 'Installed' : '¥' + c}</button></div></div>`;
        })
    : Object.keys(SPELLS)
        .filter(k => SPELLS[k].rare)
        .map(sid => {
          const s = SPELLS[sid],
            have = p.spells.includes(sid),
            okM = p.D.a.mag >= s.req,
            ok = !have && okM && PARTY.creds >= s.price;
          return `<div class="item"><div><div class="nm">${s.name} <span style="color:var(--muted);font-weight:400">· ${s.cost} mana</span></div><div class="ds">${s.desc} Needs Magic ${s.req}.</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="learn:${sid}" ${ok ? '' : 'disabled'}>${have ? 'Known' : !okM ? 'Magic ' + s.req : '¥' + s.price}</button></div></div>`;
        });
  const say = clinic
    ? "Doc Kessler won't touch this stuff. I will. Military-grade, one of each, and no, I don't do refunds."
    : 'These formulas came off a wyrm-cult altar. Learn one and it remembers you.';
  return `<div class="card"><p class="eyebrow">${clinic ? 'Back-alley clinic' : 'Talisman shop'} · block ${G.wd.level}</p><div class="row" style="justify-content:space-between;align-items:baseline"><h2>${esc(b.name)}</h2><span class="wallet">¥${PARTY.creds}</span></div>${whoTabs()}
  <p class="say"><b>${clinic ? 'The ripperdoc' : 'The talismonger'}</b>${say}</p>${haggleHtml()}<div class="list">${rows.join('')}</div>${clinic ? techHtml() : ''}${sellHtml(clinic ? 'doc' : 'talis')}
  <div class="row"><button class="btn" data-a="leave">Back to the street</button><button class="btn ghost" data-a="sheet">Character</button></div></div>`;
}
// The challenge-seed box on the Arena and Sprawl start screens
function seedBoxHtml(what) {
  const pre = G.seedPre || '';
  return `<div class="job"><b>Challenge seed</b><span style="color:var(--muted);font-size:13px">Got a code from a friend? ${what} Codes look like <b style="white-space:nowrap">S3-K2F9QX</b> (a Sprawl block) or <b style="white-space:nowrap">A-9XK2</b> (an Arena run).</span>
    <div class="row" style="align-items:center"><label for="seedIn" class="sr-only" style="position:absolute;left:-9999px">Challenge seed</label><input id="seedIn" class="seedin" value="${esc(pre)}" placeholder="S3-K2F9QX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14"><button class="btn sm" data-a="seedgo">Play solo</button><button class="btn sm ghost" data-a="seedgo2">Co-op</button></div>
    ${G.seedErr ? '<span style="color:var(--neon);font-size:13px">That doesn\'t look like a seed. Check the letters and the dash.</span>' : ''}</div>`;
}
const seedShareLine = () =>
  `Cyber City Tactics · Sprawl block ${G.wd.level}, seed ${blockCode(G.wd)}. Same street, same doors. Try it: ${HOME}?seed=${blockCode(G.wd)}`;
// The block map: every building on this street in order, with type, tier and what's left to do
function mapHtml() {
  const w = G.wd,
    p = alive()[0] || PL[0],
    good0 = b => b.type === 'safe' || isGood(b);
  const kinds = {
    safe: 'Safehouse',
    home: 'Residence',
    business: 'Business',
    hideout: 'Gang hideout',
    blacksite: 'Black site',
    club: 'Nightclub',
    precinct: 'Precinct',
    clinic: 'Clinic',
    talisman: 'Talisman shop',
    secret: 'Hidden door'
  };
  const list = w.street.buildings
    .filter(b => !b.hidden || w.found.includes(b.id))
    .slice()
    .sort((a, b) => a.x - b.x);
  const rows = list
    .map(b => {
      const lo = w.looted.includes(b.id),
        d = Math.round((b.x - p.x) / 10),
        here = Math.abs(d) < 4,
        st =
          b.type === 'safe'
            ? ['Rest, shops, lay low', 'var(--ok)']
            : isShop(b)
              ? [b.type === 'clinic' ? 'Rare cyberware' : 'Rare spells', 'var(--gold)']
              : lo
                ? ['Cleaned out', 'var(--muted)']
                : good0(b)
                  ? ['Fair game', 'var(--ok)']
                  : ['Hurts the block', 'var(--neon)'];
      return `<div class="item"><div><div class="nm" style="color:${lo ? 'var(--muted)' : good0(b) ? 'var(--ok)' : 'var(--neon)'}">${esc(b.name)}${b.bounty && !w.bountyDone ? ' <span style="color:var(--gold)">☠ bounty</span>' : ''}</div><div class="ds">${kinds[b.type]}${isShop(b) ? '' : ' · tier ' + '▮'.repeat(b.tier) + '▯'.repeat(3 - b.tier)} · <span style="color:${st[1]}">${st[0]}</span></div></div><div class="acts"><span style="color:var(--muted);font-variant-numeric:tabular-nums;font-size:13px">${here ? 'Here' : (d < 0 ? '◀ ' : '') + Math.abs(d) + ' m' + (d > 0 ? ' ▶' : '')}</span></div></div>`;
    })
    .join('');
  const left = list.filter(b => !isShop(b) && isGood(b) && !w.looted.includes(b.id)).length;
  const ev = w.street.event
    ? ` · <span style="color:${EVENTS[w.street.event].col}">${EVENTS[w.street.event].name}</span>`
    : '';
  return `<div class="card"><p class="eyebrow">Block ${w.level} map${ev} · heat ${'★'.repeat(w.heat)}${'☆'.repeat(5 - w.heat)} · cred ${Math.round(w.rep) > 0 ? '+' : ''}${Math.round(w.rep)}</p><h2>${left ? left + ' fair-game job' + (left === 1 ? '' : 's') + ' left' : 'Block cleared'}</h2><div class="list">${rows}</div>
  <h3>Street politics</h3><div class="list">${Object.keys(FACTIONS)
    .map(k => {
      const v = Math.round(facStand(k)),
        F = FACTIONS[k];
      return `<div class="item"><div><div class="nm" style="color:${F.col}">${F.name}</div><div class="ds">${k === 'kage' ? 'The corp. Black sites.' : 'Rivals: ' + FACTIONS[F.rival].name + '.'} ${v <= FAC_HOSTILE ? 'Sending hit squads after you.' : v >= FAC_FRIENDLY ? (k === 'kage' ? 'Looking the other way.' : 'Will back you up in a fight.') : ''}</div></div><div class="acts"><span style="color:${facCol(v)};font-variant-numeric:tabular-nums;font-size:13px">${facLabel(v)} ${v > 0 ? '+' : ''}${v}</span></div></div>`;
    })
    .join('')}</div>
  <h3>Share this block</h3><div class="sharebox" id="seedTxt">${esc(seedShareLine())}</div>
  <div class="row"><button class="btn" data-a="close">Back to the street</button><button class="btn sm ghost" data-a="copyseed" id="seedCopy">Copy seed</button></div></div>`;
}
// Ratchet's workbench: spend parts on the current runner's equipped gear
function workbenchHtml() {
  const p = PL[G.sheetIdx] || PL[0],
    parts = PARTY.parts || 0;
  const rows = SLOTS.filter(s => p.eq[s])
    .map(s => {
      const it = p.eq[s],
        uc = upgradeCost(it),
        okR = canReroll(it) && parts >= REROLL.parts && PARTY.creds >= REROLL.creds,
        okU = canUpgrade(it) && parts >= uc.parts && PARTY.creds >= uc.creds;
      return `<div class="item"><div><div class="nm r${it.rar}">${esc(it.name)}</div><div class="ds">${itemLine(it)}</div></div><div class="acts"><button class="btn sm${okR ? '' : ' ghost'}" data-a="reroll:${s}" ${okR ? '' : 'disabled'}>${it.leg ? 'Legendary' : `Reroll parts · ${REROLL.parts}p ¥${REROLL.creds}`}</button><button class="btn sm${okU ? '' : ' ghost'}" data-a="upgrade:${s}" ${okU ? '' : 'disabled'}>${canUpgrade(it) ? `+1 part (${RAR[it.rar + 1].n}) · ${uc.parts}p ¥${uc.creds}` : it.rar >= 3 ? 'Max at the bench' : 'Max rarity'}</button></div></div>`;
    })
    .join('');
  return `<h3>Workbench <small style="color:var(--gold);font-weight:400;text-transform:none;letter-spacing:0">${parts} part${parts === 1 ? '' : 's'}</small></h3>${whoTabs()}<p style="font-size:13px;color:var(--muted)">Scrap gear from the bag for parts, then rework what ${esc(p.name)} has equipped: reroll its parts (same number, new rolls), or add a part to raise its rarity, up to Black-market. Legendary gear only drops, and can't be scrapped or reworked.</p><div class="list">${rows || '<p>Nothing equipped.</p>'}</div>`;
}
// Ratchet's gun bench: fit one mod to the current runner's gun
function gunBenchHtml() {
  const p = PL[G.sheetIdx] || PL[0],
    g = p.eq.gun;
  const rows = Object.keys(GMODS)
    .map(k => {
      const M = GMODS[k],
        c = Math.round(M.price * buyMul()),
        on = g && g.gmod === k,
        ok = g && !on && PARTY.creds >= c;
      return `<div class="item"><div><div class="nm">${M.name}</div><div class="ds">${M.desc}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="gmod:${k}" ${ok ? '' : 'disabled'}>${on ? 'Fitted' : '¥' + c}</button></div></div>`;
    })
    .join('');
  return `<h3>Gun bench</h3>${whoTabs()}<p style="font-size:13px;color:var(--muted)">${g ? `${esc(p.name)}'s ${esc(g.name)}${g.gmod ? ' has a ' + GMODS[g.gmod].name.toLowerCase() + '. A new mod replaces it.' : ' has no mod.'}` : `${esc(p.name)} has no gun to mod.`}</p><div class="list">${rows}</div>`;
}
function npcHtml(id) {
  const n = NPCS.find(x => x.id === id),
    stage = G.stage;
  let body = '',
    sayTxt = '';
  if (id === 'juno') {
    const d = G.debrief || { done: false, title: 'the job' };
    sayTxt = d.done
      ? `${d.title}: done. Here's your cut. When you're ready, the next job starts at the end of the street.`
      : `You didn't finish ${d.title}. No bonus this time, but you're still breathing. The next job starts at the end of the street.`;
    body = `<div class="job"><div class="row" style="justify-content:space-between"><b>Debrief</b><span class="st ${d.done ? 'up' : 'down'}">${d.done ? 'Paid' : 'No bonus'}</span></div>
    <span style="color:var(--muted);font-size:13px">${d.done ? `+¥${d.creds} · +${d.karma} karma each${d.pacifist ? ' · <span class="up">Pacifist ×2</span>' : ''}${d.levels ? ` · <span class="up">level up ×${d.levels}</span>` : ''}${d.prize ? ` · ${esc(d.prize.name)} added to the bag` : ''}` : 'Contract rewards withheld.'}</span></div>
    ${choiceHtml()}
    ${sideJobHtml()}
    <p>Next: <b style="color:var(--text)">${esc(STAGES[stage + 1].name)}</b>. ${esc(STAGES[stage + 1].sub.replace(/\.$/, ''))}.</p>`;
  } else if (n.lines) {
    sayTxt = n.lines[Math.min(stage, n.lines.length - 1)];
  } else if (id === 'doc') {
    sayTxt = "Chrome costs essence, choomba. Every piece I put in you is mana you won't get back.";
    const cons = [
      {
        k: 'med',
        n: 'Medkit',
        ds: `Party carries up to 5. H to use. Heals 45% HP. You have ${PARTY.med}.`,
        c: Math.round(30 * buyMul()),
        ok: PARTY.med < 5
      },
      {
        k: 'ammo',
        n: 'Ammo box',
        ds: `+16 rounds for each runner.`,
        c: Math.round(30 * PL.length * buyMul()),
        ok: true
      },
      (() => {
        const rp = PL[G.sheetIdx] || PL[0],
          n = respecRefund(rp);
        return {
          k: 'reset',
          n: 'Neural reset',
          ds: `${rp.name}: forget ${n} skill${n === 1 ? '' : 's'} and get the point${n === 1 ? '' : 's'} back to spend again. Your archetype skill stays.`,
          c: respecCost(rp),
          ok: n > 0
        };
      })()
    ];
    body = `${whoTabs()}<div class="list">${cons
      .map(c => {
        const ok = c.ok && PARTY.creds >= c.c;
        return `<div class="item"><div><div class="nm">${c.n}</div><div class="ds">${c.ds}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="buy:${c.k}" ${ok ? '' : 'disabled'}>¥${c.c}</button></div></div>`;
      })
      .join('')}
    ${Object.keys(CYBER)
      .filter(k => !CYBER[k].rare)
      .map(k => {
        const p = PL[G.sheetIdx] || PL[0],
          cy = CYBER[k],
          l = p.cy[k],
          c = Math.round(cy.cost(l) * buyMul()),
          ok = l < 3 && PARTY.creds >= c;
        return `<div class="item"><div><div class="nm">${cy.name} <span style="color:var(--muted);font-weight:400">· ${p.name} ${l}/3</span></div><div class="ds">${cy.desc} Costs 6 max mana.</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="cyber:${k}" ${ok ? '' : 'disabled'}>${l >= 3 ? 'Maxed' : '¥' + c}</button></div></div>`;
      })
      .join('')}</div>${techHtml()}${sellHtml('doc')}`;
  } else if (id === 'ratchet') {
    sayTxt = 'No receipts, no refunds, no questions. Selling? I pay forty cents on the nuyen.';
    body = `${G.world ? `<div class="list"><div class="item"><div><div class="nm">Icebreaker program</div><div class="ds">Cracks one node of any lock instantly. You have ${PARTY.ice || 0}.</div></div><div class="acts"><button class="btn sm${PARTY.creds >= 40 ? '' : ' ghost'}" data-a="buyice" ${PARTY.creds >= 40 ? '' : 'disabled'}>¥40</button></div></div></div>` : ''}
    ${gunBenchHtml()}
    <h3>For sale</h3><div class="list">${
      G.stock.length
        ? G.stock
            .map(it => {
              const pr = stockPrice(it),
                ok = PARTY.creds >= pr && PARTY.bag.length < BAG_MAX;
              return `<div class="item"><div><div class="nm r${it.rar}">${esc(it.name)}</div><div class="ds">${SLOTN[it.slot]} · ${itemLine(it)}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="fbuy:${it.uid}" ${ok ? '' : 'disabled'}>¥${pr}</button></div></div>`;
            })
            .join('')
        : '<p>Sold out.</p>'
    }</div>
    <div class="row"><button class="btn sm" data-a="locker">Open your locker · ${(PARTY.stash || []).length}/${STASH_MAX}</button></div>
    ${sellHtml('fence')}
    ${workbenchHtml()}`;
  } else if (id === 'kit') {
    sayTxt =
      'Need backup? I rent muscle, metal and the odd spirit. One at a time, and no refunds if they get scrapped. I patch up whatever you bring back.';
    const cur = PARTY.ally;
    body = `${cur ? `<div class="job"><div class="row" style="justify-content:space-between"><b>${esc(ALLIES[cur.type].name)}</b><span class="st up">With you</span></div><span style="color:var(--muted);font-size:13px">${cur.hp}/${cur.maxHp} HP. Fully repaired whenever you're back in the Den. ${CREW[cur.type] ? 'If they go down on a job, stand by them to get them up.' : "If it goes down on a job, it's gone."}</span><div class="row"><button class="btn sm ghost" data-a="dismiss">Dismiss</button></div></div>` : '<p>No companion yet.</p>'}
    <div class="list">${Object.keys(ALLIES)
      .filter(k => !ALLIES[k].hidden)
      .map(k => {
        const A = ALLIES[k],
          ac = Math.round(A.cost * buyMul()),
          have = cur && cur.type === k,
          ok = !have && PARTY.creds >= ac;
        return `<div class="item"><div><div class="nm">${esc(A.name)}</div><div class="ds">${esc(A.desc)} ${A.hp} HP base, grows with your level.${cur && !have ? ' Replaces your current companion.' : ''}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="hire:${k}" ${ok ? '' : 'disabled'}>${have ? 'Hired' : '¥' + ac}</button></div></div>`;
      })
      .join('')}</div>
    ${crewHtml()}`;
  } else if (id === 'wen') {
    sayTxt =
      "Magic isn't bought, it's earned. But I can sell you the formula. Whether you can hold it is your business.";
    const p = PL[G.sheetIdx] || PL[0];
    body = `${whoTabs()}<div class="list">${Object.keys(SPELLS)
      .filter(sid => !SPELLS[sid].rare)
      .map(sid => {
        const s = SPELLS[sid],
          have = p.spells.includes(sid),
          okM = p.D.a.mag >= s.req,
          ok = !have && okM && PARTY.creds >= s.price;
        return `<div class="item"><div><div class="nm">${s.name} <span style="color:var(--muted);font-weight:400">· ${s.cost} mana</span></div><div class="ds">${s.desc}${s.req ? ` Needs Magic ${s.req}.` : ''}</div></div><div class="acts"><button class="btn sm${ok ? '' : ' ghost'}" data-a="learn:${sid}" ${ok ? '' : 'disabled'}>${have ? 'Known' : !okM ? 'Magic ' + s.req : '¥' + s.price}</button></div></div>`;
      })
      .join('')}</div>${sellHtml('talis')}`;
  }
  return `<div class="card"><p class="eyebrow">The Den · ${esc(n.role)}</p><div class="row" style="justify-content:space-between;align-items:baseline"><h2>${esc(n.name)}</h2><span class="wallet">¥${PARTY.creds}</span></div>
  <p class="say"><b>${esc(n.name)}</b>${esc(sayTxt)}</p>${haggleHtml()}${body}
  <div class="row"><button class="btn" data-a="leave">Leave</button>${id === 'juno' ? `<button class="btn ghost" data-a="nextjob" ${pendingChoice() ? 'disabled' : ''}>Take the next job</button>` : ''}<button class="btn ghost" data-a="sheet">Character</button></div></div>`;
}
function openNPC(id) {
  G.npc = id;
  haggleReset();
  sfx.talk();
  setMode('npc');
}
function selectShare() {
  const el = document.getElementById('shareTxt');
  if (!el || !window.getSelection) return;
  const r = document.createRange();
  r.selectNodeContents(el);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
}
function findBag(uid) {
  return PARTY.bag.findIndex(i => i.uid === uid);
}
function toggleSheet(who) {
  if (NET.role === 'guest' && NET.live) return netGuestSheet();
  if (G.mode === 'play' || G.mode === 'den') {
    G.ret = G.mode;
    G.sheetIdx = who < PL.length ? who : 0;
    setMode('sheet');
  } else if (G.mode === 'sheet' && (G.ret === 'play' || G.ret === 'den')) setMode(G.ret);
}
function togglePause() {
  if (NET.role === 'guest' && NET.live) {
    if (G.mode === 'play') setMode('netmenu');
    else if (G.mode === 'netmenu' || G.mode === 'sheet') setMode('play');
    return;
  }
  if (G.ending && G.cut) return document.hidden ? undefined : endingDone(); // nothing to pause: on to the results
  if (G.mode === 'play' || G.mode === 'den') {
    G.ret = G.mode;
    setMode('pause');
  } else if (G.mode === 'photo') photoClose();
  else if (G.mode === 'pause' || (G.mode === 'sheet' && (G.ret === 'play' || G.ret === 'den')))
    setMode(G.ret);
  else if (G.mode === 'npc') setMode('den');
  else if (G.mode === 'bcard' || G.mode === 'safe') setMode('play');
}
// the pause menu's crew buttons: add the next runner (up to four), drop the newest
function crewBtns() {
  const add =
      PL.length < MAX_RUNNERS
        ? `<button class="btn ghost" data-a="join2">Add Runner ${PL.length + 1}</button>`
        : '',
    drop =
      PL.length > 1 ? `<button class="btn ghost" data-a="drop2">Drop ${PL[PL.length - 1].name}</button>` : '';
  return add + drop;
}
function newRun(coop, noBrief) {
  G.training = false;
  G.gaunt = null; // gauntStart() sets it again after this
  coachEnd();
  G.coachNext = false;
  // a runner kept for a dropped partner belongs to the old run

  G.choices = {};
  G.sideJobs = {};
  cjobClear();
  G.muts = (G.pendMuts || []).slice();
  G.diff = G.pendDiff;
  G.ng = 0;
  G.challenge = null;
  G.rngW = G.rngP = null;
  newRunStats();
  makeCrew(coop);
  PL.forEach((p, i) => applyArch(p, G.pendArch[i]));
  Object.assign(PARTY, {
    creds: rankOf(legLP()) * 15,
    bag: [],
    stash: [],
    med: 2,
    contract: null,
    ally: null,
    crew: {}, // a fresh party: no crew loyalty or safehouse upgrades carried over from another mode
    safe: {},
    turfs: []
  });
  G.debrief = null;
  G.stock = [];
  G.bestCombo = 0;
  G.grace = null;
  if (!noBrief) briefing(0, false); // the Gauntlet briefs its own first district (and must not save)
}
