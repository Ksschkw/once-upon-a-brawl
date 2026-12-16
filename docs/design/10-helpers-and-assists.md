# Helpers

Code: `src/sim/assists.ts` (where they are, when they hit), `src/view/helpers.ts` (how they look).
One helper per fighter at a time. They are deterministic sim objects, like the apple.

| Helper | Called by | Behaviour |
|---|---|---|
| Papa Bear | Goldilocks, back-forward L | she rides him, galloping on all fours; armoured charge |
| Mama Bear | Goldilocks, down-down L | charges in from off screen, behind Goldilocks |
| Baby Bear | Goldilocks, down-down K | curls up and rolls along the floor; hits low |
| Dwarf | Snow White, down-down K | tunnels up under the foe; hits low |
| Pixie | Peter Pan, back-forward L | drifts after the foe; small damage, long stun |
| The Hunter | Red Riding Hood's ultimate (Y previews it in training) | crosses the whole stage on a black horse, about a third of a health bar |

All five were made in Meshy (picture, then meshy-t2.5 model, meshy-n1 texture, rig). References: `assets/source/assists/ref`.
The Hunter is two models (horse with a Meshy quadruped sprint; a faceless rider posed in code) plus a scythe
and rippling rags built in code. Mama and Papa gallop on all fours.

Papa's gallop and Baby's curl are posed in code (bones aimed each frame), so they need no animation files.

Later: **Papa Bear and Mama Bear may become playable fighters.** Their rigged models are in `assets/source/assists/glb`.
