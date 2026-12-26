# Testing and CI

Every test loads the real game scripts. Headless tests run in Node with a stubbed DOM (`tests/harness.js`) and drive the game with key presses and menu clicks. Browser tests use Playwright and real Chromium.

| Command | What it does |
|---|---|
| `npm test` | Every headless test, including two bot playthroughs |
| `npm run test:quick` | The same without the bots |
| `npm run test:browser` | Both builds boot, the manifest, shortcuts, offline play, the update flow, and online co-op between two real pages |
| `npm run build` / `npm run check` | Stamp the version and refresh the precache list and single-file build / fail if that's out of date |

| File | Runs in | Min passes | What it covers |
|---|---|---|---|
| `arena-bot.test.js` | headless |  | Bot plays the Arena until it falls; checks waves, perks and scoring. |
| `balance.test.js` | headless | 6 | Foes scale with the party's level as well as the district; jobs keep their own tuning; retry grace eases only the district you fell in. |
| `blackmarket.test.js` | headless | 9 | Sable, the black-market trader. |
| `browser.test.js` | browser |  | Browser checks with Playwright (npm i -D playwright, then npm run test:browser). |
| `campaign-bot.test.js` | headless |  | Bot plays the whole campaign on Runner difficulty, dodging like a careful player. It must win, and fails if it needs more than four continues (see [[Balancing]]). |
| `choices.test.js` | headless | 17 | Choices that change the campaign. |
| `chrome.test.js` | headless | 36 | Grabs and chrome techniques. |
| `companions.test.js` | headless |  | Hired companions and the Barrier and Chain Lightning spells. |
| `content.test.js` | headless | 37 | Shaman and Rigger, summons, mutators, coats, block events, the Lantern Vault, run history, the rename. |
| `drive.test.js` | headless | 36 | Driving missions (modes/drive.js). |
| `expansion.test.js` | headless | 155 | Mutators (Turbo, Fog, Split, Pacifist), block events (acid rain, corp parade, manhunt), Doc's neural reset and co-op revive. |
| `flight.test.js` | headless | 34 | Flight jobs (modes/flight.js). |
| `gear.test.js` | headless | 20 | Borderlands-style gear. |
| `grabs.test.js` | headless | 22 | Double Dragon grabs. |
| `graphics.test.js` | headless | 38 | Drawing rules that are easy to break and hard to spot. |
| `legend.test.js` | headless | 41 | Feats, legendaries, the Codex, lore, Decker unlock, bounties, hidden doors, couriers, daily challenge. |
| `lobby.test.js` | headless | 43 | The online lobby Worker (server/worker.js), run in Node with an in-memory Durable Object stand-in. |
| `livingsprawl.test.js` | headless | 32 | Day and night, the block’s memory of what you did, buildings that remember the room you left, sentry turrets and hacking in a fight. |
| `market.test.js` | headless | 15 | District 4, the Undercity Market. |
| `mastery.test.js` | headless | 25 | Archetype mastery: the tiers, the growing numbers, and every archetype's tier III twist; the HUD's Archon counter and skill frames. |
| `hackgames.test.js` | headless | 28 | The newer locks: which building gets which, Sequence, Trace and Firewall wins, misses and lockouts, icebreakers, Port Scanner, and the card. |
| `sync.test.js` | headless | 42 | Cloud save: change stamps, save codes (round trip, junk, half codes, invite codes), and the sync file with a fake handle: first link, newer file offered, keep or load, older file overwritten, a missing file, Resume, Unlink. |
| `gauntlet.test.js` | headless | 38 | The Gauntlet: seeds and plans, the pick screen, one life, perks between districts, depth scaling, falling and winning, never saving, today's run, shared links. |
| `crew.test.js` | headless | 30 | Crew contracts: hiring at Kit's, each special, the cooldown, downed and revived, paydays and loyalty, the loyal specials, saving. |
| `safehouse.test.js` | headless | 19 | Safehouse upgrades: buying, the bolt-hole's price and heat, the scanner, the armory on a new block, the med bay once a block, saving, and fresh parties starting clean. |
| `fireteam.test.js` | headless | 16 | Kagemori fireteams: the unit, the spotter's mark and its damage, the shield covering the gunner, the medic's revive, one payout only, a medic hit mid-revive, no medic left. |
| `chase.test.js` | headless | 14 | The car chase: the roof gun, the car slam, the wider car in traffic, pursuit cars, the passenger's free window shots, hits passed to the car, the finish. |
| `finishers.test.js` | headless | 14 | Environmental finishers: the street's barrels, into the fire, a drum and its blast, a boss taking a quarter, the live floor. |
| `delivery.test.js` | headless | 13 | The delivery run: what crashes, wrecks and hits cost, pay by the share that arrives, the mint bonus, cargo lost, too late. |
| `turf.test.js` | headless | 17 | Crew turf: nobody warm, a warm crew taking the block, friendly patrols, the tithe, Landlord, standing slipping, saving. |
| `weather.test.js` | headless | 14 | Weather: which is where, slick wet streets, drones shorting out, gunmen in fog, the Den dry, fog break-ins, acid-rain corrosion. |
| `tags.test.js` | headless | 15 | Graffiti tags: spraying, cred over time, painters covering a tag, stopping one, saving. |
| `rival.test.js` | headless | 22 | Vane: where Vane turns up, the count of what hits, the memory and resistance, getting tougher, both specials, the Sprawl, the legend. |
| `security.test.js` | headless | 30 | Security guards: saves and snapshots defused, the CSP (and the single file's script hash, and `_headers` matching it with `frame-ancestors`), no inline handlers or eval, the lobby allow-list, the service worker's scope, and CI locked down (read-only, pinned Actions, exact dev tools). |
| `mechanics.test.js` | headless |  | Core combat mechanics. |
| `online.test.js` | browser |  | Online co-op in a real Chromium: long codes and room codes, a second friend joining the same room code mid-run as runner 3 with their own buttons, leaving and dropping (the bench), rejoining as the same runner. |
| `view3d.test.js` | headless | 12 | The 3D view's plumbing: no three.js means 2D, the depth mapping and camera angle, the pose and dress the 2D figure hands the puppet, and the vendored bundle (licence, every name the renderer uses, no eval). |
| `view3d.browser.js` | browser |  | The 3D view in Chromium on software WebGL: a lit street, puppets and 3D models, Classic 2D switches it off, all six districts and every other place (the Den, a Sprawl block, a room, training, a drive, a flight, the roof, the corp floor) build in 3D and draw a lit scene, old districts are freed, no errors. With `SHOTS_DIR` set it saves a picture of each. |
| `pwa.test.js` | headless | 15 | PWA helpers that don't need a real browser, and the Android back button (pause, resume, leave from the title). |
| `robust.test.js` | headless | 34 | The audit fixes: corrupt saves, "Not yet", side-job gear lock, haul once per knockdown, runner 2 drops, online message checks. |
| `screen.test.js` | headless | 20 | Full-screen fitting on every screen shape, and every campaign district still playable at every view width (wave triggers must stay reachable when the view is wider than 480). |
| `sets.test.js` | headless | 29 | Maker sets, cyberdecks and the four active skills, and saving the deck and the ★ choice. |
| `shaman.test.js` | headless | 20 | The Shaman tree: hexes, withering, spirit kin, ward totems and the Totem, the wild call and the spirit walk. |
| `shop.test.js` | headless | 41 | The bigger party bag and selling gear at every store counter. |
| `sidejob.test.js` | headless | 18 | Juno's side jobs in the campaign (modes/jobs.js). |
| `skills-gear.test.js` | headless | 35 | Skill trees, new weapons and armor, affixes, and save migration. |
| `specials.test.js` | headless |  | Archetype specials, vending machines, data nodes, Glitch splitting, Black ICE beams. |
| `sprawl-coop.test.js` | headless | 5 | Two runners clear a Sprawl building together (bot; can occasionally lose a fight). |
| `sprawl.test.js` | headless | 28 | The Sprawl. |
| `stealth.test.js` | headless | 65 | Drone stealth jobs (modes/stealth.js). |
| `story.test.js` | headless | 42 | Story scenes (open, boss, skip, once per run), music moods, motion, contrast and colour-blind settings, key remapping and the double-tap heavy blow. |
| `streetfights.test.js` | headless | 33 | Street weapons, foes who carry and fetch them, wall bounces and juggles, mercy, runners and boss taunts. |
| `streetfoes.test.js` | headless | 17 | Foes who fight like the runners. |
| `timing.test.js` | headless | 27 | The frame loop. |
| `coach.test.js` | headless | 24 | The title (one Play, every mode a step away, its demo fight saves and counts nothing) and the first run: straight to the street, each prompt at the right moment and once only, never for someone who has played. |
| `bossrush.test.js` | headless | 56 | Boss rush and Night Shift: unlocking, the clock and splits, records per difficulty, damaged records, the hours, the 3 AM searchlight, dawn, falling, and the Arena left as it was. |
| `ghost.test.js` | headless | 46 | Ghost races and photo mode: the path through a code and back, nine kinds of bad code turned away, racing your best and a friend's link; a photo's camera limits and looks, and a fight that hasn't moved. |
| `docks.test.js` | headless | 40 | The Kagemori Docks: crane loads that crush both sides, forklifts and their drivers, Rook from hook to wreck to brawler, the ending, and the first six districts left where old saves expect them. |
| `shots.test.js` | headless | 34 | Boss entrances (every frame of all seven, the freeze, skipping, who doesn't get one) and the four endings (cast, lines, skipping, New Game+). |
| `heist.test.js` | headless | 65 | The Kagemori heist: the three ways in and what each changes, loading, the alarm and the lockdown, the lift, the drive home and its pay, going wrong at every stage, co-op, records and feats, and the ordinary jobs left alone. |
| `sound.test.js` | headless | 36 | The sound of the place: every effect and where it comes from, echoes, footsteps by surface, engines, warnings and captions, the volume settings, and positions sent to a friend online. |
| `parkour.test.js` | headless | 54 | The rooftop chase: 300 courses checked and 12 run end to end, every move, falls and ledges and wires, flow, the courier and the three tackles, drones, co-op, records, and flat streets left flat. |
| `recorded.test.js` | headless | 25 | The recorded sound: the pack is whole, every effect, song and boss has its recording, which track plays when, and the synthesizer without them. |
| `models.test.js` | headless | 16 | The painted fighters: everyone in the game has one, every file is whole and small, and arms and legs keep their length. |
| `training.test.js` | headless |  | Bot completes all fourteen training drills; boss rematches spawn. |
| `weekly.test.js` | headless |  | Weekly challenge seeding, modifiers and the share line. |

## CI and deploys

```mermaid
flowchart LR
  PR[Pull request] --> CI["GitHub Actions: build is up to date →<br/>Prettier → npm test → Chromium → browser tests"]
  CI --> SHOTS["shots-3d: a picture of every<br/>district and place, kept 14 days"]
  PR --> CF["Cloudflare Workers Builds:<br/>the lobby (server/)"]
  CI -->|green| MERGE[merge to main]
  MERGE --> PAGES[GitHub Pages serves the repo root]
  MERGE --> CFD[Cloudflare deploys the lobby]
  PAGES --> SW["players' service worker notices the new version<br/>and offers Update now"]
```

`main` is protected: changes go through a pull request. Open a run's summary page and download **shots-3d** to look over the 3D view without running the game. The harness exposes any game global as `__api.name`, and `__G`, `__PL()` and `__PARTY` for state. `step(n)`, `key(code, down)`, `tap(code)` and `click(action)` drive it.

Tips for writing tests:
- Hold a key for a few steps rather than `tap()` when a press must not fall between two logic steps.
- Release keys a previous section left held.
- Clear foes and release grabs between sections.
- Set `prefs.tips = false` and `prefs.seen.trainoffer = true` so tips and the training offer don't get in the way.
