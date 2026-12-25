# Jobs

Jobs are standalone runs that aren't a brawl, played from the **Jobs** board on the title or the online hub, or as Juno's side job in the campaign. While a job runs, `update()` hands each step to the job's own function, and `curS()` returns the job's stage. `resetWorld()` clears every job flag, so other modes start clean.

```mermaid
flowchart LR
  BOARD[Jobs board] --> CREW["jobCrew(): fresh level-4 runners<br/>(or the campaign's, for a side job)"]
  CREW --> RUN{job}
  RUN --> DR["driveUpdate()<br/>bikes in the street's lanes"]
  RUN --> SL["stealthUpdate()<br/>drones on a corp floor"]
  RUN --> FL["flightUpdate()<br/>a VTOL over the skyline"]
  RUN --> PK["parkUpdate()<br/>a chase over the rooftops"]
  PK --> RES
  FL -->|"Over the Skyline, won"| ROOF["roofStart(): on foot,<br/>roofTick() runs 3 waves"]
  DR --> RES[results card]
  SL --> RES
  FL --> RES
  BOARD --> HE["the Kagemori heist<br/>way in, vault, getaway"]
  HE --> RES
  ROOF --> RES
  RES -->|board| BANK["jobBank(): creds and gear<br/>to the Sprawl stash or the Den locker"]
  RES -->|side job| BACK["cjobBack(): into the campaign"]
```

## Driving

Each runner rides a bike in the street's lanes. Hold right to throttle, left to brake, up and down to change lanes, dodge for nitro, jump over oil. Punch and kick riders on either side, shoot and cast either way, and grab loot off the road. The Kagemori Interceptor rams on the last stretch.

| Driving job | District look | Time limit | Pay | Karma | Brief |
|---|---|---|---|---|---|
| The Causeway Run | Rustline Barrens | 110 s | ¥260 | 120 | Get Juno's package across the bridge before Kagemori shuts it |
| Neon Market Getaway | Neon Market | 95 s | ¥340 | 160 | Out through the market with half the Rustline crews behind you |
| Fragile Cargo | Neon Market | 105 s | ¥420 × cargo | 170 | Cryo-cases for Doc's clinic through the Neon Market. Speed pays; every bump costs |
| Kagemori Pursuit | Kagemori Arcology | 100 s | ¥380 | 180 | Pixel's stolen Kagemori car, out of the Arcology garage with the corp's pursuit cars on the bumper |

**The delivery run** (`J.cargo`): `G.drive.cargo` starts at 100. `cargoHit()` takes 12 for a crash, 25 for a wreck and 0.6 × damage for a hit (`CARGO`); at 0 it sets `cargoLost` and ends the job. `driveFinish()` pays `J.pay × cargo / 100` plus the usual bonuses, and ¥120 more at 90 or better (`mint`). Running out of time still says *Too late*.

**The car chase** (`J.car`): `carSeat()` marks runner 1 as the driver (`bk.car`, 140 HP) and anyone else as a passenger (`bk.pass`). `carPassenger()` keeps the passenger in the back seat, fires their gun for free (`driveAim()`, so holding left fires behind) and casts; `driveHurt()` and `driveCrash()` pass anything that lands on a passenger to the car, and `driveTarget()` skips passengers. Solo, `carAutogun()` fires every 38 steps. The car's collision box with traffic is 1.4 times a bike's. `J.pursuit` spawns pursuit cars (`pcar`: an Interceptor body at 30% health and 60% damage that rams like the van) from behind, up to one (two in co-op), plus one past 40% of the run.

## Drone stealth

Fly a drone through a corp floor seen in cross-section. Cameras sweep, guards see ahead of them, walls only open at their vents, and lasers blink on and off. Being seen fills a meter; a full meter raises the alarm, and three alarms lock the floor down. Fly to the terminal (an arrow and the distance point the way), drop low and punch to hack it, then fly out through the exit vent, which unlocks once you have the files. Kick fires a shock dart at the nearest guard in reach: from behind it drops them, and from the front it just gives you away. Darting the target pays a bonus. Getting out with no alarms ghosts the job.

**Security doors and the wall safe:** `stealthLayout()` turns the first `J.doors` walls into doors (`w.door`, with a keypad entry in `S.doors` that points back at its wall by index, since the layout goes into online snapshots and can't hold a cycle) and places `S.safe`. Each lock carries its own `hackKind` (`seq` for keypads, `trace` for the safe) and `lockTier`, which `hackKindFor()` and `startHack()` read. `stealthLockAt(p, S)` finds what a low drone can plug into; `stealthLockDone()` opens the door (its `gap` becomes floor to ceiling, so sight lines pass too) or pays out the safe, and a failed hack sets `lockT` and adds 55 to the drone's detection meter.

**Overwatch co-op:** runner 2 stays off the floor with a reticle. Punch loops the camera or laser under it for seven seconds, and kick pings a noise that pulls nearby guards over. Overwatch starts with three loops and three pings, and gets a loop back (up to five) for every guard the drone drops.

| Drone job | District | Cameras | Guards | Lasers | Walls | Doors | Safe | Target | Pay | Karma |
|---|---|---|---|---|---|---|---|---|---|---|
| Ghost in the Arcology | Kagemori Arcology | 6 | 4 | 3 | 4 | 2 | ¥260 | Aide Morrow | ¥320 | 150 |
| The Night Clinic | Neon Market | 4 | 3 | 2 | 3 | 1 | ¥180 | Doc Varga | ¥240 | 110 |

## Flight

A VTOL run over a city that scrolls by itself. Runner 1 flies: punch for the cannon, spell for a rocket, dodge for a flare (three a flight; it clears incoming missiles). Runner 2 swings and fires the door gun, which fires on its own in solo. In a crew of three or four, runners 3 and 4 work their own door guns, each with its own aim. Searchlights on the towers lock on and call in flak. The Raijin gunship guards the drop zone. On Over the Skyline the team then drops onto the Arcology roof and fights three waves on foot. Clearing the roof pays a bonus; getting overrun blows the job.

| Flight job | District | Pay | Karma | Rooftop brawl | Brief |
|---|---|---|---|---|---|
| Over the Skyline | Kagemori Arcology | ¥300 | 140 | 3 waves | Fly the team across Kagemori airspace and drop them on the Arcology roof |
| Into the Storm | Rustline Barrens | ¥360 | 170 | — | A night run out of the Barrens through a lightning storm, gunships on your tail |

## The rooftop chase

modes/parkour.js, render/r3park.js. `G.park` holds the course (`roofs`, `things`, `zips`, `goal`), the drone's mark (`zap`) and the tallies; each runner's legs are in `p.pk`, and the courier is an ordinary foe with `courierRun` and the same `pk`.

- **Raised ground.** A runner's `z` is height over the city. `parkRoof(x)` is the roof under a spot (null over a gap) and `parkFloor(x)` its height; `airOf(e)` is how far something is off whatever it's over, which the figures and shadows use.
- **`parkCourse(J, seed)`** lays roofs, gaps inside a slow jump, wires on the bigger drops, and obstacles further apart than a flat-out jump, so clearing one never ruins the next. The tests check 300 of them and run twelve.
- **`parkMove(e, want)`** is everyone's legs: gravity, a few steps of grace after an edge (`coy`), ledges within `PK.climb`, falls, wires, and what's in the way. `parkRunner()` turns buttons into jumps (buffered for eight steps), slides, tackles, shots and bursts.
- **Flow** (`pk.flow`, 0 to 5) sets top speed through `parkTop()`. The courier runs at `J.pace`, between a runner with none and a runner with all of it, eases off by `J.ease` when they're far ahead, and bolts for `pk.burst` steps after each tackle. A trip leaves you `J.keep` of your flow. `parkBrain()` decides their moves, except that they get `J.slips` of their obstacles wrong and stumble; you pull level with a slower courier rather than running past. The tests use the same brain as a perfect player.
- **Tuning.** Played by bots that aim for the middle of each window with human-sized error (40 runs a skill or more), an average player should catch Rooftop Run about two times in three and Terminal Velocity about one in four; a sharp one nearly always.

| Chase | District | Pace | Gaps | Drones | Pay | Karma |
|---|---|---|---|---|---|---|
| Rooftop Run | Neon Market | 3.75 | 58–96 | no | ¥260 | 120 |
| Terminal Velocity | Kagemori Arcology | 4.1 | 68–110 | yes | ¥380 | 180 |

Up to ¥220 more for catching them early and ¥150 for a clean run. `cs_park` keeps the best time and whether you've run it clean. Feats: Right of Way, Never Touched Down.

## The Kagemori heist

One job in three stages (modes/heist.js, render/r3heist.js), built from the jobs above. `G.heist` is the whole job: `step` (`way`, `vault`, `drive`), `way`, `alarm` (0 to 5), `bags`, `val`, and what the way in earned (`code`, `key`, `near`). `makeCrew()`, `loadGame()`, `attract()` and `cjobClear()` clear it, so nothing else ever starts with one.

```mermaid
flowchart LR
  PLAN[heistplan] -->|vents| V["startStealth('tower')"]
  PLAN -->|roof| R["startFlight('tower')<br/>then roofStart()"]
  PLAN -->|front door| L["heistEnter('lobby')"]
  V --> S1["heistStage()<br/>heistnext card"]
  R --> S1
  L --> S1
  S1 --> VA["heistEnter('vault')<br/>vaultTick()"]
  VA -->|the lift| S2["heistStage()<br/>heistnext card"]
  S2 --> G["startDrive('getaway')"]
  G --> E["heistDriven() → heistEnd()<br/>heistover"]
  VA -->|everyone down| E
```

- **Stages are ordinary jobs.** `STEALTH_JOBS.tower`, `FLIGHT_JOBS.tower` and `DRIVE_JOBS.getaway` are marked `hidden`, so the board doesn't list them. While `G.heist` is set, `stealthFinish()`, `flightFinish()` and `driveFinish()` hand their result to the heist instead of paying, and `jobCrew()` keeps the crew, wallet and bag, calling `heistPatch()` to put everyone back on their feet.
- **The lobby and the vault are rooms.** `G.dun` is set with `heist: true` and a building type of its own (`klobby`, `kvault` in `INT`), so everything that handles a Sprawl room handles them. `heistRoom()` says which one you're in.
- **The alarm.** `heistAlarm(n)` raises it and announces each notch. In the vault it climbs one notch every `HEIST.loud` steps once it reaches 1, plus `HEIST.perBag` a bag (0.5 while it's still quiet). `VAULT_FOES` is who comes at each notch. At 5, `lockdown` counts `HEIST.shutter` steps to the shutters.
- **The lock** is the heist object itself passed to `startHack()` as the vault: `lockTier` 2 and a network trace with the plans, 3 and a firewall without. `heistHackDone()` opens it, or locks it for four seconds and adds 0.8 to the alarm.
- **The drive** takes its length from `heistLen()` (68% if the car was waiting), its pursuit cars from `heistPursuit()` and its cargo damage from `heistWeight()`. Pay is `val × cargo / 100`, ¥8 a takedown, and ¥120 if the alarm never passed 2.

`cs_heist` keeps the best haul and the best by each way in. Feats: Inside Job, Every Door (all three ways) and Nothing Left (all eight bags, nine tenths of it home).
