/* Cyber City Tactics · src/js/data/tracks.js
 * The recorded soundtrack in audio/music/: [version, length of the loop in seconds, 1 if it plays once].
 * Written by tools/audio/bake.py; core/recorded.js plays them.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const TRACKS = {
  title: ['d1cecade', 60.6317],
  den: ['2810e87f', 68.5871],
  d0: ['8cd2befe', 71.6726],
  d1: ['5b29dd05', 56.4698],
  d2: ['2286d5e1', 50.0871],
  d3: ['bb2b8b76', 51.036],
  d4: ['aa59ae01', 54.8572],
  d5: ['c942aeae', 89.6001],
  d6: ['346e0a46', 61.44],
  boss: ['38549465', 51.2],
  boss_troll: ['432cd808', 54.8571],
  boss_blade: ['b53474b9', 57.9984],
  boss_saint: ['e42816de', 64.0001],
  boss_vesper: ['6c30965d', 57.7347],
  boss_archmage: ['73b405e1', 63.9999],
  boss_blackice: ['782f5f42', 59.9999],
  boss_rook: ['71f5e4a6', 59.9988],
  boss_dragon: ['b31b4ab6', 75.7649],
  chase: ['f5c3fdb1', 70.2438],
  heist: ['6caf0a6b', 68.5461],
  ending: ['868f6741', 64.7727],
  win: ['199dd32c', 7.28, 1],
  lose: ['6bd9a5af', 7.8091, 1]
};
