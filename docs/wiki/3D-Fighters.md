# 3D fighters

In the 3D view every person is a painted model: the four runners, everyone they fight, the bosses, and the Den's regulars. They were made from concept art with TRELLIS.2 on a home PC and shrunk by a script in this repo. Creatures and machines (mechs, hounds, drones, the dragon) are still built from code in `r3beasts.js`.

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
