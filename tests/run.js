#!/usr/bin/env node
/* Runs every headless test and prints a summary.
 *
 *   npm test            all tests, including the two long bot playthroughs (a few minutes)
 *   npm run test:quick  skip the bot playthroughs
 *
 * A test passes when it exits cleanly, prints no "FAIL" line, and its output matches what's expected below.
 * Bot tests play the game with a simple AI; they can lose an unlucky fight, so they get one retry.
 */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');

const quick = process.argv.includes('--quick');
const TESTS = [
  {
    file: 'mechanics',
    expect: [
      /roll: state roll hp (\d+) -> \1/,
      /riot vs kick: hp -> \d+ state hurt/,
      /spirit vs bullet: hp 40 -> 40/,
      /combo now 5/
    ]
  },
  {
    file: 'companions',
    expect: [
      /brick +vs ganger: ganger dead/,
      /drone +vs ganger: ganger dead/,
      /ember +vs ganger: ganger dead/,
      /ember carried into district 2: true/,
      /after orc hit: shield \d+ hp (\d+) -> \1/
    ]
  },
  {
    file: 'specials',
    expect: [
      /Blade Dance: .*dead/,
      /Mana Storm: orcs hp 0\/\d+/,
      /punch\+kick special fired: true/,
      /glitch split into 2 minis/,
      /beam vs rolling runner: hp (\d+) -> \1/
    ]
  },
  {
    file: 'weekly',
    expect: [
      /waves identical across runs: true \| perks identical: true/,
      /open arena runs differ: true/,
      /share: Cyber City Tactics Arena/
    ]
  },
  {
    file: 'training',
    expect: [
      /final mode: trained/,
      /district 3 rematch: Gutter King, chromed/,
      /district 4 rematch: The Hollow Saint, reborn/,
      /district 6 rematch: Voss\.exe/
    ]
  },
  { file: 'sprawl', minPass: 28 },
  { file: 'sprawl-coop', minPass: 5, retries: 2 },
  { file: 'skills-gear', minPass: 35 },
  { file: 'legend', minPass: 41 },
  { file: 'content', minPass: 37 },
  { file: 'pwa', minPass: 15 },
  { file: 'expansion', minPass: 155 },
  { file: 'timing', minPass: 27 },
  { file: 'screen', minPass: 20 },
  { file: 'graphics', minPass: 38 },
  { file: 'robust', minPass: 34 },
  { file: 'streetfights', minPass: 33 },
  { file: 'feel', minPass: 25 },
  { file: 'fourplayer', minPass: 33 },
  { file: 'sets', minPass: 29 },
  { file: 'livingsprawl', minPass: 32 },
  { file: 'story', minPass: 42 },
  { file: 'shaman', minPass: 20 },
  { file: 'mastery', minPass: 25 },
  { file: 'hackgames', minPass: 28 },
  { file: 'sync', minPass: 42 },
  { file: 'gauntlet', minPass: 38 },
  { file: 'crew', minPass: 30 },
  { file: 'safehouse', minPass: 19 },
  { file: 'fireteam', minPass: 16 },
  { file: 'chase', minPass: 14 },
  { file: 'finishers', minPass: 14 },
  { file: 'delivery', minPass: 13 },
  { file: 'turf', minPass: 17 },
  { file: 'weather', minPass: 14 },
  { file: 'tags', minPass: 15 },
  { file: 'rival', minPass: 22 },
  { file: 'security', minPass: 30 },
  { file: 'lobby', minPass: 43 },
  { file: 'drive', minPass: 36 },
  { file: 'sidejob', minPass: 18 },
  { file: 'chrome', minPass: 36 },
  { file: 'streetfoes', minPass: 17 },
  { file: 'grabs', minPass: 22 },
  { file: 'balance', minPass: 6 },
  { file: 'gear', minPass: 20 },
  { file: 'stealth', minPass: 65 },
  { file: 'flight', minPass: 34 },
  { file: 'shop', minPass: 41 },
  { file: 'blackmarket', minPass: 9 },
  { file: 'market', minPass: 15 },
  { file: 'choices', minPass: 17 },
  { file: 'coach', minPass: 24 },
  { file: 'bossrush', minPass: 56 },
  { file: 'ghost', minPass: 46 },
  { file: 'docks', minPass: 40 },
  { file: 'shots', minPass: 34 },
  { file: 'heist', minPass: 65 },
  { file: 'sound', minPass: 36 },
  { file: 'parkour', minPass: 54 },
  { file: 'models', minPass: 16 },
  { file: 'recorded', minPass: 25 },
  { file: 'view3d', minPass: 12 },
  { file: 'campaign-bot', slow: true, retries: 2, expect: [/^WIN /m, /overlays ok/] },
  {
    file: 'arena-bot',
    slow: true,
    retries: 1,
    expect: [/ARENA OVER wave (1\d|[2-9]\d)|REACHED wave \d+/, /overlays ok/]
  }
];

let failed = 0;
const t0 = Date.now();
for (const t of TESTS) {
  if (quick && t.slow) {
    console.log(`  skip  ${t.file}`);
    continue;
  }
  let res, why;
  for (let attempt = 0; attempt <= (t.retries || 0); attempt++) {
    const r = spawnSync(process.execPath, [path.join(__dirname, t.file + '.test.js')], {
      encoding: 'utf8',
      timeout: 600000
    });
    const out = (r.stdout || '') + (r.stderr || '');
    const passes = (out.match(/^PASS /gm) || []).length;
    const fails = out.match(/^FAIL .*/gm) || [];
    why =
      r.status !== 0
        ? 'exited with ' + r.status + '\n' + out.split('\n').slice(-8).join('\n')
        : fails.length
          ? fails.join('\n')
          : t.minPass && passes < t.minPass
            ? `only ${passes}/${t.minPass} checks passed`
            : (t.expect || [])
                .filter(re => !re.test(out))
                .map(re => 'missing ' + re)
                .join('\n');
    res = { passes, ok: !why };
    if (res.ok) break;
  }
  if (res.ok) console.log(`  ok    ${t.file}${res.passes ? ` (${res.passes} checks)` : ''}`);
  else {
    failed++;
    console.log(`  FAIL  ${t.file}\n${why.replace(/^/gm, '        ')}`);
  }
}
console.log(`\n${failed ? failed + ' failed' : 'All passed'} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exit(failed ? 1 : 0);
