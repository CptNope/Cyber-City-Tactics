# Store kit

**On YouTube:** [the trailer](https://youtu.be/vNOPQPze3B8) and [the Short](https://youtube.com/shorts/3gRvIEijyrs). They're built by `node tools/capture.mjs --only=youtube` (see [`youtube/DESCRIPTIONS.md`](youtube/DESCRIPTIONS.md) for the copy).

Everything needed for an itch.io page (or any store listing), captured from the game itself by `tools/capture.mjs`, so it always matches what players see.

## Files

| File | Size | Use |
| --- | --- | --- |
| `trailer.mp4` | 1280×720, about 22 s, H.264 | Trailer: upload to YouTube or itch's video slot |
| `cover-630x500.png` | 630×500 | itch.io cover image |
| `social-1200x630.png` | 1200×630 | Link previews (set as `og:image` in `index.html`) |
| `wide-cover-1260x540.png` | 1260×540 (21:9) | itch.io wide cover (Metadata › Promo images) |
| `logo.png` | 1039×147, transparent | itch.io logo (Metadata › Promo images) |
| `shot-street-storm.png` | 1920×1080 | Two runners in a storm on Rustline |
| `shot-undercity-market.png` | 1920×1080 | Mother Vesper's night market |
| `shot-neon-market-boss.png` | 1920×1080 | Razor Mei's entrance |
| `shot-arcology-elites.png` | 1920×1080 | Elites and a mech walker in the Arcology |
| `shot-sprawl-black-market.png` | 1920×1080 | Sable's cart on a Sprawl block |
| `shot-title.png` | 1920×1080 | Title screen |

The install-dialog screenshots listed in `manifest.webmanifest` live in `/screenshots`, and the README's pictures and trailer preview GIF live in `/docs/media`. All of them come from the same script.

## Regenerate

```
NODE_PATH=<a folder with playwright installed> node tools/capture.mjs
```

Everything is captured in the 3D view (forced on even where Chromium only has software WebGL, so a run takes a while: a 1080p page screenshot of a 3D scene is slow there, and the trailer reads its frames straight from the game's canvases instead). `--2d` captures the classic flat view. `--no-video` skips the trailer; `--video-only` makes just the trailer; `--only=stills,cards,readme,video` picks any mix (`readme` cuts the preview GIF from the existing trailer). The trailer needs `ffmpeg` on your PATH. The game runs frame by frame under the script, with a small autopilot driving both runners, so each run comes out nearly the same.

## itch.io page copy

**Title:** Cyber City Tactics

**Short description:** A neon brawler RPG in 3D for one to four players, couch or online. Free in your browser.

**Genre:** Action · **Tags:** beat-em-up, cyberpunk, local-co-op, online-co-op, rpg, open-world, driving, stealth, offline

**Description:**

> Seattle, 2079. Magic came back, dragons came with it, and the corps bought the sky.
>
> You and up to three friends are shadowrunners with a fixer called Juno and seven districts to fight through. Punch, kick, shoot, cast, grab, throw and pile drive your way from the gang turf under the dead monorail to the Kagemori host itself, and out to their last ship.
>
> - **Seven districts, seven bosses**, from the Gutter King to Mother Vesper's ghoul night market, the Black ICE inside the corp's network, and a harbormaster who fights from the cab of his crane.
> - **Two choices that change the ending.** Sell the books or leak them. Wipe the core or keep the key.
> - **The Sprawl:** an open-world street of doors to crack. Corps and gangs are fair game; families and corner shops aren't, and the city remembers. Cops, heat, street cred, a black-market trader and a 60-slot stash.
> - **Fists from River City Ransom and Double Dragon:** daze a foe, grab it, then punch, knee, throw it any direction or leap and pile drive it. Buy chrome that teaches new moves: Mach fists, Dragon feet, Grand slam, a sprint. Foes grab back, unload flurries and throw the furniture.
> - **Jobs between the brawls:** Road Rash–style bike chases, drone stealth through corp floors (one flies, one runs overwatch), and VTOL runs over the skyline that land in a rooftop brawl.
> - **A real RPG under it:** karma levels, five skill trees, cyberware, spells, 70+ feats, legendaries and a Codex of lore to piece together.
> - **Up to four players, couch or online:** a full crew on one screen with controllers, or four browsers anywhere on one five-letter room code, in every mode. Team up on one foe for a TEAM UP, CREW UP or FULL CREW finisher. Training with Juno for anyone new.
> - **Neon in 3D:** a tilted three-quarter camera over wet, rain-lit streets, low-poly fighters with coat tails and rim light, and 3D mechs, hounds, a dragon and a VTOL. Switch to the original flat art any time.
> - **Plays anywhere:** phones, tablets, laptops and TVs. Install it and it plays offline.
>
> No account, no ads, no tracking. Just the game.

**Controls:** Keyboard (WASD + J/K/Space), any standard controller, or touch. The full list is on the title screen.
