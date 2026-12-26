# Presentation and accessibility

## Story scenes

`systems/story.js`. A scene is a short list of lines in `G.cut`; while it's up, `update()` runs `cutTick()` instead of the game, so the street holds still.

```mermaid
sequenceDiagram
  participant F as startStage / wave spawn
  participant S as story.js
  participant U as update()
  participant R as render()
  F->>S: cutOpen(si) or cutBoss(e)
  S->>S: cutOK()? once per run (G.run.cuts)
  S-->>U: G.cut = {lines, i, t, wait}
  loop each step
    U->>S: cutTick(): wait for the name card, then PUNCH/KICK/JUMP next, DODGE skip, 4 s auto
    R->>S: cutPush() leans the camera, drawCut() draws bars and the bubble
  end
  S-->>U: G.cut = null, the fight goes on
```

| Scene | When | Lines |
|---|---|---|
| District opening | `startStage(si)`, campaign only | Juno over comms, then the runner (`CUTS.open[si]`) |
| Boss arrival | the boss wave spawns | after the `INTRO_LEN` name card: the boss, then the runner (`CUTS.boss[kind]`); rematches skip it |

Rules:
- Scenes play once per run (`G.run.cuts`).
- They don't play in the Arena, the Sprawl, Training, jobs, Juno's side jobs, or on an online friend's screen.
- `resetWorld()` clears a scene, so one never freezes the next scene's street.
- Settings → Story scenes (`prefs.story`) turns them off; the test harness turns them off for every suite except `story.test.js`.

## Sound

Recordings where there are any ([Sound and music](Sound-and-Music)), and the synthesizer everywhere else (core/audio.js, systems/soundscape.js). Both go through the same graph:

```mermaid
flowchart LR
  FX["sfx.*, cuePlay()"] --> PAN["A.side(): one of nine panners"] --> MASTER[effects volume]
  MASTER --> LIM[limiter]
  MASTER --> VERB["A.echo(): the place's echo"] --> LIM
  CITY["cityTick(): rain, wind, crowd, sea, engine"] --> AMB[city volume] --> LIM
  SONG["songStep()"] --> LP[low-health muffle] --> LIM
  LIM --> OUT[speakers]
```

- **Where a sound is.** `from(e)` sets `A.at` to whatever is being stepped (a runner, a foe, a shot, a car), and everything it plays is panned there and fades past the edge of the screen. `update()` and the job modes call it as they loop; `hurt()` moves it to whoever is hit. `from(null)` is the middle. New effects need nothing more than an entry in `sfx`.
- **Places.** `soundPlace()` picks one of `PLACES`; `A.echo()` builds its impulse from noise and a few early slaps. Devices already dropping detail (`lowFx()`) skip the echo.
- **The city.** `soundFrame()` runs once a drawn frame on every player's own device and only reads the game. `cityLevels()` says how loud each looping layer should be; `FAR` holds the things that happen a long way off; `footsteps()` listens for each swing of a leg and asks `footing(x)` what's underfoot.
- **Warnings.** `sfx.cue(name)` plays one of `CUES` and, with captions on, `drawCaptions()` writes it with an arrow to its side.
- **Online.** The host sends sound names as before, with `at` in between whenever the position changes, so a friend hears each one where it happened.
- **Mono sound** folds the whole mix to one channel, for one ear or one speaker.

## Music moods

`musicCalmNow()` in core/music.js. A district song (`d0`–`d5`) plays calm (bass, a softer arpeggio, every fourth hat) when no foe is up or a scene is playing, and full otherwise. `M.calm` only changes on step 0 of a bar, so the switch lands on the beat. The boss song is always full.

## Accessibility settings

| Setting | `prefs` | What changes | Where |
|---|---|---|---|
| View | `view`: `3d`, `2d` | every mode in 3D (three.js: districts, the Den, Sprawl blocks and rooms, drives, flights, the roof, the corp floor) or the classic flat view; 3D falls back to 2D without WebGL 2, on software-only graphics, or in the lightest graphics tier | render/r3d.js `r3On()` |
| Camera | `cam`: `close`, `wide` | in 3D, moves in on the runners and the foes near them and back out as the fight spreads (up to 1.5x; runners always stay in view), or always shows the full width. Reduced motion keeps it wide | render/r3street.js `r3FightWant()` |
| Motion | `motion`: `auto`, `reduced`, `full` | `RM` (no camera push, slides or menu animations); `body.rm` stops CSS animation | `applyPrefs`, game.css |
| High contrast | `contrast` | brighter `--muted` and `--line`, outlined buttons; every canvas word gets a 4.5 px outline | game.css `body.hc`, `txt()` |
| Colour-blind safe | `cb` | `goodCol()`/`badCol()` blue and orange on signs and the minimap, ✓/✕ on sign names, CSS `--ok`/`--neon`, white Leeching (`afxCol`) | render/sprawl.js, game.css `body.cb` |
| Captions | `captions` | warnings (`CUES`) written on the screen with an arrow to their side | `cuePlay`, `drawCaptions` |
| Mono sound | `mono` | the whole mix folded to one channel | `A.mix` |
| Heavy blow | `heavyTap` | two punches within 16 steps start `p.tapCharge`; the next punch releases | `upRunner` |
| Keyboard keys | `keys` | `setKey(who, action, code)` → `applyKeys()` rebuilds `KA`/`KB` from the defaults plus the changes | core/input.js |

```mermaid
flowchart LR
  B[Click a key in Settings] --> W["G.rebind = {who, action}"]
  W --> K{next keydown}
  K -- Escape --> X[cancel]
  K -- reserved: Esc P C Tab M Enter --> W
  K -- any other --> S["setKey: the code leaves its old job, for both runners"]
  S --> A["applyKeys: KA/KB = defaults + prefs.keys"]
```

The hacking minigame reads whatever key is mapped to punch or jump, so a remap carries into it. Keyboard wording follows a remap too: `ctl()` runs keyboard text through `keyFix()`, which swaps runner 1's default key names (J, K, Space, U, I, O, Q, H, F) for the keys those actions are on now. The help screen's key table goes through the same function.

On touch, a tap anywhere on the screen moves a scene on (`cutTap`), and the hint moves to the top bar, clear of the buttons. With a controller the hint says X and LB.

## Boss entrances and endings

`render/r3shots.js` owns the camera's set pieces in the 3D view; `modes/ending.js` stages the endings.

- A **shot** is a few `[start, end]` numbers: where to look, how tall the picture is, yaw, tilt. `shotNow()` returns the one that's up or null, and `r3Camera()` hands over to `shotCam()` when there is one. After a scene `shotReturn()` glides back to the fight camera.
- An **entrance** (`CINE[kind]`) is three shots over `CINE_LEN` steps; the third runs as long as the name card. It only happens where the street is already frozen: the campaign's boss scene (`G.cut.cine`), in 3D. `cineCan()` says no to the 2D view, online play and reduced motion, which keep the short push-in from `intro.js`.
- An **ending** (`ENDINGS`, keyed by the two choices) names a place, a cast and a shot per line. `endingStart()` runs after the win is logged, opens on the quay with the ship going down (`G.sink`), waits on black until the next place is built, and calls back to show the results card. The 2D view stages the same cast.
- Words sit in the deeper letterbox bar (`shotBars()`), never over the picture.
