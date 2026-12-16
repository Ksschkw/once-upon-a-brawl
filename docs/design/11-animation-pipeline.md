# Animation: Mixamo plus our own

- **Mixamo** gives the rig and the walking, running and standing about.
- **Our own pose clips** (`tools/pipeline/clips/_own.py`) replace strikes, specials, calls, dives and knockouts.
  Specials are pushed hard: deep squash and stretch, full spins, weapons and fists growing out of frame.
- The replaced Mixamo take stays in the viewer as `slot~mixamo`.
- Fists and feet swell at run time (`BIG` in `src/view/fight.ts`).
- Snow White's feet are levelled so her walk is in flat boots, not heels (`FLAT` in her clip file).
- Peter Pan never stands: `hover()` in `pan-mixamo.py` lifts and tilts every clip, legs crossed when idle.

## Model fixes in the pipeline
- `face_closed.py`: Snow White's mouth is cut open; eyelids are added skin that slides over the eye.
- `paint.py`: warms chalk-white skin (Snow White's thighs).
- Springs: hair and chest for Snow White; eight short, stiff hair chains for Peter Pan.

## Rebuilding
`sh tools/pipeline/build.sh <name>-mixamo` (`goldilocks`, `snowwhite`, `pan`). Run one at a time: each needs about 1 GB.
