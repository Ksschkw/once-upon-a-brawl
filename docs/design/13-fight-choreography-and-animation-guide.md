# Fight Choreography, Animation Skills & No-GPU Pipeline Guide

This guide adapts the installed `claude-animation-skills` pack, fight-choreography continuity rules, and no-GPU motion workflows specifically for **Once Upon a Brawl** (`src/sim/moves.ts`, `src/view/cinema.ts`, `src/view/scripts.ts`, `src/view/dev/cutscenes.ts`, and `tools/pipeline/`).

Use it whenever you author:
- A **Super (2 bars)** or **Ultra (3 bars)** cinematic in `src/view/scripts.ts`
- A **Story / Intro Cutscene** in `src/view/dev/cutscenes.ts`
- A **Hand-Keyed Strike or Performance Clip** in `tools/pipeline/clips/_own.py` or `_perform.py`
- A **3D/2D Previs or Promo Reel** using the installed `claude-animation-skills`

---

## 1. How `claude-animation-skills` Fits This Game

The `claude-animation-skills` repository (installed at `~/claude-animation-skills` and linked to `~/.claude/skills/` and `~/.agents/skills/`) ships 16 standalone MP4 reel skills (`zach-d-films`, `ps2`, `low-poly`, `stick-figure`, `anthropic`, `vox`, `sims`, `roblox`, `minecraft`, `kurzgesagt`, `dan-koe`, `map-route`, `breakdown`, `graph`, `minimalistic-graphics`, `zach-3d-films`).

Those skills render **9:16 vertical videos** via Three.js/GSAP + Playwright + HyperFrames + ffmpeg—they are **not** drop-in GLB exports for `public/fighters/*.glb`. Here is how we use them in **Once Upon a Brawl**:

1. **Use `/zach-d-films`, `/stick-figure`, `/low-poly`, or `/ps2` for fast previs & promo reels:**
   - `/zach-d-films` (`kit/setup.ps1` + Three.js `human.js`/`anim.js`/`shots.js`) has `setPose`, `lerpPose`, `ikArm`, `shake`, slow-motion impact frames, and a red force-ripple overlay. Use it to block a super-move camera rhythm or render a vertical trailer clip.
   - `/stick-figure` is ideal for quick 2D stickman blocking of an exchange before touching Blender.
   - `/ps2` and `/low-poly` render stylized retro 3D reels (`ghost` trails, interlace, dither) useful for social promos or studying low-frame readability.
   - **No-GPU note (Windows):** `zach-d-films` renders in headless Chrome. Without a dedicated NVIDIA GPU, set `GL=swiftshader` (slower) and always verify stills first (`node render.mjs stills 1.5,6.8,14 stills`) before rendering full video.
2. **Adopt the Skill Architecture inside this repo:**
   - Every `claude-animation-skills` `SKILL.md` enforces: **Spec first → Time-boxed beats → Taste rules → Visual still/contact-sheet verification**.
   - Our project-local skill `.agents/skills/brawl-fight-choreography/SKILL.md` applies that exact pattern to `scripts.ts`, `dev/cutscenes.ts`, and `tools/pipeline/clips/`.

---

## 2. Core Choreography Order: Action → Exchanges → Camera

Never prompt an AI for *"an epic 10-second anime combo"* in one pass. That produces floaty limbs, teleporting fighters, and broken facing. Follow this strict order:

1. **Plan the action** (establish fighters, weapons/props, objective, distance, meter/fatigue, stage obstacles).
2. **Connect the exchanges** (every strike has anticipation → contact → hit-stop → reaction → follow-through/recovery).
3. **Design the camera movement** separately (`eye`/`eye2`, `look`/`look2`, `fov`, `roll`, `track`, `ease`), preserving the left/right fighting axis.

---

## 3. The Four Pillars (Mapped to *Once Upon a Brawl*)

### Pillar 1: Establish the Fight
Before writing a single `Shot` in `src/view/scripts.ts` or `Cue` in `src/view/dev/cutscenes.ts`, lock the starting state:
- **Objective & Meter:** Is this a 2-bar `super` (270 frames / 4.5 s) or 3-bar `ultra` (480 frames / 8 s), or a 600+ frame story intro in `dev/cutscenes.ts`?
- **Coordinate System (`src/view/cinema.ts`):**
  - `x` = metres toward the opponent from where the attacker stood (`+x` = toward victim, `-x` = behind attacker). `Director` automatically mirrors by `this.facing`.
  - `y` = metres up (`0` = floor). Note: `Director` clamps `eye[1]` to `Math.max(0.9, eye[1])` to prevent up-skirt angles.
  - `z` = metres toward the camera (`+z` = closer to viewer, `-z` = deeper into stage).
  - In `src/sim/`, `1000` integer units = `1 m` at fixed **60 FPS**.
- **Signature Props & Bodies (Character Locking):**
  - **Goldilocks (`goldilocks`):** Giant wooden spoon (`spoonscale`), bouncy skirt (`flare`), Bear cameos (`papa`, `mama`, `baby`). Weak when jammed nose-to-nose or too far; thrives at spoon sweet-spot (`236S`: `850–1150` mm).
  - **Snow White (`snowwhite`):** Giant gauntlets (`5H`, `2H`), poisoned apple (`cut: 'apple'`), glass coffin (`cut: 'coffin'`), `miner` cameos. Heavy armor/command grabber—slow startup, huge hitstop.
  - **Peter Pan (`pan`):** Never touches the ground (`hover()` in `pan-mixamo.py` tilts every clip), dagger swoops, pixie, aerial dives (`jH`).
  - **Red Riding Hood (`redhood`):** Close-range brawler (`Crimson Shock`), hood/cloak, wolf cutouts (`wolf`, `jaw_top`/`jaw_bottom`), `hunter` horseback cameo.
  - **Sleeping Beauty (`star`):** Hair & pillow springs, lolling head, `pillow` cameos, `thorn` & `zzz` cutouts, sleep-sway into sudden snap strikes.
  - **Upcoming (`03-roster.md`):** Pinocchio (detachable limbs & extending nose), Jack (beanstalk & Giant summons), Ugly Duckling (winged aerial bruiser), Big Bad Wolf (huge normals, huff/puff pushback).

### Pillar 2: Let the Weapon & Body Shape the Movement
Avoid treating fighters as interchangeable martial artists:
- **Heavy / Oversized weapons (`goldilocks` spoon, `snowwhite` gauntlets):** Require clear backswing anticipation (`w = round(startup * 0.65)` in `goldilocks.py` `move()`), planted support foot, torso twist (`torso=(lean, twist, side)`), and visible recovery drag before returning to neutral.
- **Weightless / Aerial fighters (`pan`, `duckling`):** Momentum comes from banking (`spin`), crossed legs on hover, and diving arcs (`arc` in `Actor`) rather than planted footsteps.
- **Drowsy / Unorthodox (`star`):** Lead with relaxed/drooping poses (`face: { blink: 1 }`) that snap suddenly on active frames.
- **Stepped keys over smooth interpolation:** Per `08-animation-and-hits.md` and `tools/pipeline/clips/_own.py`, use `"out"` to reach the wind-up peak, `"snap"` onto `startup + 1` (first active frame), hold or follow through across `active`, and `"back"` to recover. Never let a strike ease smoothly across contact.

### Pillar 3: Build Exchanges With Consequences
Every exchange in a cutscene, super, or move chain must follow a causal chain:

**Gameplay Exchange Chain:**
`Attack (startup → active) → Opponent Response (block / counter / whiff / hit) → Opening (frame advantage or punish window) → Counter / Cancel (L > L > H > Special > Super) → Recovery`

**Cutscene / Super Beat Breakdown (`scripts.ts`):**
1. **Freeze & Portrait Lock (`opening`):** `track: true`, `yaw: -0.85`, `sound: 'super'`, `flash`, `title` card.
2. **Wind-Up / Anticipation:** Pull back opposite the strike vector (`hips` drop, `squash < 1`, `torso` coiled).
3. **Strike / Impact Frame:** Fast snap (`ease: 'in'` or `'snap'`), optional high-contrast silhouette `paint` (`#14070b` attacker on `#ffffff` `sky: 'white'` with `#c8202f` victim), `hit` spark, `shake`, `sound: 'big' | 'heavy'`, `word` / `card`.
4. **Hit-Stop & Reaction:** Victim enters `hit`, `hitHeavy`, `airHit`, or `down` with matching `face: { hurt: 1, open: 0.6 }` and recoil (`to` + `spin`).
5. **Follow-Through & Guard Reset (`curtain` / recovery):** Show landing (`dust`, `ring`), return to stance, or victory pose while loser lies in `down` behind (`z: -0.5`).

### Pillar 4: Show Recovery & Preserve Space (State Continuity)
> **Golden Rule:** *Each shot's ending state becomes the next shot's starting state.*

Weapon hand, facing direction, vertical height, and clip frame (`f`) are what break first between shots.
- **Track `at` → `to` across consecutive `Shot`s:** If Shot 1 launches `v` from `[0.95, 0.2, 0]` to `[1.0, 2.5, 0]` (`2H`), Shot 2 (`jH` air follow-up) MUST start `v` around `[1.0, 2.2, 0]` in `airHit`, and Shot 3 (the fall) MUST bring `v` from `[1.0, 2.2, 0]` down to `[1.25, 0, 0]` with `dust` + `ring` on the ground frame.
- **Clip frame continuity (`f: [from, to]`):** Don't reset a continuous swing back to frame `0` on a hard cut; pick up from the previous shot's ending frame (`[4, 14]` → `[14, 30]`).
- **Axis & 180-degree discipline:** Keep attacker (`a`) on the left (`x ≈ -0.6..0.4`) and victim (`v`) on the right (`x ≈ 0.95..2.0`) unless an explicit cross-over dash or camera orbit is staged (and if `v` switches sides, reflect `yaw`/`turn` explicitly).
- **Audio-separated authoring:** Keep music/final mix separate during clip & shot blocking. Trigger discrete SFX cues (`'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super'`) on exact hit frames in `scripts.ts` (`cues`) and keep ElevenLabs voice callouts under `1.2 s` per `12-voice-guide.md`.

---

## 4. Quick "Anti-Rubbish" Rule Block (Paste Into Any AI Prompt)

```markdown
## Once Upon a Brawl — Anti-Rubbish Choreography Rules
1. **Sim/View Isolation:** `src/sim` is pure 60 FPS integer deterministic logic (`1000 = 1 m`); never put Three.js, floats, or camera math in `sim`. All cinematics (`scripts.ts`), camera shake, smears, and hit-stop freeze visuals live in `src/view`.
2. **State Continuity (Shot N → Shot N+1):** End state of Shot N MUST equal start state of Shot N+1: `at`/`to` coordinates, `y` height, `yaw`/`turn` facing, `f` clip frame range, `face` morphs, and `paint`/prop visibility. No unexplained teleports or resets.
3. **Axis & Frame Discipline:** Keep attacker (`a`) left (`x <= 0.6`) and victim (`v`) right (`x >= 0.9`) relative to `this.facing` (`+x` toward foe, `+y` up, `+z` toward camera). Keep `eye[1] >= 0.9` in `scripts.ts`.
4. **Beat & Weight Physics:** Every attack follows `Anticipation (wind-up + squash) -> Stepped Snap Active -> Hit-Stop Freeze / Impact Silhouette -> Recoil / Knockback -> Landing / Guard Reset`. Heavy weapons need planted feet and recovery lag; aerial fighters use banking arcs (`arc`, `spin`).
5. **Prompt & Cue Cleanliness:** Describe physical body mechanics, contact points, and camera motion per numbered shot window (`len` frames at 60 FPS). Never include negative-prompt fluff ("no extra limbs, no blur") or unrequested VFX. Trigger audio only via discrete `cues` (`sound`, `hit`, `shake`, `dust`, `ring`).
```

---

## 5. Copyable Prompt Template for This Game

Use this template when asking an AI to write a new **Super/Ultra** (`src/view/scripts.ts`), **Intro Cutscene** (`src/view/dev/cutscenes.ts`), or **Move Clip** (`tools/pipeline/clips/_own.py`):

```markdown
Design a [duration: e.g. 270 frames (4.5s) super / 480 frames (8s) ultra / 600 frames intro] sequence in **Once Upon a Brawl** between [Fighter A, e.g. goldilocks] and [Fighter B, e.g. snowwhite] on stage [sky/stage].

Establish first:
- Objective & meter cost (2-bar super / 3-bar ultra / story intro)
- Starting positions (in metres: +x toward victim, +y up, +z toward camera), facing (`yaw` / `turn`), and distance
- Signature weapons/props & helpers (`spoon`, `gauntlets`, `apple`, `hunter`, `papa`/`mama`/`baby`, `miner`, `pillow`, etc.)
- Available clip slots (`idle`, `walkF`, `walkB`, `run`, `crouch`, `jump`, `fall`, `5L`, `2L`, `5H`, `2H`, `jL`, `jH`, `5S`, `6S`, `4S`, `2S`, `236S`, `63214S`, `superIntro`, `hit`, `hitHeavy`, `airHit`, `down`, `getup`, `taunt`, `win`, `ko`)

Break the sequence into numbered `Shot`s (`len` in 60 FPS frames). For EACH shot, specify:
1. **State Continuity:** Starting state (`at`, `f`, `yaw`, `face`, height) matching Shot N-1's ending state -> tactical intention -> strike/action -> opponent response -> consequence -> recovery/ending state (`to`, `f`, `face`).
2. **Weapon & Weight Mechanics:** Reach, planted support foot vs air arc (`arc`, `spin`), wind-up vs stepped snap timing, squash/stretch.
3. **Camera (separate block):** `eye` -> `eye2`, `look` -> `look2`, `fov`, `roll`, `track`, `ease` (`'out' | 'in' | 'io' | 'lin'`). Preserve left/right axis.
4. **Cues & Cutouts:** Exact frame offsets for `hit`, `sound`, `shake`, `flash`, `burst`, `ring`, `dust`, `word`/`card`, and `cuts`/`cameos`.

Output valid TypeScript matching `Shot` in `src/view/cinema.ts` (or `Scene` in `src/view/dev/cutscenes.ts`), plus any new keyframe pose specs for `tools/pipeline/clips/_own.py`.
```

---

## 6. No-GPU & Non-Mixamo Animation Workflow

Mixamo gives us a clean baseline humanoid rig (`tools/pipeline/mixamo_rig.py`, `v1xel-mixamo-mcp`, `tools/mixamo/mixamo.mjs`), idle/walk/run cycles, and fast prototyping—but Mixamo's combat clips often feel stiff or generic for stylized anime fighters, and local AI video-to-mocap models like `mixamo-llm-mocap` (GVHMR) require an **8GB+ NVIDIA GPU**.

Without an NVIDIA GPU, use this **CPU + Cloud + Blender Pipeline**:

### Step A: Better Combat Motion Sources (Free / No NVIDIA GPU)
| Tool / Library | Cost & Hardware | Best Use in *Once Upon a Brawl* |
|---|---|---|
| **Cascadeur (Free Indie Tier)** | Free, runs locally on **CPU / integrated GPU** | **Core weapon for fighting moves.** Import a stiff Mixamo FBX (or block just 3–4 rough poses: wind-up, contact, follow-through) and run **AutoPhysics + Inbetweening**. Exports real weight, ballistic jump arcs, anticipation, and impact recoil back to FBX/GLB. |
| **Action Forge** | Free, browser-based | Built on Quaternius CC0 rigs (250+ clips). Lets you adjust IK and mix upper/lower body (e.g., upper-body swing + grounded stride) in-browser before exporting `.glb`/`.fbx`. |
| **Bandai Namco Research Motion Dataset** | Free (CC BY-NC 4.0), GitHub `.bvh` | Studio Tekken/Soulcalibur-style punches, kicks, slashes, dashes, and stances with Blender helper scripts. Ideal as pose/timing reference or non-commercial prototyping. |
| **Quaternius Universal Animation Library** | Free (CC0) | 120+ hand-keyed game animations (combat, sword swings, dodges) with snappy game timing and zero Mixamo float/drift. |
| **QuickMagic AI / Rokoko Vision** | Free tiers, cloud-based (no GPU) | Record yourself acting a super move on your phone or clip a clean side-view reference, extract 3D `.fbx`/`.bvh` in the cloud, then clean up in Cascadeur. |
| **Uthana MCP** | $5 free starter credit, cloud MCP | Tool-callable text-to-motion, video-to-motion, and combo stitching via MCP when you need an unusual pose Mixamo lacks. |

### Step B: MCP & Repo Tooling Combo (No NVIDIA GPU)
- **Already connected:** `v1xel-mixamo-mcp` (`list_animations`, `select_animation`, `set_param`, `download_animation`, `convert_fbx_to_glb`) + `tools/mixamo/mixamo.mjs` for locomotion/reaction bases.
- **Optional Blender control:** `mcp-for-blender` (`blender-mcp`) lets an AI agent load `.fbx`/`.bvh` files from Cascadeur/Action Forge/Bandai Namco into Blender's NLA editor, test poses, and block cameras.
- **Skip:** `mixamo-llm-mocap` (requires CUDA / ~8GB NVIDIA VRAM).

### Step C: End-to-End Build & Verification Order in This Repo
1. **Lock Character Sheet & Landmarks:** Check `assets/work/<char>/face_preview.png` (from `tools/pipeline/faces_render.py` / `landmarks_render.py`) so proportions, face plate, and weapons match before animating.
2. **Acquire or Block Base Motion (No-GPU):**
   - Locomotion/basic reactions → Mixamo (`v1xel-mixamo-mcp` / `tools/mixamo/<char>.json`).
   - Stylized strikes, specials, throws, KO → **Cascadeur AutoPhysics** (from 3–4 key poses or cleaned Action Forge/QuickMagic/Mixamo FBX) **OR** procedural key poses in `tools/pipeline/clips/_own.py` / `_perform.py` using `K(frame, ease, **pose)` with `"out"` / `"snap"` / `"back"`.
   - Keep `FLAT` foot pinning (like `snowwhite-mixamo.py` / `redhood-mixamo.py`) or `hover()` (like `pan-mixamo.py`) consistent per character.
3. **Bake & Pack in Blender (CPU):**
   - Run `sh tools/pipeline/build.sh <name>-mixamo` (or `sh tools/pipeline/check.sh <name> out_dir` to run `poses.py` and verify `STRETCH` edge counts).
   - Keep each fighter under `3 MB` compressed (`public/fighters/<name>.glb`) per `04-tech.md`.
4. **Script Cutscene / Super in `src/view/`:**
   - Author `Shot[]` in `src/view/scripts.ts` or `Scene` in `src/view/dev/cutscenes.ts` following the **Anti-Rubbish** continuity rules.
   - Keep audio cues triggered cleanly in `cues` (do not bake music into motion).
5. **Visual & Code Verification (Mandatory):**
   - Run `npm run build` (`tsc --noEmit && vite build`) and `npm test` (`vitest run`) to verify sim determinism and TypeScript types.
   - Visually inspect key frames (`tools/pipeline/render.py`, `dev/viewer.html`, or `dev/cutscenes.html` via `window.cutscene.at(t)`) at wind-up, contact, hit-stop, and recovery to catch foot sliding, axis flips, clipping, or broken continuity.

### Motion rules the user set (17 Dec 2026)
- **Nothing blinks out.** Cameos and cut-outs pop in with a small overshoot and shrink or fade away (ease-in) if they leave before a cut; particles already fade over their life.
- **No linear playheads on mocap.** A clip carries its own slow-in/slow-out: the ultimate director plays clip frames at an even pace and only eases positions and the camera. Easing the playhead stalled flips at every cut.
- **Spins never stop dead mid-turn.** Script time is fractional (a 270-frame script in a 330-frame hold used to repeat a frame every ~6 frames, a visible hitch on anything turning); a hit stop freezes on the blow, then lets go like a spring (slow first, full pace by the end of the shot); combo pieces of one clip must meet frame for frame (no skips).
- **The 180-degree line holds**: no shot puts the camera behind the fighters (checked across every script).
- **Complicated moves wanted**, Mixamo's multi-part ones above all (backflip to uppercut, knee jabs to uppercut, hurricane kick):
  - Peter Pan's Shadow Dash (forward, forward + L) is a hurricane kick: Mixamo's held kick (`2S~mixamo`) plus two whole-body turns from `namedSpin` in `src/view/combos.ts`.
  - **Pinocchio**, when he becomes a fighter: build his moves from his multi-part motions (`236S~back-flip-to-uppercut`, `2H~knee-jabs-to-uppercut`, `2H~elbow-uppercut-combo`, `5S~punch-to-elbow-combo`, `jL~flying-knee-punch-combo`; all in `public/cast/pinocchio-mixamo.glb`).
- New cast idles: Wolf stands hunched, arms down (`idle~mutant-breathing-idle`).
