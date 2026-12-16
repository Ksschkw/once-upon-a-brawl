# Progress log

## 14 December 2026
- Sleeping Beauty (Star): Mixamo rig, hair and pillow springs, head loll, hands clutching the pillow.
- Longer cinematic supers and new ultras (down + L+K, three bars); move names sprayed, not boxed.
- Graffiti storybook look. Cut-outs and super skies are painted in code (`src/view/painted.ts`); the generated pictures they replaced are gone. A picture of the author's own in `public/art/mine` still wins where one is asked for.
- Cover, emblem, pages and menu wall take the author's own pictures: drop them in `public/art/mine/`.
- Twenty new typefaces, one per place in the game (`src/view/fonts.ts`); swap them in the UI lab (`/dev/lab.html`).
  Left out: Vinque Antique (desktop licence only) and F'Donkulous (no redistribution).
- Book pictures are comic panels of all five fighters.
- Red Riding Hood is playable (62 Mixamo motions at arm space 65, plus our own strikes) and calls the Hunter.
- Peter Pan: 70 Mixamo motions (arm space 55), hair rig, added as the third fighter.
- Helpers: Papa, Mama and Baby Bear, a dwarf and a pixie, made and rigged in Meshy.
- Controls: quarter circles removed; all commands are taps. Dives, running tackles, longer dashes, Pan's float.
- Effects: layered hit sparks, a shield and chime for blocks, curved smear trails, one aura colour per fighter.
- Storybook interface, lesson book (tutorial), title page.
- The Hunter: horse, rider, scythe, rags, summon. Waiting for Red to call him.
- Comparison sheets in `references/comparisons/` (never committed or shipped). Gaps they show: flat training grid
  against painted stages, small HUD and names, supers need a bigger camera move.
- Red Riding Hood: moves in the sim, own clips, mouth repaint. Victory walks stop short of the loser.
- Block shield made small enough to see the fighters; huge slanted round callouts.
- Own exaggerated clips on the Mixamo rigs; new knockouts for Goldilocks and Snow White.
- Snow White: eyelids, rounder mouth, warmer thighs, flat-footed walk.

## 13 December 2026
- Goldilocks and Snow White rigged and playable; deterministic fight sim; training and round modes; animation viewer.
