/* The 3D view in a real Chromium (software WebGL is enough): a street fight draws in 3D with no errors, the
 * picture is the lit street rather than a blank frame, the fighters are 3D figures and creatures are cards,
 * the Den falls back to 2D, Settings → View switches to the classic view and back, and every district
 * builds. If the browser has no WebGL 2 the game must simply stay 2D. Run by npm run test:browser. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
// SHOTS_DIR=dir saves a screenshot of every district and place there (CI uploads them for review)
const SHOTS = process.env.SHOTS_DIR;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
// how the stacked canvases look, shrunk to 64x36: a lit scene has colour and contrast, a failed frame is flat
const sample = () => {
  render();
  const g = document.getElementById('game'),
    c = document.createElement('canvas');
  c.width = 64;
  c.height = 36;
  const x = c.getContext('2d');
  // the 3D canvas underneath, then the game canvas over it, as the page stacks them
  x.drawImage(R3.cv, 0, 0, 64, 36);
  x.drawImage(g, 0, 0, 64, 36);
  const d = x.getImageData(0, 0, 64, 36).data;
  let sum = 0,
    sq = 0;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
    sum += l;
    sq += l * l;
  }
  const n = d.length / 4,
    mean = sum / n;
  return { mean, sd: Math.sqrt(sq / n - mean * mean) };
};

(async () => {
  const { chromium } = require('playwright');
  const { serve } = await import(pathToFileURL(path.join(__dirname, '..', 'tools', 'serve.mjs')).href);
  const port = 9100 + Math.floor(Math.random() * 800);
  const server = await serve(port);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failed = 0;
  const ok = (c, m) => {
    console.log((c ? 'PASS ' : 'FAIL ') + m);
    if (!c) failed++;
  };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errs.push(m.text());
    });
    await page.goto(`http://localhost:${port}/index.html`);
    await page.waitForFunction(() => typeof G !== 'undefined', null, { timeout: 10000 });
    const gl2 = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
    // this machine draws WebGL in software, which the game would leave 2D: force 3D for the checks
    await page.evaluate(() => {
      if (typeof r3Ready === 'function' && r3Ready()) R3.force = true;
      // and pin graphics to High: on CI's slow software WebGL the adaptive quality would otherwise step down,
      // a tier per stretch of slow frames, to the lean tier, which turns 3D off for the rest of the session
      prefs.gfx = 'high';
      prefs.tips = false;
      prefs.story = false;
      G.pendArch = ['samurai', 'runner'];
      newRun(false);
      startStage(1);
    });
    await page.waitForTimeout(1500);
    if (!gl2) {
      ok(
        await page.evaluate(() => R3.on === false && G.mode === 'play'),
        'no WebGL 2 here: the game plays in 2D'
      );
    } else {
      await page.evaluate(() => {
        G.banner = 0;
        const P = PL[0];
        for (const k of ['ganger', 'hound']) {
          const e = spawnEnemy(k, 1);
          e.x = P.x + 80;
          e.y = P.y;
          e.cool = 1e9;
        }
      });
      // the district is prepared off the main thread first, then shown
      await page.waitForFunction(() => R3.on, null, { timeout: 20000 });
      await page.waitForTimeout(300);
      const s = await page.evaluate(`(${sample})()`);
      Object.assign(
        s,
        await page.evaluate(() => ({
          on: R3.on,
          kinds: [...R3.pool.entries()].map(([e, o]) => [e.kind, !!o.root && !o.beast, o.pup])
        }))
      );
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, '00-street-fight.png') });
      ok(s.on, 'a street fight is drawn in 3D');
      ok(
        s.mean > 12 && s.sd > 12,
        `the picture is the lit street, not a blank frame (mean ${s.mean | 0}, spread ${s.sd | 0})`
      );
      ok(
        s.kinds.some(k => k[0] === 'player' && k[1]) && s.kinds.some(k => k[0] === 'ganger' && k[1]),
        'runners and gangers are 3D figures'
      );
      // painted models take over once they've loaded, and are posed by the same numbers as the puppets
      const painted = await page
        .waitForFunction(() => r3ModelsReady(), null, { timeout: 120000 })
        .then(() =>
          page.evaluate(() => {
            render();
            const o = R3.pool.get(PL[0]),
              foe = [...R3.pool.entries()].find(([e]) => e.kind === 'ganger'),
              v = new THREE.Vector3(),
              bad = [],
              // [hips, shoulders, front foot, back foot, front hand, back hand, knees, lean], as in figures.js
              poses = {
                idle: [0, -20, 0, -35, 5, 0, -4, 0, 8, -27, -4, -25, 4, 4, 0],
                walk: [0, -20, 0, -35, 7, -2, -7, 0, -2, -24, 4, -24, 4, 4, 0],
                punch: [0, -20, 0, -35, 7, 0, -6, 0, 19, -33, 2, -28, 4, 4, 3],
                upper: [0, -19, 0, -35, 6, 0, -6, 0, 13, -49, -5, -24, 4, 4, 2],
                kick: [0, -20, 0, -35, 23, -22, -3, 0, 3, -30, -9, -29, -3, 4, -4],
                slam: [0, -20, 0, -35, 8, 0, -7, 0, 16, -6, 10, -4, 4, 4, 8],
                raise: [0, -20, 0, -35, 8, 0, -7, 0, 4, -52, -4, -52, 4, 4, -4]
              };
            let worst = 0,
              far = 0;
            for (const name of Object.keys(R3_CAST)) {
              const M = R3M.got[name];
              if (!M) {
                bad.push(name + ' is missing');
                continue;
              }
              const P = { mdl: r3ModelMesh(M) },
                U = P.mdl.U,
                g = M.geo,
                n = g.attributes.position.count,
                at = new Float32Array(n * 3),
                rest = new Float32Array(n * 3);
              for (const [st, pose] of Object.entries(poses)) {
                r3ModelPose(P, { kind: 'npc', pal: {}, state: st, t: 5, x: 0, _pose: pose });
                for (let i = 0; i < n; i++) {
                  const b = g.attributes.aBone,
                    w = b.getZ(i) / 255;
                  v.set(
                    g.attributes.position.getX(i) * U.uK.value.x,
                    g.attributes.position.getY(i) * U.uK.value.y,
                    g.attributes.position.getZ(i) * U.uK.value.z
                  );
                  v.toArray(rest, i * 3);
                  const p = v
                    .clone()
                    .applyMatrix4(U.uB.value[b.getX(i)])
                    .multiplyScalar(1 - w);
                  p.addScaledVector(v.applyMatrix4(U.uB.value[b.getY(i)]), w).toArray(at, i * 3);
                }
                const len = (A, i, j) =>
                    Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]),
                  idx = g.index;
                let pull = 0;
                for (let k = 0; k < idx.count; k += 3)
                  pull = Math.max(
                    pull,
                    len(at, idx.getX(k), idx.getX(k + 1)) - len(rest, idx.getX(k), idx.getX(k + 1))
                  );
                worst = Math.max(worst, pull);
                if (pull > 16) bad.push(`${name} ${st} ${pull | 0}`);
                const low = Math.min(...at.filter((q, i) => i % 3 === 1));
                if (!Number.isFinite(low) || low < -8 || (st === 'idle' && low > 2))
                  bad.push(`${name} ${st} feet ${low}`);
                far = Math.max(far, ...at.map(Math.abs));
              }
              P.mdl.mt.dispose();
            }
            return { on: !!(o && o.mdl) && !!(foe && foe[1].mdl), bad, worst: worst | 0, far: far | 0 };
          })
        )
        .catch(e => ({ on: false, bad: [e.message], worst: -1, far: -1 }));
      ok(painted.on, 'and wear their painted models once those have loaded');
      ok(
        !painted.bad.length && painted.far < 90,
        `every model takes seven poses without tearing (${painted.bad.join('; ') || `longest pull ${painted.worst}`})`
      );
      // 'hound+' is the painted one, when it has arrived by now
      ok(
        s.kinds.some(k => k[0] === 'hound' && ['hound', 'hound+'].includes(k[2])),
        'a hound is its own 3D model'
      );
      // machines and beasts have their own bones: every move they make, checked the same way
      const beasts = await page.evaluate(() => {
        const bad = [],
          v = new THREE.Vector3(),
          moves = {
            hound: [
              { state: 'idle' },
              { state: 'walk', walk: 3 },
              { state: 'walk', walk: 9 },
              { state: 'walk', walk: 14 },
              { state: 'windup', t: 6 },
              { state: 'lunge', t: 6, z: 12 },
              { state: 'dead', t: 20 }
            ],
            mech: [
              { state: 'idle' },
              { state: 'walk', walk: 9 },
              { state: 'walk', walk: 26 },
              { state: 'aim', t: 21 },
              { state: 'shoot', t: 3 },
              { state: 'slam', t: 20 },
              { state: 'dead', t: 30 }
            ],
            dragon: [
              { state: 'idle' },
              { state: 'walk', walk: 9 },
              { state: 'breath', t: 20 },
              { state: 'swipe', t: 17 },
              { state: 'tail', t: 23 },
              { state: 'idle', ph: 'air', z: 40 },
              { state: 'dead', t: 30 }
            ],
            bike: [{ state: 'ride' }, { state: 'ride', walk: 5 }],
            car: [{ state: 'idle' }, { state: 'idle', walk: 7, col: '#8a3a3a' }],
            van: [{ state: 'idle' }, { state: 'idle', walk: 7, ramT: 9, ramY: 4 }],
            drone: [{ state: 'idle' }, { state: 'aim', t: 1 }, { state: 'dead', t: 8 }],
            turret: [{ state: 'idle' }, { state: 'idle', stunT: 9 }, { state: 'dead', t: 20 }],
            forklift: [{ state: 'idle' }, { state: 'idle', fs: 'line', walk: 6 }, { state: 'dead', t: 9 }],
            vend: [{ state: 'idle' }, { state: 'dead', t: 9 }],
            chest: [{ state: 'idle' }, { state: 'dead', t: 20 }]
          };
        let worst = 0;
        for (const kind in moves) {
          const M = R3M.got[kind];
          if (!M) {
            bad.push(kind + ' is missing');
            continue;
          }
          const kit = r3Kit(),
            o = { beast: kind, root: kit.root, body: kit.body, P: {} };
          r3ThingBeast(kit, o, M);
          const g = M.geo,
            n = g.attributes.position.count,
            K = o.mdl.U.uK.value,
            B = o.mdl.U.uB.value,
            at = new Float32Array(n * 3),
            rest = new Float32Array(n * 3);
          for (const m of moves[kind]) {
            // moves that ease in get time to arrive
            for (let i = 0; i < 30; i++) R3_MOVE[kind](o, { kind, x: 0, y: 0, z: 0, t: 0, walk: 0, ...m });
            for (let i = 0; i < n; i++) {
              const b = g.attributes.aBone,
                w = b.getZ(i) / 255;
              v.fromBufferAttribute(g.attributes.position, i)
                .multiply(K)
                .toArray(rest, i * 3);
              const p = v
                .clone()
                .applyMatrix4(B[b.getX(i)])
                .multiplyScalar(1 - w);
              p.addScaledVector(v.applyMatrix4(B[b.getY(i)]), w).toArray(at, i * 3);
            }
            const len = (A, i, j) =>
              Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]);
            let pull = 0;
            for (let k = 0; k < g.index.count; k += 3) {
              const [p, q] = [g.index.getX(k), g.index.getX(k + 1)];
              pull = Math.max(pull, len(at, p, q) - len(rest, p, q));
            }
            worst = Math.max(worst, pull);
            const low = Math.min(...at.filter((q, i) => i % 3 === 1));
            // the dragon is twice the size of the rest, and her wings are few and long triangles
            if (!(pull < (kind === 'dragon' ? 18 : 9))) bad.push(`${kind} ${m.state} pulls ${pull}`);
            if (!Number.isFinite(low) || low < (kind === 'dragon' ? -12 : -5) || low > 3 + (m.z ? 12 : 0))
              bad.push(`${kind} ${m.state} feet ${low}`);
          }
          r3ThingDrop(o);
        }
        // and what a runner holds is a painted weapon with the old simple shape out of the way
        const p = PL[0],
          had = p.eq.weapon,
          names = [];
        for (const look of ['pipe', 'blade', 'hammer', 'whip']) {
          p.eq.weapon = { ...(had || {}), look };
          p.state = 'idle';
          render();
          const P = R3.pool.get(p);
          names.push(
            P.tool && P.tool.mesh.visible ? P.tool.M.name : P.whip && P.whip.g.visible ? 'whip' : '-'
          );
          if (P.wpn.layers.mask) names.push('box');
        }
        p.eq.weapon = had;
        // a rider sits on a painted bike, and in a painted car
        const was = [p.bk, p.ride];
        p.ride = true;
        const rides = [false, true].map(car => {
          p.bk = { v: 2, car };
          render();
          const P = R3.pool.get(p),
            n = P.bike && P.bike.mdl && P.bike.mdl.M.name;
          r3RideDrop(P);
          return n;
        });
        [p.bk, p.ride] = was;
        render();
        return { bad, worst, names: names.join(' '), rides: rides.join(' ') };
      });
      ok(
        !beasts.bad.length,
        `the dragon, the hellhound and the machines make every move without tearing (${beasts.bad.join('; ') || 'longest pull ' + beasts.worst.toFixed(1)})`
      );
      ok(
        beasts.names === 'w_pipe w_katana w_hammer whip',
        `weapons in hand are the painted ones (${beasts.names})`
      );
      ok(beasts.rides === 'bike car', `and so are the bike and the car a runner rides (${beasts.rides})`);
      // the street's people and clutter are drawn in numbers: one draw call a kind, however many there are
      const herd = await page.evaluate(() => {
        const props = G.props;
        G.props = ['crate', 'crate', 'drum', 'can'].map((kind, i) => ({
          kind,
          x: G.camX + W / 2 + i * 30,
          y: 215,
          z: 0,
          hp: 3
        }));
        render();
        const n = Object.fromEntries(Object.entries(R3.herds || {}).map(([k, h]) => [k, h.mesh.count])),
          near = R3.crowd.list.filter(o => Math.abs(o.x - G.camX - W / 2) < W).length,
          people = R3_LOOKERS.reduce((a, k) => a + (n[k] || 0), 0),
          boxes = R3.crowd.body.visible || R3.olds.some(o => o.g.visible);
        // and before a model has arrived, the simple shapes stand in
        const had = {};
        for (const k of [...R3_LOOKERS, 'crate']) {
          had[k] = R3M.got[k];
          R3M.got[k] = null;
        }
        render();
        const back = R3.crowd.body.visible && [...R3.propPool.values()][0].children[0].visible;
        Object.assign(R3M.got, had);
        G.props = props;
        render();
        return { n, near, people, boxes, back };
      });
      ok(
        herd.people >= herd.near && herd.near > 0 && !herd.boxes,
        `onlookers are painted people, and nothing on the street is a plain box (${herd.people} drawn)`
      );
      ok(herd.n.crate >= 2 && herd.n.drum >= 1 && herd.n.can >= 1, 'and so are crates, drums and cans');
      ok(herd.back, 'and the simple shapes stand in until a model has arrived');
      // elbows bend back, as the 2D figure draws them: seen from the side, each elbow sits on the back side of
      // the line from shoulder to hand (the 3D pose once flipped the bend and every elbow pointed forward)
      const elbows = await page.evaluate(() => {
        // on the block puppet, which stands in for a model that hasn't loaded
        const had = R3M.got.vex;
        R3M.got.vex = null;
        render();
        const P = R3.pool.get(PL[0]),
          side = (sh, el, h) => (h.x - sh.x) * (el.y - sh.y) - (h.y - sh.y) * (el.x - sh.x),
          mid2 = (m, p) => ({ x: 2 * m.position.x - p.x, y: 2 * m.position.y - p.y });
        const fe = P.fElbow.position,
          be = mid2(P.bArmL, P.bHand.position);
        const r = [
          side(mid2(P.fArmU, fe), fe, P.fHand.position),
          side(mid2(P.bArmU, be), be, P.bHand.position)
        ];
        R3M.got.vex = had;
        render();
        return r;
      });
      ok(
        elbows.every(c => c < 0),
        `elbows bend back on both arms (${elbows.map(c => c.toFixed(1)).join(', ')})`
      );
      // held upright, a phone's camera stands further back: the fog has to go with it
      const fog = await page.evaluate(() => {
        const was = [VH, BAND];
        VH = 1039;
        BAND = 500;
        render();
        const d = R3.cam.position.distanceTo(new THREE.Vector3(R3.cam.position.x, 0, zOf(R3_MIDY))),
          near = R3.scene.fog.near;
        [VH, BAND] = was;
        render();
        return [Math.round(d), Math.round(near)];
      });
      ok(fog[1] >= fog[0] - 400, `the street isn't lost in fog on a tall screen (${fog})`);
      ok(
        await page.evaluate(() => getComputedStyle(document.body).color === 'rgb(239, 233, 255)'),
        'and turning 3D on leaves the menus their own colour'
      );
      // the street layer: the road mirrors the scene, figures carry their side's light, a broken crate bursts
      const street = await page.evaluate(() => {
        const keep = prefs.gfx;
        prefs.gfx = 'high';
        G.props.push({ kind: 'crate', x: PL[0].x + 60, y: 220, z: 0 });
        render();
        render();
        const mirror = R3_MIRROR.uMirK.value;
        G.props.pop();
        G.t++;
        render();
        const foe = G.ents.find(e => e.kind === 'ganger'),
          o = {
            mirror,
            chunks: R3.chunks.list.length,
            crowd: R3.crowd && R3.crowd.list.length,
            sides: [R3.pool.get(PL[0]).teamCol, R3.pool.get(foe).teamCol]
          };
        const gl = R3.r.getContext();
        o.err = gl.getError();
        prefs.gfx = 'low';
        render();
        o.low = R3_MIRROR.uMirK.value;
        prefs.gfx = keep;
        render();
        return o;
      });
      ok(
        street.mirror === 1 && street.low === 0,
        'a wet road mirrors the street at full quality, and not on Low'
      );
      ok(street.chunks > 5, `a broken crate bursts into pieces (${street.chunks})`);
      ok(street.crowd > 5, `onlookers line the pavement (${street.crowd})`);
      ok(
        street.sides[0] !== street.sides[1],
        `runners and foes are lit in different colours (${street.sides})`
      );
      ok(street.err === 0, 'with no WebGL errors');
      const t = await page.evaluate(() => {
        const t0 = performance.now();
        for (let i = 0; i < 10; i++) render();
        return (performance.now() - t0) / 10;
      });
      ok(t < 60, `a frame takes ${t.toFixed(1)} ms even on software WebGL`);
      await page.evaluate(() => {
        prefs.view = '2d';
        render();
      });
      ok(await page.evaluate(() => R3.on === false), 'Settings → View: Classic 2D switches it off');
      await page.evaluate(() => {
        prefs.view = '3d';
      });
      // every district builds and draws
      const built = [],
        flat = [];
      // a district or place on screen: it must not be a flat frame, and CI keeps a picture of it
      const look = async name => {
        await page.evaluate(() => {
          G.banner = 0;
          G.tip = null;
          G.toasts = []; // a feat popping up would hide the scene
        });
        await page.waitForTimeout(250);
        const m = await page.evaluate(`(${sample})()`);
        if (!(m.mean > 6 && m.sd > 6)) flat.push(`${name} (mean ${m.mean | 0}, spread ${m.sd | 0})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') });
      };
      const n = await page.evaluate(() => STAGES.length);
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < n; i++) {
          await page.evaluate(i => {
            startStage(i);
            G.banner = 0;
          }, i);
          const t = await page
            .waitForFunction(i => (render(), R3.on && R3.key.includes(STAGES[i].name)), i, {
              timeout: 90000
            })
            .then(() => true)
            .catch(() => false);
          if (k === 0) built.push(t);
          if (k === 0 && t) await look(`district-${i + 1}`);
        }
      ok(built.every(Boolean), `all ${built.length} districts build in 3D`);
      // and every other place: the Den, a Sprawl block, a room inside, training, a drive and a flight
      const places = {
        den: () => {
          newRun(false);
          enterDen();
        },
        block: () => startWorld(false),
        room: () => {
          const b = G.wd.street.buildings.find(x => ['hideout', 'business', 'home'].includes(x.type));
          startHack(b);
          hackWin();
          setMode('play');
        },
        training: () => startTraining(),
        drive: () => {
          startDrive('causeway', false);
          setMode('play');
        },
        flight: () => {
          startFlight('skyline', false);
          setMode('play');
        },
        roof: () => roofStart(),
        rooftops: () => startPark('market', false),
        lobby: () => heistStart('front', false),
        vault: () => {
          heistStage({ win: true });
          heistGo();
        },
        stealth: () => startStealth('arcology', false),
        // the last district: no buildings, a ship, and a boss whose hook, cab and crane loads are their own models
        docks: () => {
          newRun(false, true);
          startStage(6);
          G.waveLive = true;
          for (const k of ['crane', 'forklift', 'docker']) spawnEnemy(k, 1).x = G.camX + 300;
          G.load = { x: G.camX + 200, y: 215, t: 70, c: 1 };
        }
      };
      for (const [name, fn] of Object.entries(places)) {
        await page.evaluate(`(${fn})()`);
        const on = await page
          // the corp floor is the heaviest place to build, and CI's software WebGL is slow: allow time
          .waitForFunction(() => (render(), R3.on || R3.ok === false), null, { timeout: 90000, polling: 250 })
          .then(() => page.evaluate(() => R3.on))
          .catch(() => false);
        const kinds = await page.evaluate(() => [...R3.pool.values()].map(o => o.pup));
        const why = on ? '' : await page.evaluate(() => R3.why || (R3.ok === false ? '3D switched off' : ''));
        if (on) await look(name);
        ok(
          on && !kinds.includes('card'),
          on
            ? `${name} is drawn in 3D, with no flat cards (${[...new Set(kinds)].join(', ') || 'nobody'})`
            : `${name} is drawn in 3D (${why || 'timed out after 90 s waiting for it to build'})`
        );
      }
      // a boss's entrance has the camera to itself, then hands it back; and an ending is staged in its own place
      const wait3d = () =>
        page.waitForFunction(() => (render(), R3.on || R3.ok === false), null, {
          timeout: 90000,
          polling: 250
        });
      await page.evaluate(() => {
        prefs.story = true;
        newRun(false, true);
        startStage(0);
        G.cut = null;
      });
      await wait3d();
      const ent = await page.evaluate(() => {
        const at = () => (render(), R3.cam.position.toArray().map(Math.round).join()),
          street = at(),
          e = spawnEnemy('troll', 1);
        e.x = G.camX + W - 40;
        cutBoss(e);
        const seen = new Set();
        for (const n of [20, 60, 70]) {
          for (let i = 0; i < n; i++) update();
          seen.add(at());
        }
        const cine = G.cut && G.cut.cine;
        G.cut = null;
        SHOT.at = -1e9; // skip the glide back
        return {
          cine,
          n: seen.size,
          away: !seen.has(street),
          back: R3.cam.position.x > 0 && at() !== [...seen][2]
        };
      });
      ok(
        ent.cine && ent.n === 3 && ent.away && ent.back,
        'a boss arrives in three shots, then the fight has its camera back'
      );
      await page.evaluate(() => {
        startStage(6);
        G.cut = null;
      });
      await wait3d();
      await page.evaluate(() => {
        G.choices = { books: 'leak', voss: 'wipe' };
        endingStart(true, () => setMode('win'));
        for (let i = 0; i < 40; i++) update();
      });
      await wait3d();
      await look('ending-ship');
      await page.evaluate(() => {
        for (let i = 0; i < 900 && G.ending.at === 'ship'; i++) update();
      });
      await page.waitForFunction(() => (update(), render(), R3.on && G.ending.hold === 0), null, {
        timeout: 90000,
        polling: 250
      });
      await page.evaluate(() => {
        for (let i = 0; i < 40; i++) update();
      });
      await look('ending-street');
      ok(
        await page.evaluate(() => R3.on && curS().name === 'Neon Market' && !!G.cut),
        'an ending plays on the quay, then in the place it is about'
      );
      await page.evaluate(() => {
        endingDone();
        prefs.story = false;
      });
      // a Sprawl door is part of the scene, behind a runner standing at it, not painted over the whole picture;
      // and the 2D street's reflection list doesn't pile up while the block is drawn in 3D
      await page.evaluate(`(${places.block})()`);
      await page
        .waitForFunction(() => (render(), R3.on && R3.key.startsWith('block')), null, {
          timeout: 90000,
          polling: 250
        })
        .catch(() => {});
      const door = await page.evaluate(() => {
        const b = G.wd.street.buildings.find(x => x.type !== 'secret'),
          P = PL[0];
        P.x = b.x;
        P.y = FY0 + 6;
        G.camX = Math.max(0, b.x - W / 2);
        for (let i = 0; i < 30; i++) render();
        const d = R3.decals && R3.decals.get('b' + b.id);
        return {
          on: R3.on,
          inScene: !!d && d.mesh.visible && d.mesh.parent === R3.world,
          behind: !!d && d.mesh.position.z < zOf(P.y),
          refl: REFL.length
        };
      });
      ok(
        door.on && door.inScene && door.behind,
        `a Sprawl door stands in the 3D street, behind the runner at it (${JSON.stringify(door)})`
      );
      ok(door.refl < 64, `the street's reflection list stays small in 3D (${door.refl})`);
      ok(
        !flat.length,
        'every district and place draws a lit scene' + (flat.length ? ': ' + flat.join(', ') : '')
      );
      // photo mode: the saved picture is the 3D street from the photo's own camera, at full size
      const shot = await page.evaluate(async () => {
        const was = [G.mode, prefs.gfx];
        G.mode = 'pause';
        photoOpen();
        photoSet('yaw', 30);
        photoAct('look', 'noir');
        const blob = await new Promise(r => photoShot(r)),
          bm = await createImageBitmap(blob),
          c = document.createElement('canvas');
        c.width = 64;
        c.height = 36;
        const g = c.getContext('2d');
        g.drawImage(bm, 0, 0, 64, 36);
        const d = g.getImageData(0, 0, 64, 36).data;
        let sum = 0,
          tint = 0;
        // the caption is in the top right corner: look at the rest
        for (let i = 64 * 4 * 10; i < d.length; i += 4) {
          sum += d[i];
          tint = Math.max(tint, Math.abs(d[i] - d[i + 2]));
        }
        photoAct('look', 'none');
        setMode(was[0]);
        return { on: R3.on, w: bm.width, h: bm.height, mean: sum / (64 * 26), tint, type: blob.type };
      });
      ok(
        shot.on && shot.type === 'image/png' && Math.max(shot.w, shot.h) >= 1900 && shot.mean > 8,
        `photo mode saves the 3D street full size (${shot.w}x${shot.h}, mean ${shot.mean | 0})`
      );
      ok(shot.tint < 30, `and noir takes the colour out of it (${shot.tint})`);
      // and the worlds it leaves behind are let go, textures and shadow maps included: a leak here piles up
      // until a phone (or CI's software WebGL) drops the context and the game falls back to 2D. Build every
      // place a second time: the second round must end where the first did.
      // measured in the Den both times: it holds the same things every visit (the corp floor's layout is random)
      // each build gets 90 s, as in the first round: a place built again compiles its shaders again (the old
      // ones go with the old world), and on a slow CI runner the Den alone took 37 s the first time, so 45 s
      // failed main once with nothing wrong. One that doesn't come up still stops the round and says why,
      // instead of every place after it waiting out its own timeout (that ran CI past its time limit once)
      const build = async (name, fn) => {
        await page.evaluate(`(${fn})()`);
        const up = await page
          .waitForFunction(() => (render(), R3.on || R3.ok === false), null, { timeout: 90000, polling: 250 })
          .then(() => page.evaluate(() => R3.on))
          .catch(() => false);
        if (up) return null;
        return page.evaluate(
          n =>
            `${n} didn't come up again (ok ${R3.ok}, tier ${gfxTier()}, key ${R3.key || '-'}, pending ${R3.pending || '-'}${R3.why ? ', ' + String(R3.why).split('\n')[0] : ''})`,
          name
        );
      };
      // the fighters' models are shared and kept for good, and which ones have been drawn by now is up to the dice:
      // let them all go before each count, so only those in the Den are back
      const count = () =>
        page.evaluate(() => {
          for (const M of Object.values(R3M.got))
            if (M) for (const k of ['geo', 'map', 'mask']) M[k].dispose();
          for (const p of PL) p.inv = 0; // a runner blinks at first: mid-blink, she and what she holds aren't drawn
          render();
          return { ...R3.r.info.memory, ok: R3.ok };
        });
      let stuck = await build('den', places.den);
      const a = await count();
      for (const [name, fn] of Object.entries(places)) {
        if (stuck) break;
        stuck = await build(name, fn);
      }
      if (!stuck) stuck = await build('den', places.den);
      const b = await count();
      ok(
        !stuck && b.ok && b.geometries <= a.geometries + 3 && b.textures <= a.textures + 3,
        stuck ||
          `building every place again frees the old ones (geometries ${a.geometries} → ${b.geometries}, textures ${a.textures} → ${b.textures})`
      );
    }
    ok(!errs.length, 'no errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) {
    console.log('FAIL ' + (e && e.stack ? e.stack : e));
    failed++;
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(failed ? 1 : 0);
})();
