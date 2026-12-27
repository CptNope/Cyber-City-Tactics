/* Cyber City Tactics service worker.
 *
 * App-shell model: every file the game needs is precached together under one versioned cache, and the page
 * is always served from that cache. That way the HTML, CSS and scripts can never come from two different
 * versions. When a new version is deployed, the browser downloads it in the background; the game then shows
 * an "update ready" bar (src/js/pwa.js) and the new version takes over only when the player says so.
 *
 * The BUILD block below is rewritten by tools/build.mjs: VERSION is a hash of every precached file, so it
 * changes whenever any of them does. Run `npm run build` before you commit.
 */

/* BUILD:MANIFEST */
const VERSION = '1a8bfdefa32a';
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'src/css/game.css',
  'src/fonts/teko-500.woff',
  'src/fonts/teko-600.woff',
  'src/fonts/chakra-petch-400.woff',
  'src/fonts/chakra-petch-600.woff',
  'src/js/version.js',
  'src/js/core/canvas.js',
  'src/js/core/utils.js',
  'src/js/core/audio.js',
  'src/js/core/music.js',
  'src/js/data/tracks.js',
  'src/js/core/recorded.js',
  'src/js/core/input.js',
  'src/js/data/content.js',
  'src/js/data/gear.js',
  'src/js/data/world.js',
  'src/js/data/legend-data.js',
  'src/js/systems/legend.js',
  'src/js/systems/story.js',
  'src/js/systems/soundscape.js',
  'src/js/systems/skills.js',
  'src/js/systems/haggle.js',
  'src/js/game/state.js',
  'src/js/game/flow.js',
  'src/js/game/combat.js',
  'src/js/game/props.js',
  'src/js/game/finishers.js',
  'src/js/game/weather.js',
  'src/js/game/rival.js',
  'src/js/game/runners.js',
  'src/js/game/allies.js',
  'src/js/game/crew.js',
  'src/js/game/enemies.js',
  'src/js/game/docks.js',
  'src/js/game/update.js',
  'src/js/modes/sprawl.js',
  'src/js/modes/blackmarket.js',
  'src/js/modes/safehouse.js',
  'src/js/modes/turf.js',
  'src/js/modes/tags.js',
  'src/js/modes/choices.js',
  'src/js/modes/ending.js',
  'src/js/modes/dungeons.js',
  'src/js/modes/hacking.js',
  'src/js/modes/training.js',
  'src/js/modes/coach.js',
  'src/js/modes/arena.js',
  'src/js/modes/gauntlet.js',
  'src/js/modes/bossrush.js',
  'src/js/modes/nightshift.js',
  'src/js/modes/jobs.js',
  'src/js/modes/drive.js',
  'src/js/modes/ghost.js',
  'src/js/modes/stealth.js',
  'src/js/modes/flight.js',
  'src/js/modes/heist.js',
  'src/js/modes/parkour.js',
  'src/js/modes/net.js',
  'vendor/three.min.js',
  'src/js/render/figures.js',
  'src/js/render/atmos.js',
  'src/js/render/looks.js',
  'src/js/render/intro.js',
  'src/js/render/vehicles.js',
  'src/js/render/facility.js',
  'src/js/render/air.js',
  'src/js/render/world.js',
  'src/js/render/docks.js',
  'src/js/render/sprawl.js',
  'src/js/render/hud.js',
  'src/js/render/r3d.js',
  'src/js/render/r3model.js',
  'src/js/render/r3things.js',
  'src/js/render/r3herd.js',
  'src/js/render/r3figs.js',
  'src/js/render/r3beasts.js',
  'src/js/render/r3fx.js',
  'src/js/render/r3world.js',
  'src/js/render/r3street.js',
  'src/js/render/r3docks.js',
  'src/js/render/r3heist.js',
  'src/js/render/r3park.js',
  'src/js/render/r3shots.js',
  'src/js/ui/attract.js',
  'src/js/ui/screens.js',
  'src/js/ui/overlay.js',
  'src/js/ui/photo.js',
  'src/js/ui/actions.js',
  'src/js/pwa.js',
  'src/js/sync.js',
  'src/js/main.js',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/shortcut-daily.png',
  'icons/shortcut-sprawl.png',
  'icons/shortcut-arena.png',
  'icons/shortcut-codex.png',
  'models/avatar.ccm',
  'models/bike.ccm',
  'models/can.ccm',
  'models/car.ccm',
  'models/chest.ccm',
  'models/crate.ccm',
  'models/doc.ccm',
  'models/docker.ccm',
  'models/dragon.ccm',
  'models/drone.ccm',
  'models/drum.ccm',
  'models/dumpster.ccm',
  'models/forklift.ccm',
  'models/ganger.ccm',
  'models/ghoul.ccm',
  'models/gutterking.ccm',
  'models/hound.ccm',
  'models/hydrant.ccm',
  'models/jinx.ccm',
  'models/juno.ccm',
  'models/kiosk.ccm',
  'models/kit.ccm',
  'models/mech.ccm',
  'models/mei.ccm',
  'models/ninja.ccm',
  'models/nova.ccm',
  'models/onlook1.ccm',
  'models/onlook2.ccm',
  'models/onlook3.ccm',
  'models/onlook4.ccm',
  'models/orc.ccm',
  'models/pixel.ccm',
  'models/ratchet.ccm',
  'models/raze.ccm',
  'models/rook.ccm',
  'models/saint.ccm',
  'models/sal.ccm',
  'models/sec.ccm',
  'models/shaman.ccm',
  'models/suit.ccm',
  'models/thrall.ccm',
  'models/turret.ccm',
  'models/van.ccm',
  'models/vane.ccm',
  'models/vend.ccm',
  'models/vesper.ccm',
  'models/vex.ccm',
  'models/voss.ccm',
  'models/w_axe.ccm',
  'models/w_bat.ccm',
  'models/w_baton.ccm',
  'models/w_chain.ccm',
  'models/w_hammer.ccm',
  'models/w_heavy.ccm',
  'models/w_katana.ccm',
  'models/w_knucks.ccm',
  'models/w_launcher.ccm',
  'models/w_light.ccm',
  'models/w_pipe.ccm',
  'models/w_rail.ccm',
  'models/w_rifle.ccm',
  'models/w_shot.ccm',
  'models/w_smart.ccm',
  'models/w_smg.ccm',
  'models/w_staff.ccm',
  'models/wen.ccm',
  'audio/sounds.ccs'
];
/* /BUILD:MANIFEST */

const SHELL = 'cct-shell-' + VERSION;
const RUNTIME = 'cct-runtime-' + VERSION; // anything fetched later; per version, so nothing goes stale
// The soundtrack: too big to download up front, so each track is kept the first time it plays. Its address carries
// its own version (music/boss.mp3?v=...), so it survives updates of the game that leave it alone.
const MUSIC = 'cct-music';
// (the brand fonts ship with the game, so nothing is fetched from other sites)

self.addEventListener('install', event => {
  // cache: 'reload' skips the HTTP cache so a deploy never precaches a stale file.
  event.waitUntil(
    caches.open(SHELL).then(cache => cache.addAll(PRECACHE.map(url => new Request(url, { cache: 'reload' }))))
  );
  // Normally no skipWaiting(): the player decides when to switch (see the message handler). The exception is
  // coming from the old single-file version, which has no update bar; it's safe to take over at once.
  event.waitUntil(
    caches.keys().then(keys => {
      if (keys.some(k => /^cs-v\d+$/.test(k))) return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            k => (k.startsWith('cct-shell-') && k !== SHELL) || (k.startsWith('cct-runtime') && k !== RUNTIME)
          )
          .map(k => caches.delete(k))
      );
      // Caches from the old single-file version of the game.
      await Promise.all(keys.filter(k => /^cs-v\d+$/.test(k)).map(k => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', event => {
  // only the game's own pages may tell the new version to take over
  const from = event.source && event.source.url ? new URL(event.source.url).origin : event.origin;
  if (from !== self.location.origin) return;
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The page itself: always the precached shell (works offline, never mixes versions). Only the game's own
  // page, though: opening a file from the site directly (the trailer, a screenshot) goes to the network.
  const last = url.pathname.split('/').pop(),
    isPage = last === '' || last === 'index.html' || !last.includes('.');
  if (req.mode === 'navigate' && url.origin === location.origin && isPage) {
    event.respondWith(
      (async () => {
        const shell = await caches.open(SHELL);
        const hit = (await shell.match('index.html')) || (await shell.match('./'));
        if (hit) return hit;
        try {
          return await fetch(req);
        } catch (err) {
          return new Response('<h1>Offline</h1><p>Cyber City Tactics has not finished downloading yet.</p>', {
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
            status: 503
          });
        }
      })()
    );
    return;
  }

  if (req.mode === 'navigate') return; // a file opened directly: straight from the network, not cached
  // Game files: cache first from the shell, network as a fallback. Only files under the game's own folder, and
  // only from this version's own caches: the site's origin (cptnope.github.io) is shared with other projects,
  // and caches.match() would search their caches too.
  const scope = new URL(self.registration.scope).pathname;
  if (url.origin === location.origin && url.pathname.startsWith(scope)) {
    if (url.pathname.startsWith(scope + 'audio/music/')) {
      event.respondWith(
        (async () => {
          const music = await caches.open(MUSIC),
            hit = await music.match(req);
          if (hit) return hit;
          const res = await fetch(req);
          if (res.ok) {
            await music.delete(req, { ignoreSearch: true }); // an older version of the same track
            music.put(req, res.clone()).catch(() => {}); // (a full disk: play it anyway)
          }
          return res;
        })()
      );
      return;
    }
    event.respondWith(
      (async () => {
        const hit =
          (await (await caches.open(SHELL)).match(req, { ignoreSearch: true })) ||
          (await (await caches.open(RUNTIME)).match(req, { ignoreSearch: true }));
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) (await caches.open(RUNTIME)).put(req, res.clone());
        return res;
      })()
    );
    return;
  }
});
