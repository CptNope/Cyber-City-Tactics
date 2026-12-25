# Game modes

Everything starts at the title screen (or the online hub, `nethub`, when you're hosting). Each mode sets its own flags on `G` and clears the others through `resetWorld()`, so a mode never inherits another's state.

The title has one big button: **Continue** with a save, **Play** without. For someone who has never played (`newHere()`), Play skips the setup, briefing and opening scene and starts district 1 with the coach (`modes/coach.js`): keycap prompts over the runner at the moment each control is useful, ticked off once done and never shown again. **Game modes** lists the rest.

```mermaid
stateDiagram-v2
  [*] --> title
  title --> play: Play (a new player, with the coach)
  title --> pick: New run
  title --> modes: Game modes
  pick --> brief: new campaign
  title --> brief: Continue
  brief --> play: Go
  play --> den: district cleared
  den --> brief: Take the next job
  den --> job: Juno's side job (cjob)
  job --> den: Back to the Den
  play --> over: everyone out
  over --> brief: retry
  play --> win: final boss down
  win --> title: New Game+ or title
  title --> worldpick: The Sprawl
  worldpick --> street
  street --> building: enter a door
  building --> street: cleared or fled
  street --> wiped: everyone down
  title --> arenapick: Arena
  arenapick --> arena
  arena --> arenaover
  title --> jobs: Jobs board
  jobs --> job
  job --> results: driveover / stealthover / flightover / parkover
  results --> jobs: again, bank, or the board
  jobs --> heistplan: the Kagemori heist
  heistplan --> job: heistStart()
  job --> heistnext: a stage done
  heistnext --> job: heistGo()
  job --> heistover: home, or busted
  title --> gauntpick: Gauntlet
  gauntpick --> brief: gauntStart()
  play --> perk: district cleared (Gauntlet)
  perk --> brief: next district
  play --> gauntover: everyone out, or the last district cleared
  title --> rushpick: Boss rush
  rushpick --> arena: rushStart()
  arena --> rushover
  title --> nightpick: Night Shift
  nightpick --> arena: nightStart()
  arena --> nightover
  pause --> photo: Photo mode
  photo --> pause
  title --> trainpick: Training
  trainpick --> training
  training --> trained: fourteen drills done
  trained --> title
```

| Mode | Flag on `G` | Entry | Step | Ends |
|---|---|---|---|---|
| Campaign district | (none) and `G.stage` | `startStage(i)` | `waves()` | `stageClear()` → the Den, or `over` |
| The Den | `G.den` | `enterDen()` | `denTick()` | walk off the right, or Juno's next-job button |
| The Sprawl street | `G.world` | `enterStreet()` | `worldTick()` | a door, or a wipe |
| Sprawl building | `G.world` and `G.dun` | `openDoor()` → `enterBuilding()` | `dunTick()`, room by room (`enterRoom()`) | `exitBuilding()`, or a wipe (`worldWipe()`) |
| Arena | `G.arena` | `startArena()` | `arenaTick()` | `arenaOver()` |
| The Gauntlet | `G.gaunt` (on campaign districts) | `gauntStart()` | `waves()`, as the campaign | `gauntCleared()` → a perk, then `gauntBrief()`; `gauntEnd()` → `gauntover` |
| Boss rush | `G.arena` and `G.rush` | `rushStart()` | `arenaTick()` → `rushTick()` | `arenaOver()` → `rushEnd()` → `rushover` |
| Night Shift | `G.arena` and `G.night` | `nightStart()` | `arenaTick()` → `nightTick()` | `arenaOver()` → `nightEnd()` → `nightover` |
| Training | `G.training` | `startTraining()` | `trainTick()` | fourteen drills, or skip |
| Driving job | `G.drive` | `startDrive()` | `driveUpdate()` | `driveFinish()` → `driveover` |
| Drone job | `G.stealth` | `startStealth()` | `stealthUpdate()` | `stealthFinish()` → `stealthover` |
| Flight job | `G.flight` | `startFlight()` | `flightUpdate()`, then `roofTick()` on a roof | `flightFinish()` → `flightover` |
| Rooftop chase | `G.park` | `startPark()` | `parkUpdate()` | `parkFinish()` → `parkover` |
| Heist rooms | `G.heist` and `G.dun.heist` | `heistStart()`, `heistEnter()` | `heistTick()` | `heistStage()` → `heistnext`, `heistEnd()` → `heistover` |
| Juno's side job | `G.cjob` alongside the job's flag | `cjobStart()` | the job's own step | `cjobBack()` → the Den |
| Online | `NET` | host or join | snapshots | `netLost()` → rejoin |

## The Gauntlet

A roguelite run on the campaign's own districts (modes/gauntlet.js). `gauntPlan(seed)` shuffles every district and draws a mutator for each from `GAUNT_MUTS` (One Life is the rule, and Pacifist only pays in contracts, so neither is drawn); perk offers come from `G.rngP`, seeded from the run's code, so a G-XXXX code replays the same run.

- `G.gaunt = { seed, code, order, muts, i, perks, daily }`; `gauntOn()` is true while it's set and no other mode is.
- `G.muts` is set to the one mutator for each district, so `modOn()` and `mutN()` work as in the campaign; `maxLives()` is 1.
- `depth()` (flow.js) is `G.gaunt.i` instead of `G.stage` for enemy health, damage and elite odds.
- `saveGame()` returns early, `newRun(coop, true)` skips the briefing that would save, and `stageClear()` hands off to `gauntCleared()` before the final-district branch that would delete the campaign save.
- `cutOK()` is false (the order would tell the story out of order); the end screen keeps `cs_gaunt` (best run, today's best, runs).

## Boss rush

The campaign's seven bosses back to back, each on their own street, against a clock (modes/bossrush.js). Finishing the campaign unlocks it. It borrows the Arena's rules, so `G.arena` is set; `arenaCrew()` builds the party for all three, and `arenaLines()` is what each calls itself in the HUD, the banner and the pause menu.

- `G.rush = { i, t, splits, ref }`. `t` counts game steps while a boss is up, so menus, perk picks and slow frames never cost time.
- `ref` holds the splits of the best run on this difficulty (solo and co-op apart), so every kill shows the gap.
- `depth()` is `G.stage * 0.6`: the party starts at level 6 and levels less than in a campaign.
- Records are in `cs_rush`, read through `rushBests()`, which ignores anything damaged.

## Night Shift

Hold one Sprawl block from 10 PM to 6 AM (modes/nightshift.js). An hour is `HOUR` steps (45 seconds). `NIGHT` lists each hour's crowd, how many at once, and any boss; the street is three screens long and scrolls both ways.

- `G.night = { t, h, S, light, spawnT, perk, dawn }`; `S` is the street, which `curS()` returns.
- At 3 AM `light` is the helicopter's searchlight. It hunts the nearest runner more slowly than they run; standing in it keeps two more police on the street.
- A perk comes at midnight, two and four. Dawn pays 3,000 and 500 a life left. Records are in `cs_night`.

## Ghost races

On the driving jobs (modes/ghost.js). Runner 1's place on the road is sampled every 15 steps, two characters a sample, so nothing depends on a run replaying the same. The best run of each job is kept in `cs_ghosts` and rides beside you the next time; a finished run can be sent as a `?ghost=CCR1…` link.

- Codes come from other people: `ghostParse()` checks the job, runner, time, length and finish, and returns null for anything a real run couldn't have written.
- The ghost (`GHOST.e`) is never in `G.ents`, so nothing can hit it, and `GHOST` isn't in `G`, so it isn't sent online.

## Photo mode

From the pause menu (ui/photo.js). The fight stays frozen while `photoCam()` replaces the fight camera. `photoDevelop()` runs at the end of `render()` and paints the finished picture onto the game canvas, so the preview is the photo. The looks use only canvas blend modes, which every browser has. A frame is drawn again only while `PHOTO.dirty` is above zero. Not offered online, where pausing holds up a friend.

## Difficulty, New Game+ and mutators

Difficulty (Street, Runner or Prime) is chosen with the archetype. New Game+ repeats the campaign with your runners and raises foes further. Mutators are optional rules for a run, each worth 20% more karma. The numbers are on [[Enemies]] and [[Balancing]].

| Difficulty | Foe HP × | Foe dmg × | Cooldown × | Elite chance | Karma × | Description |
|---|---|---|---|---|---|---|
| Street | 0.75 | 0.7 | 1.25 | 0.03 | 0.9 | Softer hits, fewer elites. For learning the streets. |
| Runner | 1 | 1 | 1 | 0.08 | 1 | The intended run. Elites show up from the start. |
| Prime | 1.35 | 1.35 | 0.8 | 0.16 | 1.3 | Faster, tougher, meaner. Elites everywhere, and they hit hard. |

| Mutator | Rule |
|---|---|
| Glass Cannon | Everyone hits 60% harder, you included. |
| Elite Streets | Every regular enemy is an elite. |
| Bare Knuckles | Guns are locked; punches and kicks hit 40% harder. |
| One Life | Each runner gets one life per district. |
| Turbo | Everything runs 25% faster, you included. |
| Fog | Enemies stay hidden until they are close. |
| Split | Regular enemies split in two when they go down. |
| Pacifist | Clear a district without firing a gun for double contract karma. |
