# Sound and music

The soundtrack and most effects are recordings made on a PC with ComfyUI. The game's own synthesizer is still there underneath: it plays until a recording has arrived, whenever one can't be had, and for good if **Settings › Soundtrack** is on **Chiptune**.

| What | Where | When it is downloaded |
|---|---|---|
| Effects, footsteps, warnings, boss roars, weather and engines | `audio/sounds.ccs` (one file) | with the game; there offline |
| The soundtrack, one MP3 a track | `audio/music/` | the first time each is played, then kept |
| The list of tracks | `src/js/data/tracks.js` (written by the script below) | with the game |
| The player | `src/js/core/recorded.js` | |

Menu blips, coins, level-ups and combo stings stay synthesized: they are the game's arcade voice.

## How it plays

- **An effect.** `sfx.hit()` asks `A.play('hit')` first. If that returns false, the synthesized version below it plays. A blow keeps the synthesizer's low thump under the recording, so it has weight on small speakers.
- **Takes.** An effect heard often has two to four. The same one never plays twice running, and each is a few percent faster or slower.
- **A song.** The game still asks for `d0` or `boss` with `musicPlay()`. `trackFor()` turns that into a recording: a boss's own theme, the chase music on a bike, a rooftop or a VTOL, the heist music in the tower. Songs cross-fade.
- **Calm.** Between waves and under a scene the track moves "next door" (a low-pass and a little quieter) instead of stopping.
- **Memory.** A decoded track is about 30 MB, so only the last three are kept, or one on a device that is already dropping detail. A boss's theme is fetched while you fight towards them.
- **Someone saving data** (the browser says so) gets the chiptunes.

## Making more

You need ComfyUI with ACE-Step 1.5 (music) and Stable Audio 3 Small SFX (effects), and the `audio.py` script from the sprite tools.

1. Describe the sound in `sprite-tools/audio/cybercity/audio.yaml` and run it. Each sound gets several takes; `listen.html` plays them all.
2. Add its id to `tools/audio/sounds.json`: how long it may be (`most`, seconds), how many takes to keep (`keep`), and `single: false` if it isn't one clean blow.
3. `python tools/audio/bake.py <the cybercity folder>`. It ranks the takes by measurement, trims, levels and packs them. To choose by ear, add `"pick": [2, 4]` (or `"pick": 2` for music) and run it again.
4. `npm run build` and `npm test`.

For music the script finds two beats a whole number of phrases apart that sound alike, and loops between them, so a track repeats in time. If it says `no loop found`, make another take.
