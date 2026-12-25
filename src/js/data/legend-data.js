/* Cyber City Tactics · src/js/data/legend-data.js
 * The writing and tables behind your legend: the 24 lore shards, bestiary notes, the legendary items, every feat
 * and the legend ranks. Edit these freely; the logic lives in systems/legend.js.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const LORE = [
  [
    'Seattle, 2079',
    "The Awakening came back in '11. Magic first, then dragons, then corps big enough to buy the sky. Seattle stayed a city on paper. On the street it's the Sprawl, and the Sprawl has its own rules."
  ],
  [
    'The dead monorail',
    'Rustline used to be the commuter spine. Kagemori bought the line, shut it down and never tore it out. Now the crews live under it, and the pylons hum on nights when nothing should be running.'
  ],
  [
    'The Gutter King',
    "Nobody knows his real name. He was a dock troll who broke a corp foreman's jaw and kept going. He takes a tithe from every stall on Rustline and pays it to someone he's never met."
  ],
  [
    'Juno',
    'Juno has been fixing for twenty years and has never once said who her first client was. She pays fair, remembers everything, and keeps a burner deck that never leaves her coat.'
  ],
  [
    'Doc Kessler',
    "Lost his license over a liver he says he didn't sell. Now he patches runners in the back of a noodle bar. His hands shake until the moment the knife touches skin."
  ],
  [
    'Old Wen',
    "Wen says she taught half the shamans in the Barrens and buried the other half. Her talismans are wrapped in Kagemori shipping tape. She won't say where she gets it."
  ],
  [
    'Razor Mei',
    "Mei was Kagemori's best courier killer until they tried to retire her. She survived the retirement. Now she sells her blade to whoever's hunting the people who trained her."
  ],
  [
    'Neon Market',
    'Ten thousand stalls, one rule: no corp scrip. The market runs on nuyen, favors and data chips. The chips that matter are stamped with a little paper lantern.'
  ],
  [
    'Project LANTERN',
    "A memo header on a burned chip: PROJECT LANTERN, PHASE 3, VESSEL ACQUISITION. The rest is corrupted, except a line about 'spirit retention in chromed hosts'."
  ],
  [
    'Ghouls',
    'Infected, not dead, whatever the tabloids say. Most of the tunnel ghouls were ordinary people once. Kagemori trucks drop food at the tunnel mouths every month, and nobody asks why a corp is feeding ghouls.'
  ],
  [
    'The Hollow Saint',
    'They say she was a Kagemori test subject who walked out of a lab burning and never stopped. The Undercity worships her. She hears the spirits the corp put in the chrome, and she wants them freed.'
  ],
  [
    'Fire spirits',
    'Free spirits are rare. Bound ones are a commodity. The fire spirits in the tunnels were bound by someone, and the binding marks are corporate, stamped with a lantern.'
  ],
  [
    'Kagemori',
    'Number nine on the Corporate Court list and climbing. Officially they build cyberware and security drones. Unofficially every runner in Seattle has a story about a Kagemori job that went strange.'
  ],
  [
    'Director Voss',
    'Voss ran Kagemori Seattle for six years and was decorated twice. His own staff say he started hearing voices in the server rooms and smiling at them.'
  ],
  [
    'The Arcology',
    "Two hundred floors of corp housing, sealed air and private police. The top ten floors aren't on the building plans. The elevators to them only answer to one voiceprint, and it isn't Voss's."
  ],
  [
    'Black ICE',
    "Intrusion countermeasures that can kill a decker through the jack. Kagemori's Black ICE is different: it learns, and logs show it pausing before it kills, as if it were listening to something."
  ],
  [
    'Ratchet',
    "Ratchet will buy anything once and sell it twice. He's the only fence on Rustline the Gutter King never touches. People wonder who protects him."
  ],
  [
    'Kit',
    "Kit rents muscle, drones and bound spirits by the job and never asks what the job is. Kit's spirits come with the same lantern binding marks, and Kit pretends not to notice."
  ],
  [
    'Pixel',
    'Pixel is twelve, or says so. She knows every vent and crawlspace on the block and has hacked three Kagemori cameras just to watch the guards nap.'
  ],
  [
    'Street cred',
    'On the Sprawl, reputation is currency. Hit the crews and the people cheer. Hit a family and they remember your face. Either way, the street decides who you are.'
  ],
  [
    'Wyrm cults',
    'Some people worship dragons the way their grandparents worshipped saints. The cults meet behind unmarked doors, pay in old gold, and carry a lantern on every altar.'
  ],
  [
    'The Lantern-bearer',
    "Every chip, binding and altar points the same way. Project LANTERN wasn't Voss's idea. It belongs to something older that wants chrome bodies full of bound spirits, an army that never sleeps."
  ],
  [
    'Ssareth',
    'A name scratched inside a vault door in old draconic script: SSARETH, WHO LIGHTS THE WAY. The great dragon bought Kagemori through shell companies. Voss was only ever the lamp.'
  ],
  [
    'The way out',
    "Juno's first client, twenty years ago, paid in gold coins stamped with a lantern. She's been working for Ssareth all along, and she's been hiring runners strong enough to stop it. She's hoping you're the ones."
  ]
];
const BEST = {
  biker:
    'Causeway crews on stripped-down bikes and a length of chain. Pull alongside and they swing; kick them into the rail before they do.',
  interceptor:
    'An armored Kagemori van that hunts the causeway at the end of every run. It rams from the side. Bullets and boots crack the plating; fists just bruise.',
  ganger:
    'Rustline crews. Cheap chrome, cheap knives, a lot of nerve. They grab (a "!" warns you; mash to break free) and pick up cans, crates and drums to throw.',
  orc: 'Big, tough and not as slow as they look. They grab and hold on longer than gangers (mash to break free), and throw whatever is lying around.',
  sec: 'Kagemori security on a corp salary. They shoot first and file reports later.',
  riot: 'Shields stop punches from the front. Kick them, throw something, or get behind. In a fireteam, they stand in front of the gunner.',
  rival:
    'Vane: a runner for hire on the other side of every job. Fights in your own style, and remembers how you beat them: whatever you leaned on last time, Vane is ready for. Mix it up.',
  spotter:
    'Fireteam eyes. A red laser means you are marked: everything hits you a quarter harder until the spotter goes down. Take them out first.',
  medic:
    'Fireteam medics walk to anyone on their team who drops and get them back up. Hit a medic while they work and they start over; a foe gets one second chance.',
  shaman: 'Street shamans throw spells from the back line. Close the distance fast.',
  ghoul: 'They lunge from far away. Roll through and punish the recovery.',
  spirit: 'Bound fire spirits. Bullets pass right through them; use fists, blades or magic.',
  ninja:
    'Kagemori shadows fade out of sight and only show themselves to strike. Hit one and the cloak drops for a few seconds. Watch for the ring and "!!": a kick flurry is coming. Roll through it or parry.',
  mech: 'A walking gun platform. Its front plates shrug off almost everything, and it turns slowly. Get behind it and hit the glowing vent on its back.',
  feral:
    'A wild spirit that watches you fight and throws your last spell back at you. Think twice before you cast near one.',
  hound:
    'Hellhounds hunt in packs, and every hound still standing makes the pack faster. Thin them out early.',
  cop: 'Lone Star patrol, contracted to Kagemori. Every one you drop raises the heat.',
  glitch: 'Corrupted code with a body. Kill one and it splits in two.',
  ice: 'ICE sentries teleport and fire laser spreads. Watch the windup.',
  drone:
    'Rigger drones keep their distance and shoot. Jump-kick them out of the air. Short one out and PUNCH beside it to hack it.',
  turret:
    'Sentry turrets hold the back wall of black sites and precincts. Get out of their lane, or short one out and hack it.',
  docker:
    "Rook's night crew. Big swings, hard hats, and they'll pick up anything lying around. Leave one under a falling crane load.",
  forklift:
    'It lines up, honks and rams everything in its lane, friends included. Step aside, then hit it while it stalls. Wreck it and the driver gets off fighting.',
  crane:
    "Harbormaster Rook's crane. You can't touch the hook until it comes down. Step out of the ring, then hit it while it's jammed in the deck.",
  rook: 'Harbormaster Rook, out of the cab. He charges the length of the deck and grabs what he catches. Angry, he slams the ground: jump the shockwaves.',
  blackice: 'Black ICE fires lane-wide beams. Change lanes or roll, then hit the core while it vents.',
  troll:
    "The Gutter King. Huge hits and ground slams once he's angry. Jump the shockwaves, and don't stand still in front of him: he grabs, and it takes a lot of mashing to get loose.",
  blade:
    'Razor Mei dashes through you, then chains three dashes when she\'s enraged. A ring and "!!" mean a punch flurry: roll through it or parry it.',
  saint: 'The Hollow Saint summons spirits and slams the floor. Keep moving.',
  thrall:
    "Mother Vesper's people. Quick, pale, and every hit they land heals them a little. Don't trade blows; stagger them and keep the pressure on.",
  vesper:
    'Mother Vesper steps into mist and reforms behind you mid-swing. Roll as the fog closes in, and remember she drinks from every hit. Once angry, she calls her thralls.',
  archmage: 'Director Voss teleports and fires hexes, five at a time when enraged.',
  dragon:
    'Ssareth, who lights the way. On the ground it claws and sweeps its tail; in the air you can only shoot it, cast at it or jump-kick it, while it breathes fire down whole lanes. Find the lane it leaves dark.',
  avatar:
    "Ssareth's avatar: a vessel of chrome and bound fire. It summons spirits, lunges and slams. The great dragon is watching through its eyes."
};
const LEGS = {
  ronin: {
    slot: 'weapon',
    base: 'katana',
    name: "Ronin's Last Edge",
    fx: 'Every sixth melee hit is a guaranteed crit.'
  },
  vfang: {
    slot: 'weapon',
    base: 'katana',
    name: "Vesper's Fang",
    fx: 'Every takedown restores 8 HP and 5 mana.'
  },
  maul: {
    slot: 'weapon',
    base: 'hammer',
    name: "Saint's Cinder Maul",
    fx: 'Heavy blows erupt in a fire blast.'
  },
  silk: {
    slot: 'weapon',
    base: 'whip',
    name: "Mei's Silk",
    fx: 'Melee hits have a 30% chance to lash a second enemy.'
  },
  boomstick: {
    slot: 'gun',
    base: 'shot',
    name: "King's Boomstick",
    fx: 'Fires five pellets that knock enemies down.'
  },
  smartlink: {
    slot: 'gun',
    base: 'smart',
    name: "Voss's Smartlink",
    fx: 'Half your hits arc lightning to another enemy.'
  },
  wyrmfang: {
    slot: 'gun',
    base: 'rail',
    name: 'Wyrmfang',
    fx: 'Rail slugs set every target on fire, and half your shots cost no ammo.'
  },
  iceshard: {
    slot: 'armor',
    base: 'cloak',
    name: 'Black ICE Shard',
    fx: 'Deflects one hit every eight seconds.'
  },
  dragonscale: {
    slot: 'armor',
    base: 'robe',
    name: 'Dragonscale Duster',
    fx: 'Damage you take restores half as much mana.'
  },
  lantern: {
    slot: 'gun',
    base: 'launcher',
    name: 'The Lantern',
    fx: 'Every takedown heals 5% HP and restores 5 mana for the whole team.'
  },
  wyrmheart: {
    slot: 'armor',
    base: 'exo',
    name: 'Wyrmheart',
    fx: '+40 max HP, fire hurts you half as much, and your special meter fills 25% faster.'
  }
};
const FEATS = [
  { id: 'first', name: 'First Blood', desc: 'Take down your first enemy.', lp: 5, stat: 'kills', n: 1 },
  { id: 'k100', name: 'Street Sweeper', desc: 'Take down 100 enemies.', lp: 10, stat: 'kills', n: 100 },
  {
    id: 'k1000',
    name: 'Thousand-Yard Stare',
    desc: 'Take down 1,000 enemies.',
    lp: 25,
    stat: 'kills',
    n: 1000
  },
  { id: 'el25', name: 'Elite Hunter', desc: 'Take down 25 elites.', lp: 15, stat: 'elites', n: 25 },
  { id: 'mercy', name: 'Street Mercy', desc: 'Spare 10 foes who begged.', lp: 10, stat: 'spared', n: 10 },
  { id: 'walls', name: 'Off the Wall', desc: 'Bounce 25 foes off a wall.', lp: 10, stat: 'walls', n: 25 },
  { id: 'rival', name: 'Know Your Enemy', desc: 'Beat Vane, your rival, three times.', lp: 20 },
  {
    id: 'tagger',
    name: 'Writer',
    desc: 'Spray your tag on 5 cleared crew buildings.',
    lp: 10,
    stat: 'tags',
    n: 5
  },
  { id: 'turf', name: 'Landlord', desc: 'Hold three Sprawl blocks for friendly crews at once.', lp: 15 },
  {
    id: 'mint',
    name: 'Handle With Care',
    desc: 'Deliver Fragile Cargo with nine tenths of it intact.',
    lp: 10
  },
  {
    id: 'scenery',
    name: 'Use the Scenery',
    desc: 'Finish 10 foes by throwing them into a fire barrel, a drum or a live floor.',
    lp: 10,
    stat: 'envkills',
    n: 10
  },
  { id: 'c25', name: 'Chain Reaction', desc: 'Land a 25-hit combo.', lp: 10, stat: 'combo', n: 25 },
  {
    id: 'c60',
    name: 'Perfect Rhythm',
    desc: 'Land a 60-hit combo.',
    lp: 25,
    stat: 'combo',
    n: 60,
    hidden: 1
  },
  { id: 'sp25', name: 'Specialist', desc: 'Use your special 25 times.', lp: 10, stat: 'specials', n: 25 },
  { id: 'lv20', name: 'Prime Runner', desc: 'Reach level 20.', lp: 20, stat: 'lvl', n: 20 },
  { id: 'b_troll', name: 'Dethroned', desc: 'Beat the Gutter King.', lp: 15, leg: 'boomstick' },
  { id: 'b_blade', name: 'Cut the Razor', desc: 'Beat Razor Mei.', lp: 15, leg: 'silk' },
  { id: 'b_saint', name: 'Ash to Ash', desc: 'Beat the Hollow Saint.', lp: 15, leg: 'maul' },
  { id: 'b_vesper', name: 'Closing Time', desc: 'Beat Mother Vesper.', lp: 15, leg: 'vfang' },
  { id: 'b_archmage', name: 'Hostile Takeover', desc: 'Beat Director Voss.', lp: 15, leg: 'smartlink' },
  { id: 'b_rook', name: 'Man Overboard', desc: 'Beat Harbormaster Rook.', lp: 15 },
  { id: 'crush', name: 'Handle With Care, Then Drop', desc: 'Get a foe flattened by a crane load.', lp: 10 },
  { id: 'b_blackice', name: 'Defragmented', desc: 'Delete Black ICE.', lp: 15, leg: 'iceshard' },
  { id: 'win', name: 'Legend of the Sprawl', desc: 'Finish the campaign.', lp: 30 },
  { id: 'prime', name: 'Prime Time', desc: 'Finish the campaign on Prime.', lp: 40 },
  { id: 'ngp', name: 'Again, Harder', desc: 'Start New Game+.', lp: 15 },
  { id: 'rematch', name: 'Bad Blood', desc: 'Beat a boss rematch.', lp: 15, hidden: 1 },
  { id: 'coop', name: 'Partners in Crime', desc: 'Clear a district in co-op.', lp: 10 },
  { id: 'ghost', name: 'Not a Scratch', desc: 'Clear a district without losing a life.', lp: 15 },
  {
    id: 'h1',
    name: 'Script Kiddie',
    desc: 'Crack your first lock in the Sprawl.',
    lp: 5,
    stat: 'hacks',
    n: 1
  },
  {
    id: 'h10',
    name: 'Decker',
    desc: 'Crack 10 locks. Unlocks the Decker archetype.',
    lp: 20,
    stat: 'hacks',
    n: 10,
    arch: 'decker'
  },
  { id: 'zero', name: 'Zero-Day', desc: 'Crack a tier-3 lock without a single miss.', lp: 20, hidden: 1 },
  { id: 'blk5', name: 'Deep in the Sprawl', desc: 'Reach block 5.', lp: 20, stat: 'block', n: 5 },
  { id: 'folk', name: 'Folk Hero', desc: 'Reach +60 street cred.', lp: 20, leg: 'ronin' },
  { id: 'villain', name: 'Public Enemy', desc: 'Fall to −60 street cred.', lp: 10, hidden: 1 },
  {
    id: 'wanted',
    name: 'Most Wanted',
    desc: 'Survive a full minute at five heat stars.',
    lp: 20,
    hidden: 1,
    leg: 'wyrmfang'
  },
  { id: 'secret', name: 'Off the Map', desc: 'Find a hidden door.', lp: 20, hidden: 1, leg: 'dragonscale' },
  { id: 'bounty', name: 'Bounty Hunter', desc: "Collect one of Juno's bounties.", lp: 15 },
  { id: 'courier', name: 'Highway Robbery', desc: 'Take down a Kagemori courier before it escapes.', lp: 10 },
  {
    id: 'captain',
    name: 'Block Captain',
    desc: 'Clean out every hideout, black site and crooked home on a block.',
    lp: 20
  },
  { id: 'w10', name: 'Survivor', desc: 'Reach Arena wave 10.', lp: 10, stat: 'wave', n: 10 },
  { id: 'w25', name: 'Gladiator', desc: 'Reach Arena wave 25.', lp: 25, stat: 'wave', n: 25 },
  { id: 'daily', name: 'Daily Grind', desc: 'Play a daily challenge.', lp: 5 },
  { id: 'gaunt3', name: 'Run the Gauntlet', desc: 'Clear three districts in one Gauntlet run.', lp: 10 },
  { id: 'rush', name: 'Back to Back', desc: 'Beat all seven bosses in one boss rush.', lp: 25 },
  { id: 'dawn', name: 'Graveyard Shift', desc: 'Hold the block until dawn in Night Shift.', lp: 20 },
  { id: 'tail', name: 'Chasing Tail Lights', desc: 'Beat a friend’s ghost on a driving job.', lp: 10 },
  { id: 'photo', name: 'Say Neon', desc: 'Save a picture in photo mode.', lp: 5 },
  { id: 'homely', name: 'Home Sweet Home', desc: 'Build every safehouse upgrade in the Sprawl.', lp: 15 },
  { id: 'loyal', name: 'Ride or Die', desc: 'Earn a hired crew member’s full loyalty.', lp: 15 },
  { id: 'gauntwin', name: 'No Second Chances', desc: 'Clear every district of a Gauntlet run.', lp: 30 },
  { id: 'streak', name: 'Habit Forming', desc: 'Play the daily challenge three days in a row.', lp: 15 },
  { id: 'weekly', name: 'Seven-Day Itch', desc: 'Play a weekly challenge.', lp: 5 },
  { id: 'lore5', name: 'Rumor Mill', desc: 'Find 5 lore shards.', lp: 10, stat: 'shards', n: 5 },
  {
    id: 'loreall',
    name: 'The Whole Truth',
    desc: 'Find every lore shard.',
    lp: 40,
    stat: 'shards',
    n: 24,
    hidden: 1
  },
  { id: 'leg1', name: 'Black Market', desc: 'Find a legendary.', lp: 15, stat: 'legs', n: 1 },
  { id: 'legall', name: 'Collector', desc: 'Find every legendary.', lp: 40, stat: 'legs', n: 8, hidden: 1 },
  { id: 'best', name: 'Field Guide', desc: 'Take down every kind of enemy.', lp: 25, stat: 'species', n: 16 },
  { id: 'cap', name: 'Master of One', desc: 'Learn a capstone skill.', lp: 10 },
  { id: 'jack', name: 'Jack of All Trades', desc: 'Have at least one skill in all five trees.', lp: 10 },
  {
    id: 'lore10',
    name: 'Storyteller',
    desc: 'Find 10 lore shards. Unlocks the Shaman archetype.',
    lp: 20,
    stat: 'shards',
    n: 10,
    arch: 'shaman'
  },
  {
    id: 'cour3',
    name: 'Drone Jockey',
    desc: 'Down 3 Kagemori couriers. Unlocks the Rigger archetype.',
    lp: 20,
    stat: 'couriers',
    n: 3,
    arch: 'rigger'
  },
  {
    id: 'b_ssareth',
    name: 'Who Lights the Way',
    desc: "Slay Ssareth in the Wyrm's Roost.",
    lp: 120,
    hidden: 1,
    leg: 'wyrmheart'
  },
  {
    id: 'b_avatar',
    name: 'Lights Out',
    desc: 'Defeat the Avatar of Ssareth in the Lantern Vault.',
    lp: 60,
    hidden: 1,
    leg: 'lantern'
  },
  { id: 'mut1', name: 'Living Dangerously', desc: 'Clear a district with at least one mutator on.', lp: 15 },
  {
    id: 'mut3',
    name: 'Masochist',
    desc: 'Finish the campaign with three or more mutators on.',
    lp: 50,
    hidden: 1
  },
  {
    id: 'events',
    name: 'Seen It All',
    desc: 'Live through four different Sprawl block events.',
    lp: 20,
    stat: 'evseen',
    n: 4
  },
  {
    id: 'events7',
    name: 'Local Weather',
    desc: 'Live through all eight Sprawl block events.',
    lp: 30,
    stat: 'evseen',
    n: 8
  },
  {
    id: 'coopwin',
    name: 'Partners in Crime',
    desc: 'Finish the campaign in co-op. Unlocks the Street Doc.',
    lp: 25
  },
  {
    id: 'knuckles',
    name: 'Fists of the Street',
    desc: 'Clear a district with the Bare Knuckles mutator on. Unlocks the Adept.',
    lp: 15
  },
  {
    id: 'seeded',
    name: 'Same Street',
    desc: 'Start a Sprawl block from a challenge seed.',
    lp: 5,
    hidden: 1
  },
  { id: 'friends', name: 'Friends in Low Places', desc: 'Get two crews friendly with you at once.', lp: 15 },
  { id: 'squad', name: 'Return to Sender', desc: 'Take down a whole hit squad.', lp: 10 },
  { id: 'vault', name: 'Safecracker', desc: 'Crack a vault and take the whole haul.', lp: 15 },
  {
    id: 'rare',
    name: 'Off the Books',
    desc: 'Buy rare cyberware at a clinic or learn a rare spell at a talisman shop.',
    lp: 10
  },
  { id: 'team1', name: 'Two-Man Job', desc: 'Land a co-op team attack.', lp: 10, stat: 'teamups', n: 1 },
  { id: 'team25', name: 'In Sync', desc: 'Land 25 team attacks.', lp: 20, stat: 'teamups', n: 25 },
  {
    id: 'hostage1',
    name: 'Not on My Watch',
    desc: 'Free a hostage in the Sprawl.',
    lp: 10,
    stat: 'hostages',
    n: 1
  },
  { id: 'hostage10', name: 'Guardian', desc: 'Free ten hostages.', lp: 20, stat: 'hostages', n: 10 },
  {
    id: 'parry1',
    name: 'Not Even Close',
    desc: 'Parry an attack with a well-timed dodge.',
    lp: 5,
    stat: 'parries',
    n: 1
  },
  { id: 'parry25', name: 'Untouchable', desc: 'Parry 25 attacks.', lp: 15, stat: 'parries', n: 25 },
  { id: 'club', name: 'Last Call', desc: 'Clean out a gang nightclub.', lp: 10 },
  {
    id: 'precinct',
    name: 'Clean Record',
    desc: 'Raid a Lone Star precinct once the street trusts you, and shred your file.',
    lp: 20,
    hidden: 1
  },
  {
    id: 'craft1',
    name: 'Back-Alley Engineer',
    desc: "Rework a piece of gear at Ratchet's workbench.",
    lp: 5,
    stat: 'crafted',
    n: 1
  },
  {
    id: 'scrap10',
    name: 'Scrapper',
    desc: 'Scrap ten pieces of gear for parts.',
    lp: 10,
    stat: 'scrapped',
    n: 10
  },
  {
    id: 'gmod1',
    name: 'Tinkerer',
    desc: "Fit a mod to a gun at Ratchet's bench.",
    lp: 5,
    stat: 'gmods',
    n: 1
  },
  {
    id: 'hunters',
    name: 'Hunt the Hunters',
    desc: 'Take down three bounty hunters during a Manhunt.',
    lp: 15,
    stat: 'hunters',
    n: 3
  },
  { id: 'parkour', name: 'Right of Way', desc: 'Catch a courier on the rooftops.', lp: 10 },
  {
    id: 'cleanrun',
    name: 'Never Touched Down',
    desc: 'Catch a courier without a single trip or fall.',
    lp: 20
  },
  { id: 'heist', name: 'Inside Job', desc: 'Get away with a heist on the Kagemori tower.', lp: 15 },
  { id: 'heist3', name: 'Every Door', desc: 'Pull off the heist by all three ways in.', lp: 20 },
  {
    id: 'heistall',
    name: 'Nothing Left',
    desc: 'Take all eight bags out of the vault and get nine tenths of it home.',
    lp: 25
  },
  { id: 'pacifist', name: 'Hands Only', desc: 'Finish a contract on Pacifist without firing a gun.', lp: 15 },
  { id: 'revive', name: 'Not Today', desc: 'Get your co-op partner back on their feet.', lp: 10 },
  { id: 'respec', name: 'Second Opinion', desc: 'Buy a neural reset from Doc.', lp: 5, hidden: 1 },
  {
    id: 'summon',
    name: 'Not Alone',
    desc: 'Have three summoned allies fighting at once.',
    lp: 10,
    hidden: 1
  },
  { id: 'dressed', name: 'Dressed to Kill', desc: 'Unlock 4 runner coats.', lp: 10, stat: 'coats', n: 4 }
];
const RANKS = [
  [0, 'Nobody'],
  [25, 'Street rat'],
  [75, 'Known face'],
  [150, 'Runner'],
  [250, 'Pro'],
  [400, 'Prime runner'],
  [600, 'Legend']
];
