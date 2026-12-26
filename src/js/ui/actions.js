/* Cyber City Tactics · src/js/ui/actions.js
 * Every menu button: one click handler keyed by data-a attributes.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
/** Copy text and say so on the button that asked. */
function copyText(t, id, yes, no) {
  const say = s => {
    const b = document.getElementById(id);
    if (b) b.textContent = s;
  };
  try {
    navigator.clipboard.writeText(t).then(
      () => say(yes),
      () => say(no)
    );
  } catch (err) {
    say(no);
  }
}
ov.addEventListener('pointerdown', e => {
  if (e.target.closest && e.target.closest('#hkBtn') && G.hack) {
    e.preventDefault();
    G.hack.skip = true;
    A.unlock();
    hackPress();
  }
});
ov.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  A.unlock();
  const parts = b.dataset.a.split(':'),
    a = parts[0],
    arg = parts[1];
  const card = ov.querySelector('.card'),
    top = card ? card.scrollTop : 0;
  if (netAct(a, b)) return;
  let keep = true;
  const p = PL[G.sheetIdx] || PL[0];
  const rerender = () => {
    renderOv();
    if (G.world) saveWorld();
    else if (G.mode === 'npc' || G.mode === 'locker' || G.ret === 'den') saveGame('den');
  };
  switch (a) {
    case 'pick':
      G.pendDiff = G.diff;
      setMode('pick');
      keep = false;
      break;
    case 'play':
      if (newHere()) quickStart();
      else {
        G.pendDiff = G.diff;
        setMode('pick');
      }
      keep = false;
      break;
    case 'modes':
    case 'controls':
      setMode(a);
      keep = false;
      break;
    case 'trainpick':
      setMode('trainpick');
      keep = false;
      break;
    case 'train':
      startTraining();
      keep = false;
      break;
    case 'skipstep':
      if (G.training) {
        G.tdone = 1;
        setMode('play');
      }
      keep = false;
      break;
    case 'arenapick':
      G.pendDiff = G.arena ? G.diff : G.pendDiff;
      setMode('arenapick');
      keep = false;
      break;
    case 'jobs':
      setMode('jobs');
      keep = false;
      break;
    case 'cjob':
      if (cjobStart()) keep = false;
      else renderOv();
      break;
    case 'cjobback':
      cjobBack();
      keep = false;
      break;
    case 'drive':
      cjobClear();
      startDrive(arg, parts[2] === '2');
      keep = false;
      break;
    case 'jobbank': {
      const res =
        G.mode === 'parkover'
          ? G.presult
          : G.mode === 'stealthover'
            ? G.sresult
            : G.mode === 'flightover'
              ? G.fresult
              : G.mode === 'heistover'
                ? G.hresult
                : G.dresult;
      if (res && jobBank(res.take, arg)) renderOv();
      keep = false;
      break;
    }
    case 'park':
      cjobClear();
      startPark(arg, parts[2] === '2');
      keep = false;
      break;
    case 'parkagain':
      startPark((G.park && G.park.id) || 'market', G.coop);
      keep = false;
      break;
    case 'heistplan':
      heistPlan(arg === '2');
      keep = false;
      break;
    case 'heistgo':
      heistStart(arg, G.heistCoop);
      keep = false;
      break;
    case 'heistnext':
      heistGo();
      keep = false;
      break;
    case 'heistagain':
      heistPlan(G.coop);
      keep = false;
      break;
    case 'flight':
      cjobClear();
      startFlight(arg, parts[2] === '2');
      keep = false;
      break;
    case 'flightagain':
      startFlight((G.flight && G.flight.id) || 'skyline', G.coop);
      keep = false;
      break;
    case 'stealth':
      cjobClear();
      startStealth(arg, parts[2] !== '1', parts[2] === 'ow');
      keep = false;
      break;
    case 'stealthagain':
      startStealth((G.stealth && G.stealth.id) || 'arcology', G.coop, G.stealth && G.stealth.ow);
      keep = false;
      break;
    case 'driveagain':
      startDrive((G.drive && G.drive.id) || G.lastDrive || 'causeway', G.coop);
      keep = false;
      break;
    case 'arena1':
      G.arenaSeed = null;
      startArena(false);
      keep = false;
      break;
    case 'arena2':
      G.arenaSeed = null;
      startArena(true);
      keep = false;
      break;
    case 'arenaagain':
      G.pendDiff = G.diff;
      startArena(G.coop, G.challenge ? (G.challenge.daily ? 'day' : true) : false);
      keep = false;
      break;
    case 'day1':
      startArena(false, 'day');
      keep = false;
      break;
    case 'day2':
      startArena(true, 'day');
      keep = false;
      break;
    case 'week1':
      startArena(false, true);
      keep = false;
      break;
    case 'week2':
      startArena(true, true);
      keep = false;
      break;
    case 'perfreport': {
      G.perfTxt = perfReport();
      renderOv();
      const btn = document.getElementById('perfBtn'),
        done = ok => {
          if (btn) btn.textContent = ok ? 'Copied' : 'Select the text below to copy';
        };
      try {
        navigator.clipboard.writeText(G.perfTxt).then(
          () => done(true),
          () => {
            selectShare();
            done(false);
          }
        );
      } catch (err) {
        selectShare();
        done(false);
      }
      break;
    }
    case 'gauntpick':
      G.seedErr = false;
      setMode('gauntpick');
      keep = false;
      break;
    case 'gaunt1':
    case 'gaunt2':
      gauntStart(a === 'gaunt2');
      keep = false;
      break;
    case 'gauntday1':
    case 'gauntday2':
      G.pendDiff = 1;
      gauntStart(a === 'gauntday2', gauntDayCode(), true);
      keep = false;
      break;
    case 'gauntseed1':
    case 'gauntseed2': {
      const inp = document.getElementById('gauntSeed'),
        ch = parseSeed(inp && inp.value);
      if (!ch || ch.mode !== 'gauntlet') {
        G.seedErr = true;
        renderOv();
        break;
      }
      G.seedErr = false;
      G.gauntPre = '';
      gauntStart(a === 'gauntseed2', ch.code);
      keep = false;
      break;
    }
    case 'gauntagain': {
      const g = G.gaunt;
      if (!g) break;
      G.pendDiff = G.diff;
      gauntStart(G.coop, g.code, g.daily);
      keep = false;
      break;
    }
    case 'rushpick':
    case 'nightpick':
      setMode(a);
      keep = false;
      break;
    case 'rush1':
    case 'rush2':
      rushStart(a === 'rush2');
      keep = false;
      break;
    case 'night1':
    case 'night2':
      nightStart(a === 'night2');
      keep = false;
      break;
    case 'rushagain':
    case 'nightagain':
      G.pendDiff = G.diff;
      if (a === 'rushagain') rushStart(G.coop);
      else nightStart(G.coop);
      keep = false;
      break;
    case 'photo':
      photoOpen();
      keep = false;
      break;
    case 'ph':
      photoAct(arg, parts[2]);
      break;
    case 'ghostgo':
      ghostRace();
      keep = false;
      break;
    case 'ghostseed': {
      const inp = document.getElementById('ghostCode');
      G.ghostErr = !ghostTake(inp && inp.value);
      renderOv();
      break;
    }
    case 'ghostdrop':
      G.ghostPre = null;
      renderOv();
      break;
    case 'ghosttog':
      prefs.ghosts = prefs.ghosts === false;
      savePrefs();
      renderOv();
      break;
    case 'copyghost':
      copyText(ghostLink(), 'ghostBtn', 'Copied', 'This browser won’t let the game copy');
      break;
    case 'copyshare': {
      const t = shareLine(),
        btn = document.getElementById('copyBtn');
      const done = ok => {
        if (btn) btn.textContent = ok ? 'Copied' : 'Select the text above to copy';
      };
      try {
        navigator.clipboard.writeText(t).then(
          () => done(true),
          () => {
            selectShare();
            done(false);
          }
        );
      } catch (err) {
        selectShare();
        done(false);
      }
      break;
    }
    case 'nativeshare': {
      try {
        navigator.share({ title: 'Cyber City Tactics', text: shareLine() }).catch(() => {});
      } catch (err) {}
      break;
    }
    case 'perk': {
      const pk = PERKS.find(x => x.id === arg);
      if (pk && G.mode === 'perk' && gauntOn()) gauntPerk(pk);
      else if (pk && G.mode === 'perk') {
        pk.go();
        sfx.level();
        setMode('play');
        if (rushOn()) rushNext();
        else if (!shiftOn()) nextArenaWave();
      }
      keep = false;
      break;
    }
    case 'install':
      pwaInstall();
      break;
    case 'export':
      pwaExport();
      break;
    case 'import':
      pwaImportPick();
      break;
    case 'importok':
      pwaImportApply();
      break;
    case 'importno':
      if (G.importData && G.importData.from === 'sync') syncKeepLocal();
      G.importData = null;
      G.importErr = null;
      renderOv();
      break;
    case 'settings':
      G.setRet = G.mode;
      setMode('settings');
      keep = false;
      break;
    case 'codemake':
      codeMake();
      break;
    case 'codecopy':
      codeCopy();
      break;
    case 'codeenter':
      G.codeIn = true;
      G.codeOut = null;
      G.codeMsg = '';
      renderOv();
      setTimeout(() => {
        const t = document.getElementById('codeIn');
        if (t) t.focus();
      }, 30);
      break;
    case 'codeload': {
      const t = document.getElementById('codeIn');
      codeLoad(t ? t.value : '');
      break;
    }
    case 'codeclose':
      G.codeIn = false;
      G.codeOut = null;
      G.codeMsg = '';
      renderOv();
      break;
    case 'synclink':
      syncLink(false);
      break;
    case 'syncopen':
      syncLink(true);
      break;
    case 'syncresume':
      syncResume();
      break;
    case 'syncnow':
      syncFlush();
      break;
    case 'syncoff':
      syncUnlink();
      break;
    case 'setdone':
      // a newer sync file stays on offer until the player answers it
      if (!(G.importData && G.importData.from === 'sync')) G.importData = null;
      G.importErr = null;
      G.codeIn = false;
      G.codeOut = null;
      G.codeMsg = '';
      setMode(G.setRet || 'title');
      break;
    case 'pref': {
      const k = arg,
        raw = parts[2];
      const v = raw === 'true' ? true : raw === 'false' ? false : raw;
      if (k === 'music') setMusic(v);
      else if (k === 'vsfx' || k === 'vmus') {
        // off keeps the volume you had, for when it comes back on
        const on = v !== 'off';
        if (on) prefs[k] = v;
        if (k === 'vmus') setMusic(on);
        else prefs.sound = on;
      } else if (k === 'crew') {
        prefs.crew = clamp(+v || 2, 2, MAX_RUNNERS); // the co-op crew size picked before a run
        G.pendN = 0;
      } else prefs[k] = v;
      if (k === 'tracks') {
        cityDrop();
        recordedLoad();
      }
      savePrefs();
      applyPrefs();
      renderOv();
      break;
    }
    case 'keys':
      G.showKeys = !G.showKeys;
      G.rebind = null;
      renderOv();
      break;
    case 'rebind':
      G.rebind = { who: +arg ? 1 : 0, a: parts[2] };
      renderOv();
      break;
    case 'keysreset':
      prefs.keys = {};
      G.rebind = null;
      savePrefs();
      applyKeys();
      renderOv();
      break;
    case 'tipsreset':
      prefs.seen = {};
      prefs.rotDismissed = false;
      prefs.tips = true;
      savePrefs();
      renderOv();
      break;
    case 'full':
      goFull();
      break;
    case 'diff':
      G.pendDiff = +arg;
      renderOv();
      break;
    case 'mut': {
      G.pendMuts = G.pendMuts || [];
      const i = G.pendMuts.indexOf(arg);
      if (i >= 0) G.pendMuts.splice(i, 1);
      else G.pendMuts.push(arg);
      renderOv();
      break;
    }
    case 'coat':
      if (coatOpen(parts[2])) {
        G.pendCoat = G.pendCoat || (LEG.pendCoat || ['sig', 'sig']).slice();
        G.pendCoat[+arg] = parts[2];
        LEG.pendCoat = G.pendCoat;
        saveLeg();
      }
      renderOv();
      break;
    case 'trail':
      if (trailOpen(parts[2])) {
        G.pendTrail = G.pendTrail || (LEG.pendTrail || ['none', 'none']).slice();
        G.pendTrail[+arg] = parts[2];
        LEG.pendTrail = G.pendTrail;
        saveLeg();
      }
      renderOv();
      break;
    case 'arch':
      if (!archLocked(parts[2])) G.pendArch[+arg] = parts[2];
      renderOv();
      break;
    case 'back2title':
      setMode('title');
      break;
    case 'ngplus':
      feat('ngp');
      G.ng++;
      newRunStats();
      for (const q of PL) {
        q.hp = q.maxHp;
        q.mp = q.maxMp;
        q.ammo = Math.max(q.ammo, 24);
      }
      PARTY.contract = null;
      G.debrief = null;
      briefing(0, false);
      keep = false;
      break;
    case 'new':
    case 'new2': {
      const coop = a === 'new2';
      // the very first run: offer Juno's training once, then go straight into the run afterward
      if (!prefs.trained && !(prefs.seen && prefs.seen.trainoffer)) {
        prefs.seen = prefs.seen || {};
        prefs.seen.trainoffer = true;
        savePrefs();
        G.trainThen = { coop };
        setMode('trainoffer');
      } else {
        G.trainThen = null;
        newRun(coop);
      }
      keep = false;
      break;
    }
    case 'trainfirst':
      startTraining();
      keep = false;
      break;
    case 'trainskip':
    case 'trainrun': {
      const then = G.trainThen || { coop: false };
      G.trainThen = null;
      G.training = false;
      newRun(then.coop);
      G.coachNext = a === 'trainskip' && !then.coop; // no lesson: the street teaches instead
      keep = false;
      break;
    }
    case 'cont': {
      cjobClear();
      const s = store.load('cs_save3');
      if (!s) break;
      loadGame(s);
      if (s.phase === 'den') enterDen();
      else if (s.phase === 'brief') briefing(s.stage, false);
      else startStage(s.stage);
      keep = false;
      break;
    }
    case 'mute':
      prefs.sound = !prefs.sound;
      A.mix();
      savePrefs();
      renderOv();
      break;
    case 'music':
      setMusic(!prefs.music);
      renderOv();
      break;
    case 'go':
      startStage(G.stage);
      break;
    case 'notyet':
      // back to the Den we came from, at the stage it was: the briefing had moved G.stage on to the next district
      if (G.briefFromDen && Number.isInteger(G.preBriefStage)) {
        G.stage = G.preBriefStage;
        saveGame('den');
      }
      G.mode = 'den';
      setMode('den');
      break;
    case 'resume':
      setMode(G.ret);
      break;
    case 'close':
      setMode(G.ret);
      break;
    case 'map':
      if (G.mode === 'play') G.ret = 'play';
      setMode('map');
      keep = false;
      break;
    case 'leave':
      setMode(G.world ? 'play' : 'den');
      if (G.world) saveWorld();
      break;
    case 'codex':
      saveLeg();
      G.cxTab = G.cxTab || 'feats';
      setMode('codex');
      keep = false;
      break;
    case 'cx':
      G.cxTab = arg;
      renderOv();
      keep = false;
      break;
    case 'safetab':
      G.safeTab = arg;
      renderOv();
      keep = false;
      break;
    case 'spraytag':
      if (G.bsel && sprayTag(G.bsel)) {
        setMode('play');
        keep = false;
      }
      break;
    case 'hack':
      if (G.bsel && !G.wd.looted.includes(G.bsel.id)) {
        startHack(G.bsel);
        keep = false;
      }
      break;
    case 'hackpress':
      if (G.hack && G.hack.skip) {
        G.hack.skip = false;
        break;
      }
      hackPress();
      keep = false;
      break;
    case 'hkdir':
      if (DIRS.includes(arg)) hackDir(arg);
      keep = false;
      break;
    case 'useice':
      useIce();
      keep = false;
      break;
    case 'hackquit':
      // backing off a vault or a terminal counts as failing it: no free retries one miss before the lockout
      if (G.hack && G.hack.vault) hackFail();
      else {
        G.hack = null;
        setMode('play');
      }
      break;
    case 'buyice':
      if (PARTY.creds >= 40) {
        PARTY.creds -= 40;
        PARTY.ice = (PARTY.ice || 0) + 1;
        sfx.buy();
      }
      rerender();
      break;
    case 'waitphase':
      // sit tight in the safehouse until the other half of the day
      if (G.world && G.wd) {
        waitPhase(G.wd);
        sfx.click();
      }
      rerender();
      break;
    case 'buyup':
      if (buyUp(arg)) sfx.buy();
      rerender();
      break;
    case 'laylow': {
      const lc = layCost(G.wd);
      if (G.wd.heat && PARTY.creds >= lc) {
        PARTY.creds -= lc;
        G.wd.heat = 0;
        G.wd.heatT = 0;
        G.ents = G.ents.filter(e => e.kind !== 'cop');
        sfx.buy();
      }
      rerender();
      break;
    }
    case 'newblock': {
      const rep = G.wd.rep,
        ck = G.wd.copKills,
        fac = G.wd.fac;
      const bm = G.wd.bm;
      G.wd = newWorld(G.wd.level + 1);
      // Sable's offer follows you, a little cheaper for every block you walked past it
      if (bm) {
        bm.skips = (bm.skips || 0) + 1;
        G.wd.bm = bm;
      }
      G.wd.rep = rep;
      G.wd.fac = fac || {};
      G.wd.copKills = ck;
      safeArmory();
      turfTithe();
      G.stock = [
        randItem(G.wd.level, false),
        randItem(G.wd.level, false),
        randItem(G.wd.level, true),
        randItem(G.wd.level - 1, false)
      ];
      enterStreet(180);
      keep = false;
      break;
    }
    case 'worldpick':
      setMode('worldpick');
      keep = false;
      break;
    case 'seedgo':
    case 'seedgo2': {
      const inp = document.getElementById('seedIn'),
        ch = parseSeed(inp && inp.value);
      if (!ch) {
        G.seedErr = true;
        renderOv();
        break;
      }
      G.seedErr = false;
      G.seedPre = '';
      if (ch.mode === 'arena') {
        G.arenaSeed = ch.code;
        startArena(a === 'seedgo2');
      } else startWorld(a === 'seedgo2', ch);
      keep = false;
      break;
    }
    case 'copyseed': {
      const t = seedShareLine(),
        btn = document.getElementById('seedCopy');
      try {
        navigator.clipboard.writeText(t).then(
          () => btn && (btn.textContent = 'Copied'),
          () => btn && (btn.textContent = 'Select the text to copy')
        );
      } catch (err) {
        if (btn) btn.textContent = 'Select the text to copy';
      }
      break;
    }
    case 'world1':
      startWorld(false);
      keep = false;
      break;
    case 'world2':
      startWorld(true);
      keep = false;
      break;
    case 'worldcont': {
      const sw = store.load('cs_world');
      if (sw) {
        loadWorld(sw);
        enterStreet((sw.wd && sw.wd.lastX) || 180);
      }
      keep = false;
      break;
    }
    case 'wake':
      for (const q of PL) {
        q.out = false;
        q.lives = 3;
        q.hp = q.maxHp;
        q.mp = q.maxMp;
        q.dead = false;
        setS(q, 'idle');
      }
      enterStreet(110);
      keep = false;
      break;
    case 'nextjob':
      if (pendingChoice()) renderOv();
      else briefing(G.stage + 1, true);
      break;
    case 'choose':
      makeChoice(arg, parts[2]);
      renderOv();
      break;
    case 'sheet':
      G.ret = G.mode === 'npc' ? 'den' : G.mode === 'pause' ? G.ret : G.mode;
      if (G.mode === 'npc') G.retNpc = G.npc;
      setMode('sheet');
      keep = false;
      break;
    case 'who':
      G.sheetIdx = +arg;
      renderOv();
      break;
    case 'join2':
      joinRunner();
      renderOv();
      break;
    case 'drop2':
      dropRunner();
      renderOv();
      break;
    case 'quit':
      cjobClear();
      if (G.world) saveWorld();
      musicPlay('title');
      attract();
      setMode('title');
      break;
    case 'retry':
      // each flatline in the same district sends its crews in a little lighter, so leveling up is never the
      // only way through a wall (foes grow with the runners, so grinding alone barely moves the needle)
      G.grace =
        G.grace && G.grace.st === G.stage
          ? { st: G.stage, n: Math.min(3, G.grace.n + 1) }
          : { st: G.stage, n: 1 };
      for (const q of PL) {
        q.lives = maxLives();
        q.ammo = Math.max(q.ammo, 12);
        refresh(q);
        q.hp = q.maxHp;
        q.mp = q.maxMp;
      }
      PARTY.creds = Math.floor(PARTY.creds / 2);
      PARTY.contract = null;
      briefing(G.stage, false);
      break;
    case 'stab':
      G.sheetTab = arg;
      renderOv();
      keep = false;
      break;
    case 'tree':
      G.tree = arg;
      renderOv();
      break;
    case 'skill':
      if (canLearn(p, arg)) {
        p.sk[arg] = 1;
        p.spts--;
        refresh(p);
        if (SKILLS[arg].row === 3) feat('cap');
        if (Object.keys(TREES).every(t => treePts(p, t) > 0)) feat('jack');
        sfx.level();
        buzz([15, 30, 15]);
        G.justLearned = arg;
        rerender();
        setTimeout(() => {
          G.justLearned = null;
        }, 700);
      } else sfx.click();
      break;
    case 'attr':
      if (p.pts > 0 && p.attr[arg] < 10) {
        p.attr[arg]++;
        p.pts--;
        const oh = p.maxHp,
          om = p.maxMp;
        refresh(p);
        p.hp += Math.max(0, p.maxHp - oh);
        p.mp += Math.max(0, p.maxMp - om);
        sfx.buy();
      }
      rerender();
      break;
    case 'equip': {
      if (G.cjob) {
        cjobLocked();
        break;
      }
      const i = findBag(arg);
      if (i < 0) break;
      const it = PARTY.bag[i];
      const cur = p.eq[it.slot];
      PARTY.bag.splice(i, 1);
      if (cur) PARTY.bag.push(cur);
      p.eq[it.slot] = it;
      refresh(p);
      sfx.click();
      rerender();
      break;
    }
    case 'unequip': {
      if (G.cjob) {
        cjobLocked();
        break;
      }
      const it = p.eq[arg];
      if (it && PARTY.bag.length < BAG_MAX) {
        PARTY.bag.push(it);
        p.eq[arg] = null;
        refresh(p);
        sfx.click();
      }
      rerender();
      break;
    }
    case 'stash': {
      const i = findBag(arg);
      PARTY.stash = PARTY.stash || [];
      if (i >= 0 && PARTY.stash.length < STASH_MAX) {
        const it = PARTY.bag.splice(i, 1)[0];
        it.fresh = false;
        PARTY.stash.push(it);
        sfx.click();
      }
      rerender();
      break;
    }
    case 'unstash': {
      const st = PARTY.stash || [],
        i = st.findIndex(x => x.uid === arg);
      if (i >= 0 && PARTY.bag.length < BAG_MAX) {
        PARTY.bag.push(st.splice(i, 1)[0]);
        sfx.click();
      }
      rerender();
      break;
    }
    case 'haggle':
      tryHaggle();
      rerender();
      break;
    case 'bmbuy':
      bmBuy();
      rerender();
      break;
    case 'locker':
      setMode('locker');
      break;
    case 'lockerback':
      openNPC('ratchet');
      break;
    case 'lock': {
      // locked items can't be sold, dropped or scrapped, by a click or by "Sell all"
      const i = findBag(arg);
      if (i >= 0) {
        PARTY.bag[i].lock = !PARTY.bag[i].lock;
        sfx.click();
      }
      rerender();
      break;
    }
    case 'drop': {
      if (G.cjob) {
        cjobLocked();
        break;
      }
      const i = findBag(arg);
      if (i >= 0 && !PARTY.bag[i].lock) PARTY.bag.splice(i, 1);
      rerender();
      break;
    }
    case 'sell': {
      // sell:<uid>:<store kind>. The fence pays full rate; other counters pay less (storeRate)
      const i = findBag(arg);
      if (i >= 0 && !PARTY.bag[i].lock) {
        PARTY.creds += sellPrice(PARTY.bag[i], parts[2]);
        PARTY.bag.splice(i, 1);
        bump('sold');
        sfx.coin();
      }
      rerender();
      break;
    }
    case 'sellcommon': {
      // clear out every Street-grade (common) item in one go
      let got = 0,
        n = 0;
      PARTY.bag = PARTY.bag.filter(it => {
        if (it.rar !== 0 || it.lock) return true;
        got += sellPrice(it, arg);
        n++;
        return false;
      });
      if (n) {
        PARTY.creds += got;
        bump('sold', n);
        sfx.coin();
      }
      rerender();
      break;
    }
    case 'spell':
      p.spell = +arg;
      rerender();
      break;
    case 'spsel':
      // what the ★ button does: the archetype's special or an unlocked active skill
      if (arg === 'arch' || activeOpen(p, arg)) {
        p.spSel = arg;
        sfx.click();
      }
      rerender();
      break;
    case 'buy':
      {
        const mc = Math.round(30 * buyMul());
        if (arg === 'med' && PARTY.creds >= mc && PARTY.med < 5) {
          PARTY.creds -= mc;
          PARTY.med++;
          sfx.buy();
        }
      }
      if (arg === 'reset') {
        const c = respecCost(p);
        if (respecRefund(p) > 0 && PARTY.creds >= c) {
          PARTY.creds -= c;
          respec(p);
          feat('respec');
          sfx.buy();
        }
      }
      if (arg === 'ammo') {
        const c = Math.round(30 * PL.length * buyMul());
        if (PARTY.creds >= c) {
          PARTY.creds -= c;
          for (const q of PL) q.ammo += 16;
          sfx.buy();
        }
      }
      rerender();
      break;
    case 'salvage': {
      const i = findBag(arg);
      if (i >= 0 && !PARTY.bag[i].lock && salvageParts(PARTY.bag[i])) {
        const n = salvageParts(PARTY.bag[i]);
        PARTY.parts = (PARTY.parts || 0) + n;
        PARTY.bag.splice(i, 1);
        bump('scrapped');
        sfx.clank();
      }
      rerender();
      break;
    }
    case 'reroll':
    case 'upgrade': {
      const it = p.eq[arg],
        c = a === 'reroll' ? REROLL : it && upgradeCost(it);
      if (
        it &&
        (PARTY.parts || 0) >= c.parts &&
        PARTY.creds >= c.creds &&
        (a === 'reroll' ? rerollItem(it) : upgradeItem(it))
      ) {
        PARTY.parts -= c.parts;
        PARTY.creds -= c.creds;
        refresh(p);
        bump('crafted');
        sfx.buy();
      }
      rerender();
      break;
    }
    case 'gmod': {
      const g = p.eq.gun,
        c = Math.round(GMODS[arg].price * buyMul());
      if (g && g.gmod !== arg && PARTY.creds >= c) {
        PARTY.creds -= c;
        g.gmod = arg;
        bump('gmods');
        sfx.buy();
      }
      rerender();
      break;
    }
    case 'cyber': {
      const l = p.cy[arg] || 0,
        c = Math.round(CYBER[arg].cost(l) * buyMul());
      if (l < cyMax(arg) && PARTY.creds >= c) {
        p.cy[arg] = l;
        if (CYBER[arg].rare) feat('rare');
        PARTY.creds -= c;
        p.cy[arg]++;
        refresh(p);
        sfx.buy();
      }
      rerender();
      break;
    }
    case 'tech': {
      const t = TECH[arg],
        c = t && Math.round(t.cost * buyMul());
      if (t && !hasTech(p, arg) && !(t.innate && t.innate(p)) && PARTY.creds >= c) {
        PARTY.creds -= c;
        p.tech = Object.assign({}, p.tech, { [arg]: 1 });
        refresh(p);
        bump('techs');
        sfx.buy();
        say(p, t.name.toUpperCase(), '#45d2ff', 70, 50);
      }
      rerender();
      break;
    }
    case 'fbuy': {
      const i = G.stock.findIndex(x => x.uid === arg);
      if (i >= 0 && PARTY.creds >= stockPrice(G.stock[i]) && PARTY.bag.length < BAG_MAX) {
        PARTY.creds -= stockPrice(G.stock[i]);
        PARTY.bag.push(gotItem(G.stock[i]));
        G.stock.splice(i, 1);
        sfx.loot();
      }
      rerender();
      break;
    }
    case 'hire': {
      const A = ALLIES[arg],
        ac = A ? Math.round(A.cost * buyMul()) : 0;
      if (A && PARTY.creds >= ac && !(PARTY.ally && PARTY.ally.type === arg)) {
        PARTY.creds -= ac;
        PARTY.ally = null;
        spawnAlly(arg);
        sfx.buy();
      }
      rerender();
      break;
    }
    case 'hirecrew':
      if (hireCrew(arg)) sfx.buy();
      rerender();
      break;
    case 'dismiss':
      PARTY.ally = null;
      G.ents = G.ents.filter(e => e.kind !== 'ally');
      rerender();
      break;
    case 'learn': {
      const s = SPELLS[arg];
      if (!p.spells.includes(arg) && p.D.a.mag >= s.req && PARTY.creds >= s.price) {
        PARTY.creds -= s.price;
        p.spells.push(arg);
        if (s.rare) feat('rare');
        sfx.level();
      }
      rerender();
      break;
    }
  }
  if (keep) {
    const c2 = ov.querySelector('.card');
    if (c2) c2.scrollTop = top;
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (G.mode === 'play' || G.mode === 'den')) togglePause();
});
