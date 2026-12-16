# Tech

Stack: TypeScript + Three.js + Vite.

## Two layers that never mix
- **Sim** (`src/sim`): pure game logic at a fixed 60 FPS. No Three.js, DOM, `Date` or `Math.random`.
- **View** (`src/view`): reads sim state and draws it. May run at any refresh rate.

## Determinism (needed for rollback)
- Positions, velocities and damage are **integers** (e.g. 1000 units = 1 m).
- No `Math.sin/cos/pow` in the sim: results can differ between browsers. Use tables.
- Random numbers come from a seed stored in the state.
- State is small, plain data: `save()`, `load()`, `step(state, inputs)`.
- Test: replay the same inputs twice and compare state hashes; also save, run 8 frames, load, rerun.
- Animation follows the sim frame. Animation length never decides gameplay.

## Loading fast
| Item | Budget (compressed) |
|---|---|
| Code + menu | under 2 MB |
| Each fighter (model + animations) | under 3 MB |
| Each stage | under 3 MB |

- Load only the two chosen fighters and one stage.
- GLB with meshopt, KTX2 textures at 1024 px, about 15-25k triangles per fighter.
- Precompile shaders on the loading screen (`renderer.compileAsync`).
- Cap particles; bake stage lighting.

## Meshy pipeline (later)
T-pose image → model → decimate and resize textures → rig → shared animations → compress.
- Humanoids can share one skeleton. Wolf and Duckling need their own (tail, wings).
- Generate or split as **separate parts**: gauntlets, spoon, Pinocchio's fists, legs and nose.
- Sleeping Beauty's hair and Goldilocks' skirt need extra bones.
- The three bears are three more models.

## Never ship `references/`
Listed in `.gitignore`, `.vercelignore`, `.dockerignore`. The build may only copy from `public/` and `src/`.
If the game is uploaded as a zipped folder, zip `dist/` only.
