# 3D fighters

In the 3D view every person is a painted model: the four runners, everyone they fight, the bosses, and the Den's regulars. They were made from concept art with TRELLIS.2 on a home PC and shrunk by a script in this repo. What they hold, what they ride and drive, the machines and beasts they fight, and the people and clutter on the pavement are made the same way (see [below](#weapons-machines-and-beasts)). Fire spirits, ICE, the VTOL and enemy aircraft are still built from code in `r3beasts.js`.

## How one is drawn

- **One mesh, one texture, one draw call.** Twelve fighters on a street cost 198 draw calls in all, against 939 with the block puppets, which are made of about 35 pieces each.
- **The game's own moves.** Nothing is pre-animated. `r3ModelPose()` in `src/js/render/r3model.js` takes the same eased pose that draws the 2D figure (hips, shoulders, hands, feet) and moves 13 bones to match, so a punch lands on the frame it always did. Elbows and knees are worked out from the arm's or leg's own length (`r3Joint()`).
- **Nothing waits for them.** The runners load first, then everyone else in the background. Until a model is there, or if it never comes, the block puppet from `r3figs.js` is drawn. `dist/cyber-city-tactics.html` leaves the models out and always draws the puppets; the itch.io file is built with `node tools/build.mjs --full <file>` and has them inside.
- **Colour.** A second small texture marks the coat, the lit parts and the skin. Coats and armour dye the jacket, a runner's accent or an elite's colour lights the trim and visor, and a hit warms the whole model for a frame.

`R3_CAST` lists the models in the order they load. `R3_WEARS` says who wears which, so kinds that share a body (security, riot troopers, cops, medics) are told apart by coat and light.

## Making a new one

1. **Concept art.** One full-body picture: front view, plain background, empty fists, arms and legs well apart. The arms matter most, because the script has to tell them from the body. Leave weapons out; the game puts them in the hand.
2. **TRELLIS.2** turns the picture into a textured `.glb` (about 60,000 triangles, 20 MB).
3. **Find the joints.** `python tools/models/bake.py raw.glb name --sheet look.jpg` draws it on a grid. Read off the neck, shoulder, elbow, fist, waist, hip, knee and ankle, and put them in `tools/models/fighters.json`. Run it again: the second view on the sheet is coloured by bone, and each colour should cover one part of the body. Where a sleeve touched the coat, TRELLIS joins the two; the script cuts them apart and closes both sides, and says how much it cut. If it warns about edges joining an arm to a leg, narrow the arm with `armR`, `armIn` or `handR`.
4. **Mark what changes colour** in the same entry: `coat` and `glow` are hue bands, `lit` boxes repaint visors and trim, which TRELLIS tends to leave black.
5. **Add it** to `R3_CAST` and `R3_WEARS`, then `npm run build` and `npm test`.

The result is `models/<name>.ccm`, about 130 KB (3,000 triangles; `tris` asks for more, as the Gutter King's 5,000 do for his close-up): a small JSON header, the mesh in whole numbers, and two WebP pictures. `tests/models.test.js` checks every file and that nobody has been left without one.

## Weapons, machines and beasts

`src/js/render/r3things.js` draws these. `R3_THINGS` lists them with their size in street units.

- **Weapons** (`models/w_*.ccm`) are one solid piece with the grip at the hand. Every melee weapon, street club and gun a runner can carry has its own, so what you looted is what you see. `r3ToolName()` picks it: foes with guns carry the pistol, and shamans the staff. The monowhip has no model; `r3Whip()` draws it as a glowing line that curls at rest and snaps straight on a swing. An affix flickers its colour along whatever is lit on the weapon.
- **The mech walker and the hellhound** have bones of their own, moved by `R3_MOVE` from the same numbers as before: `walk`, `state` and `t`. What is lit on them brightens when they wind up. The slats on the mech's back are its weak spot, so keep them lit and visible.
- **Ssareth the dragon** has 13 bones: neck, head and jaw, a tail, two-part wings and four legs. `r3Turn()` turns each about its own joint on top of the part it hangs from. Her wings beat in the air and fold on the ground, and `R3_EXTRA` adds the fire in her throat.
- **The bike, the car and the van** have two axles that turn with `walk`. A bike is dyed in its rider's accent, and traffic in `e.col`. In the car job the runner stands up through the roof hatch. The van's light bar is drawn by code so it can flash red and blue.
- **The drone, the turret and the forklift:** the drone's fan blur is code; the turret's eyes show whose side it's on, and it hangs its gun when it dies; the forklift's forks slide up while it lines up, and its driver is the painted docker, sat down by `r3Driver()`.
- **The loot chest and the vending machine** stand in the fight. The chest is lit in its tier's colour, and its lid falls back on a glow drawn by code.
- **Drawn in numbers** (`src/js/render/r3herd.js`): the four onlookers, parked cars and vans, dumpsters, kiosks, hydrants, and the crates, drums and cans you throw. `r3Put()` asks for one more copy this frame, and every kind in view is a single draw call however many there are. A copy can be dyed, so four onlookers make a mixed crowd.
- **An onlooker** has five bones, in this order: body, two arms, two legs. The shader swings them (`aPose`: stride, one arm, sitting, the other arm), so they walk, run, crouch and hold up a phone. Hostages use the same models, sat on the floor until they're freed.
- Until a model has arrived, the simple shape from `r3figs.js` or `r3beasts.js` is drawn, and is swapped the moment it does.

To make one:

1. **Concept art** on a plain background. Draw a weapon upright or pointing sideways, turned a little so its thickness shows. Draw a beast with its legs clearly apart.
2. **TRELLIS.2**, as for a fighter.
3. **Stand it up.** `python tools/models/things.py raw.glb name --look --sheet look.jpg` draws it from four sides on a grid. In `tools/models/things.json`, `turn`, `tilt` and `roll` must leave it facing +x with y up: a weapon points along +x with its cutting edge down. `grip` is where the hand closes; `"auto"` finds the middle of the handle there.
4. **Colours.** TRELLIS often shifts them. `sat`, `gain` and `lift` adjust the whole thing, and `lit` rules mark (and can repaint) what glows.
5. **Joints**, for something that moves: each entry in `bones` says which bone it hangs from, where it starts and ends, and the box its points are in. A part that spins or slides, such as a wheel or a fork, gets `"cut": 1`, which cuts it free so nothing stretches (a `disc` box fits a wheel). Run it without `--look`: the second row of the sheet is coloured by bone.
6. **Add it** to `R3_THINGS`, then `npm run build` and `npm test`.
