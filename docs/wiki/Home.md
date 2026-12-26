# Cyber City Tactics wiki

A neon brawler RPG for one to four players, couch or online, that runs in any browser and installs as an offline app. This wiki explains how the game plays, how the code is put together, and how to change it safely. Every data table here is generated from the game's own code, so it matches the build it was made from.

**Play:** https://cptnope.github.io/Cyber-City-Tactics/ · **Code:** https://github.com/CptNope/Cyber-City-Tactics

```mermaid
mindmap
  root((Cyber City Tactics))
    Modes
      Campaign: seven districts
      The Sprawl: open world
      Arena: endless waves
      Jobs: drive, drone, flight
      Training: fourteen drills
    Fighting
      Combos and heavy blows
      Daze, grab, throw, pile drive
      Guns and spells
      Chrome moves
    RPG
      Karma levels and attributes
      Five skill trees
      Makers, parts and rarities
      Cyberware and chrome
    Together
      Couch co-op: up to four
      Online co-op: room codes, up to four
    Platform
      Canvas, plain JavaScript
      PWA: offline and updates
      Cloudflare lobby
```

## Pages

| Page | What's in it |
|---|---|
| [[Sound and Music]] | The recorded soundtrack and effects: how they play, and how to make more |
| [[3D Fighters]] | The painted models: how they move, and how to make a new one |
| [[Architecture]] | Folder layout, load order, the frame loop, where state lives |
| [[Game Modes]] | How the title, campaign, Sprawl, Arena, jobs and training connect |
| [[Combat]] | Runner states, the hit pipeline, dazes and the grab menu, chrome moves |
| [[Enemies]] | Every foe with its numbers and behaviours, elites, difficulty and scaling |
| [[Gear and Loot]] | Makers, parts, rarities, weapons, guns, armor, legendaries, crafting |
| [[Runners and Progression]] | Archetypes, attributes, karma, skill trees, cyberware, chrome, spells |
| [[Campaign]] | Districts, bosses, contracts, the Den, side jobs, choices |
| [[The Sprawl]] | Buildings, heat and cred, block events |
| [[Jobs]] | Driving, drone stealth (and overwatch), flight and the rooftop brawl |
| [[Online Co-op]] | The lobby, WebRTC, snapshots and the message protocol |
| [[Saves and Data]] | Every storage key, save shapes and migrations |
| [[Balancing]] | The formulas: enemy scaling, armor, crits, rarity |
| [[Presentation and Accessibility]] | Story scenes, music moods, and the accessibility settings |
| [[Testing and CI]] | Every test file, the bots, CI and deploys |
| [[Robustness Audit]] | The November 2026 audit: findings and fixes |
| [[Contributing]] | Recipes for adding foes, gear, moves, drills and modes |
