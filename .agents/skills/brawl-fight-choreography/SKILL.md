---
name: brawl-fight-choreography
description: >-
  Fight choreography, physics, state continuity, and no-GPU animation pipeline rules
  for Once Upon a Brawl. Use when writing or reviewing super/ultra scenes in
  src/view/scripts.ts, intro cutscenes in src/view/dev/cutscenes.ts, move frame data
  in src/sim/moves.ts, or Blender pose clips in tools/pipeline/clips/.
---

# Brawl Fight Choreography & Animation Skill

Follow this skill whenever authoring fight moves, Blender pose clips, supers/ultras, or cutscenes in **Once Upon a Brawl**. Read `docs/design/13-fight-choreography-and-animation-guide.md` for full character specs, prompt templates, and no-GPU mocap/Cascadeur references.

## Non-Negotiable Architecture Rules
1. **Sim vs. View Boundary (`docs/design/04-tech.md`):**
   - `src/sim/` (`moves.ts`, `game.ts`, `assists.ts`, `input.ts`) is pure deterministic **60 FPS integer logic** (`1000` units = `1 m`). Never put Three.js, floats, `Math.sin/cos/random`, or camera math in `sim`.
   - `src/view/` (`cinema.ts`, `scripts.ts`, `dev/cutscenes.ts`, `fighter.ts`) owns rendering, cinematics, hitstop freeze visuals, smears, spring bones, and camera shake.
2. **Coordinate System (`src/view/cinema.ts`):**
   - In `Shot`, `x` is metres toward the opponent from where the attacker stood (`+x` toward victim, `-x` behind attacker); `Director` multiplies by `this.facing`.
   - `y` is up (`0` = floor). `Director` clamps `eye[1] >= 0.9` ("never up anyone's skirt").
   - `z` is toward the camera (`+z` foreground, `-z` background).

## Anti-Rubbish Choreography Rules
1. **Plan Order:** Plan the action (characters, props, distance, meter) -> Connect exchanges (`Attack -> Response -> Opening -> Counter -> Recovery`) -> Design camera (`eye`/`eye2`, `look`/`look2`, `fov`, `roll`, `track`, `ease`).
2. **State Continuity (Golden Rule):** The ending state of Shot N MUST be the starting state of Shot N+1 (`at`/`to` coordinates, height `y`, `yaw`/`turn`, clip frame `f`, `face` morphs, `paint`, prop visibility). No unexplained teleports, hand swaps, or pose resets.
3. **Axis & Side Lock:** Keep attacker (`a`) left (`x <= 0.6`) and victim (`v`) right (`x >= 0.9`) unless an explicit cross-over dash or camera orbit is choreographed.
4. **Beat-Based Weight & Stepped Timing:**
   - Every strike splits into: **Anticipation** (wind-up + `squash < 1` + planted foot) -> **Stepped Snap Active** (`"snap"` at `startup + 1`) -> **Hit-Stop Freeze / Impact Frame** (high-contrast `sky: 'white'` + silhouette `paint`, `hit` spark, `shake`) -> **Reaction / Knockback** (`hit`, `hitHeavy`, `airHit`, `down`) -> **Follow-Through / Guard Reset** (`dust`, `ring`, return to stance).
   - Let weapon and body shape motion: oversized spoon (`goldilocks`), heavy gauntlets (`snowwhite`), aerial hover/dives (`pan`), close brawler + Hunter (`redhood`), sleepy sway (`star`).
5. **Audio Separation:** Trigger discrete SFX only via `cues` (`'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super'`) on exact contact frames; keep voice callouts under `1.2 s` per `docs/design/12-voice-guide.md`.

## Steps for Writing a Super, Ultra, or Cutscene
1. **Spec the Exchange:** List cast, `sky`/`stage`, total 60 FPS frame budget (`270` super / `480` ultra / `600+` intro), and beat-by-beat state transitions (`start -> intention -> strike -> response -> consequence -> recovery -> end`).
2. **Lock Continuity Table:** Verify for every consecutive shot `(N, N+1)` that `Shot[N].a.to` == `Shot[N+1].a.at`, `Shot[N].v.to` == `Shot[N+1].v.at`, and `f` frame ranges advance cleanly without jarring resets.
3. **Write Code:** Edit `src/view/scripts.ts` (`Shot[]`), `src/view/dev/cutscenes.ts` (`Scene`), or `tools/pipeline/clips/_own.py` / `_perform.py`.
4. **Verify (Required):**
   - Run `npm run build` (`tsc --noEmit && vite build`) and `npm test` (`vitest run`).
   - If modifying Blender clips (`tools/pipeline/clips/`), run `sh tools/pipeline/build.sh <name>-mixamo` (or `check.sh`) and inspect rendered stills at wind-up, active contact, and recovery (`STRETCH` warnings, foot sliding, clipping).
   - If using `claude-animation-skills` (`~/claude-animation-skills`) for previs/promo reels on this no-GPU machine, run `GL=swiftshader` if needed and inspect `stills` before full MP4 render.
