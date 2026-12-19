// The second cast (Wolf, Pinocchio, Santa, Jack, the Ugly Duckling) on Mixamo's own skeleton.
// public/cast/<name>-mixamo.glb holds every downloaded motion at its natural pace. This turns them into the same
// frame-exact clips the first five fighters have: each attack is re-timed so its blow lands on the sim's first active
// frame, reactions are cut to length, and loops are matched to the ground speed. Found from the motion itself, not by hand:
// the fastest limb is the blow, the stillest moment before it is the wind-up.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { asset } from './assets';
import { ClipInfo, FighterAsset, loadGltf } from './fighter';
import { ROSTER } from '../sim/moves';

export const CAST_IDS = ['wolf', 'pinocchio', 'santa', 'jack', 'duckling'] as const;
export type CastId = (typeof CAST_IDS)[number];
export const isCast = (id: string): id is CastId => (CAST_IDS as readonly string[]).includes(id);

/** How each of them moves. `pick`: the motion (the part after "~") a slot plays; `borrow`: a slot with no group of its
 *  own takes "group~motion" from another. Anything not listed plays the first motion downloaded for its slot. */
interface Cfg { pick: Record<string, string>; borrow: Record<string, string>; /** Slots whose blow is a foot: it lands where the foot is furthest out, not where something is quickest. */ kicks?: string[] }
const SHARED: Record<string, string> = { jD: 'jH~jumping-down', runH: '5H~hook-punch' };
export const CAST: Record<CastId, Cfg> = {
  wolf: {
    pick: { idle: 'mutant-breathing-idle', walkF: 'mutant-walking', walkB: 'walking-backwards', run: 'mutant-run', jump: 'mutant-jumping', jH: 'mutant-jump-attack' },
    borrow: { ...SHARED, '5S': '6S~headbutt', '2S': '5H~uppercut', '4S': 'taunt~mutant-roaring', '22S': 'taunt~roar', '22H': '22S~throw', '6S': 'jH~mutant-jump-attack', '22L': '5H~zombie-punching', '236S': '236S~standing-2h-magic-attack-01', jD: 'jH~mutant-jump-attack' },
  },
  pinocchio: {
    pick: { idle: 'bouncing-fight-idle', walkF: 'walking', walkB: 'walking-backwards', taunt: 'robot-hip-hop-dance', win: 'hip-hop-dancing', '2H': 'leg-sweep', '5S': 'boxing', '236S': 'standing-2h-magic-attack-01' },
    borrow: { ...SHARED, '4S': '2L~mma-kick', '6S': '5H~hook-punch', '2S': '5H~uppercut', '63214S': '2S~standing-2h-magic-attack-05', '22S': 'super~standing-melee-attack-360-low', '22H': '22S~throw', '22L': 'backdash~backflip' },
    kicks: ['4S', '22L'],
  },
  santa: {
    pick: { idle: 'boxing', walkF: 'walking', walkB: 'walking-backwards', taunt: 'taunt-1', win: 'silly-dancing', '2H': 'leg-sweep' },
    borrow: { ...SHARED, '5S': 'throw~headbutt', '2S': '5H~uppercut', '236S': 'super~frisbee-throw', '63214S': '2S~standing-2h-magic-attack-05', '22S': '22S~throw', '22H': 'jH~great-sword-jump-attack', '22L': '4S~being-cocky', '4S': 'taunt~threatening' },
  },
  jack: {
    pick: { idle: 'bouncing-fight-idle', walkF: 'walking', walkB: 'walking-backwards', '2H': 'leg-sweep', '236S': 'dig-and-plant-seeds' },
    borrow: { ...SHARED, '5S': '6S~illegal-headbutt', '2S': '2S~standing-2h-magic-attack-05', '22S': '5H~hook-punch', '22H': '4S~throw', '22L': '5S~heavy-weapon-swing', '63214S': '22S~stomp', '4S': '4S~baseball-pitching' },
  },
  duckling: {
    pick: { idle: 'mutant-breathing-idle', walkF: 'mutant-walking', walkB: 'walking-backwards', run: 'mutant-run', jump: 'mutant-jumping', jH: 'mutant-jump-attack', '236S': 'wide-arm-spell-casting' },
    borrow: { ...SHARED, '5S': '6S~headbutt', '6S': 'jL~flying-kick', '4S': '4S~center-block', '2S': '5H~uppercut', '63214S': '63214S~upward-pull-spell', '22S': '22S~spin-in-place', '22H': '2H~great-sword-downward-slash', '5H': '6S~spinning-back-kick', '22L': '6S~great-sword-high-spin-attack', jS: 'jH~great-sword-jump-attack', jD: 'jH~mutant-jump-attack' },
  },
};

/** Which motion plays each of the other poses and entrances, where the first downloaded would not do. */
const POSE: Record<CastId, Record<string, string>> = {
  wolf: { hit: 'hit~hit-reaction', hitHeavy: 'hitHeavy~big-hit-to-head', airHit: 'airHit~getting-hit-backwards', ko: 'ko~mutant-dying', down: 'down~sweep-fall', getup: 'getup~zombie-stand-up-1', intro: 'intro~mutant-roaring', superIntro: 'taunt~mutant-roaring', taunt: 'taunt~mutant-flexing-muscles', win: 'win~mutant-flexing-muscles', block: 'block~center-block', crouchBlock: 'crouchBlock~great-sword-crouching', super: 'super~standing-melee-attack-360-low' },
  pinocchio: { hit: 'hit~hit-reaction', hitHeavy: 'hitHeavy~big-hit-to-head', airHit: 'airHit~getting-hit-backwards', ko: 'ko~falling-back-death', down: 'down~sweep-fall', getup: 'getup~kip-up', intro: 'intro~zombie-stand-up', superIntro: 'taunt~taunt-2', win: 'win~cheering', block: 'block~standing-block-idle', super: 'super~breakdance-uprock' },
  santa: { hit: 'hit~stomach-hit', hitHeavy: 'hitHeavy~big-stomach-hit', airHit: 'airHit~getting-hit-backwards', ko: 'ko~death', down: 'down~sweep-fall', getup: 'getup~zombie-stand-up', intro: 'intro~roar', superIntro: 'taunt~standing-yell', win: 'win~fist-pump', block: 'block~body-block', super: 'super~frisbee-throw' },
  jack: { hit: 'hit~hit-reaction', hitHeavy: 'hitHeavy~big-hit-to-head', airHit: 'airHit~getting-hit-backwards', ko: 'ko~falling-back-death', down: 'down~sweep-fall', getup: 'getup~kip-up', intro: 'intro~climbing-down', superIntro: 'taunt~threatening', win: 'win~fist-pump', block: 'block~body-block', super: 'super~armada' },
  duckling: { hit: 'hit~hit-reaction', hitHeavy: 'hitHeavy~big-hit-to-head', airHit: 'airHit~getting-hit-backwards', ko: 'ko~flying-back-death', down: 'down~falling-flat-impact', getup: 'getup~kip-up', intro: 'intro~look-around-nervously', superIntro: 'taunt~battlecry', taunt: 'taunt~chicken-dance', win: 'win~flexing-muscles', block: 'block~center-block', super: 'super~big-front-flip' },
};

/** Lengths in game frames (60 a second) of the poses that are not attacks: the same as the first cast's. */
const LENGTH: Record<string, number> = { backdash: 18, prejump: 4, jump: 30, land: 8, block: 16, crouchBlock: 16, hit: 30, hitHeavy: 34, airHit: 56, down: 34, getup: 22, intro: 110, superIntro: 66, super: 66 };
const ATTACKS = ['5L', '2L', '5H', '2H', 'jL', 'jH', '5S', '6S', '4S', '2S', '236S', '63214S', '22S', '22H', '22L', 'jD', 'jS', 'runH', 'throw'];
const LOOPS = ['idle', 'crouch', 'walkF', 'walkB', 'run'];
const FPS = 30;                                   // the motions' own rate

/** Where a knockout stops falling and has landed (game frames of its clip), for each of them; set as each is loaded. */
export const CAST_KO: Partial<Record<CastId, [number, number]>> = {};

// ---------- reading a motion ----------
const LIMBS = ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'];
const [LH, RH, LF, RF] = [0, 1, 2, 3];

/** The whole motion sampled at its own rate: hips and four limbs, in metres, +z toward the rival. */
class Motion {
  readonly n: number;
  private h: Float32Array;
  private l: Float32Array;
  constructor(clip: THREE.AnimationClip, model: THREE.Object3D, mixer: THREE.AnimationMixer, bones: THREE.Object3D[]) {
    this.n = Math.max(2, Math.round(clip.duration * FPS) + 1);
    this.h = new Float32Array(this.n * 3);
    this.l = new Float32Array(this.n * 12);
    const action = mixer.clipAction(clip);
    action.play();
    const v = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      action.time = Math.min(i / FPS, clip.duration - 1e-4);
      mixer.update(0);
      model.updateMatrixWorld(true);
      bones[0].getWorldPosition(v); v.toArray(this.h, i * 3);
      for (let j = 0; j < 4; j++) { bones[j + 1].getWorldPosition(v); v.toArray(this.l, (i * 4 + j) * 3); }
    }
    mixer.stopAllAction();
    mixer.uncacheAction(clip);
  }
  rel(i: number, j: number): [number, number, number] {
    const o = (i * 4 + j) * 3, h = i * 3;
    return [this.l[o] - this.h[h], this.l[o + 1] - this.h[h + 1], this.l[o + 2] - this.h[h + 2]];
  }
  reach = (i: number, j: number) => this.rel(i, j)[2];
  hipY = (i: number) => this.h[i * 3 + 1];
  speed(i: number) {
    const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1);
    let top = 0;
    for (let j = 0; j < 4; j++) { const p = this.rel(a, j), q = this.rel(b, j); top = Math.max(top, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }
    const hips = Math.hypot(this.h[b * 3] - this.h[a * 3], this.h[b * 3 + 1] - this.h[a * 3 + 1], this.h[b * 3 + 2] - this.h[a * 3 + 2]);
    return Math.max(top, hips) / Math.max(b - a, 1);
  }
  /** The first and last frames in which anything is moving much. */
  bounds(): [number, number] {
    const v = Array.from({ length: this.n }, (_, i) => this.speed(i)), floor = Math.max(...v) * 0.18;
    const moving = v.flatMap((x, i) => (x > floor ? [i] : []));
    return moving.length ? [Math.max(0, moving[0] - 2), Math.min(this.n - 1, moving[moving.length - 1] + 2)] : [0, this.n - 1];
  }
  /** [the stillest frame before the blow, the frame the blow lands]. */
  strike(): [number, number] {
    if (this.n < 8) return [0, this.n - 1];
    let hit = 3;
    for (let i = 3; i < Math.max(4, this.n - 3); i++) if (this.speed(i) > this.speed(hit)) hit = i;
    let limb = 0, most = -1;
    for (let j = 0; j < 4; j++) {
      const p = this.rel(hit - 1, j), q = this.rel(hit + 1, j), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (d > most) { most = d; limb = j; }
    }
    let far = hit;
    for (let i = hit; i < Math.min(this.n, hit + 6); i++) if (this.reach(i, limb) > this.reach(far, limb)) far = i;   // a thrust lands at full stretch
    if (this.reach(far, limb) - this.reach(hit, limb) > 0.05) hit = far;
    let ready = Math.max(0, hit - 36);
    for (let i = Math.max(0, hit - 36); i < Math.max(1, hit - 3); i++) if (this.speed(i) < this.speed(ready)) ready = i;
    return [ready, hit];
  }
  /** The same for a kick: the foot furthest out in front, and the higher the better. */
  kick(): [number, number] {
    let hit = 3, best = -1e9;
    for (let i = 3; i < this.n; i++) for (const j of [LF, RF]) { const s = this.reach(i, j) + this.rel(i, j)[1] * 0.5; if (s > best) { best = s; hit = i; } }
    let ready = Math.max(0, hit - 24);
    for (let i = ready; i < hit - 3; i++) if (this.speed(i) < this.speed(ready)) ready = i;
    return [ready, hit];
  }
  /** The frame with the guard raised: hands highest and furthest forward. */
  guard(): number {
    let best = 0, score = -1e9;
    for (let i = 0; i < this.n; i++) {
      const s = [LH, RH].reduce((a, j) => a + this.reach(i, j) + this.rel(i, j)[1], 0);
      if (s > score) { score = s; best = i; }
    }
    return best;
  }
  /** The frame the hips are lowest: where a fall has landed. */
  floor(): number {
    let low = 0;
    for (let i = 0; i < this.n; i++) if (this.hipY(i) < this.hipY(low)) low = i;
    for (let i = 0; i < this.n; i++) if (this.hipY(i) < this.hipY(low) + 0.06) return i;
    return low;
  }
  /** Ground covered by one cycle of an in-place walk, from the planted foot (metres). */
  stride(): number {
    const steps: number[] = [];
    for (let i = 0; i < this.n - 1; i++) {
      const lower = this.rel(i, LF)[1] + this.h[i * 3 + 1] < this.rel(i, RF)[1] + this.h[i * 3 + 1] ? LF : RF;
      steps.push(Math.abs(this.reach(i + 1, lower) - this.reach(i, lower)));
    }
    steps.sort((a, b) => a - b);
    return steps[Math.floor(steps.length / 2)] * (this.n - 1);
  }
}

// ---------- re-timing ----------
type Warp = [game: number, seconds: number][];

/** The clip played along `warp` (game frame -> seconds of the motion), each key moved to its game frame. */
function retime(clip: THREE.AnimationClip, name: string, warp: Warp, total: number): THREE.AnimationClip {
  // the warp must climb: nudge any flat or backward step
  const w: Warp = [];
  for (const [g, s] of warp) w.push([g, Math.max(s, (w[w.length - 1]?.[1] ?? -1) + 1e-3)]);
  const lo = w[0][1], hi = w[w.length - 1][1];
  const toGame = (t: number) => {
    for (let k = 1; k < w.length; k++) if (t <= w[k][1]) return w[k - 1][0] + ((t - w[k - 1][1]) / (w[k][1] - w[k - 1][1])) * (w[k][0] - w[k - 1][0]);
    return w[w.length - 1][0];
  };
  const tracks = clip.tracks.map((track) => {
    const size = track.getValueSize(), face = (track as THREE.KeyframeTrack & { createInterpolant(): THREE.Interpolant }).createInterpolant();
    const times = new Set<number>([lo, hi, ...w.map((p) => p[1])]);
    for (const t of track.times) if (t > lo + 1e-4 && t < hi - 1e-4) times.add(t);
    const sorted = [...times].sort((a, b) => a - b);
    const values = new Float32Array(sorted.length * size);
    sorted.forEach((t, i) => values.set(face.evaluate(Math.min(t, clip.duration)) as ArrayLike<number>, i * size));
    const Track = track.constructor as new (n: string, t: ArrayLike<number>, v: ArrayLike<number>) => THREE.KeyframeTrack;
    return new Track(track.name, sorted.map((t) => toGame(t) / 60), values);
  });
  return new THREE.AnimationClip(name, total / 60, tracks);
}
/**
 * The motion with the body held on its spot. Mixamo's downloads carry the root along (a lunge travels, a fall slides
 * back), which, played where the sim already moves the fighter, makes them skate off and snap back. The hips keep
 * their height and everything else moves relative to them; only their sideways and forward travel is taken out.
 */
function inPlace(clip: THREE.AnimationClip, model: THREE.Object3D): THREE.AnimationClip {
  const hips = model.getObjectByName('Hips');
  if (!hips?.parent) return clip;
  model.updateMatrixWorld(true);
  const turn = hips.parent.getWorldQuaternion(new THREE.Quaternion());
  const up = [0, 1, 2].map((k) => Math.abs(new THREE.Vector3(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(turn).y));
  const tall = up.indexOf(Math.max(...up));
  const tracks = clip.tracks.map((track) => {
    if (track.name !== 'Hips.position' || track.times.length < 2) return track;
    const values = Float32Array.from(track.values);
    for (let i = 3; i < values.length; i += 3) for (let k = 0; k < 3; k++) if (k !== tall) values[i + k] = values[k];
    return new THREE.VectorKeyframeTrack(track.name, Array.from(track.times), Array.from(values));
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
/** The same motion under another name, at its own pace. */
const alias = (clip: THREE.AnimationClip, name: string) => new THREE.AnimationClip(name, clip.duration, clip.tracks);
const seconds = (frame: number) => frame / FPS;

interface Source { animations: THREE.AnimationClip[]; meta: Record<string, { frames: number; loop: boolean; source?: string }> }

/** Everything the fight asks of a fighter, built from the motions on disk. */
function build(name: CastId, scene: THREE.Group, src: Source): { animations: THREE.AnimationClip[]; clips: Record<string, ClipInfo> } {
  const model = SkeletonUtils.clone(scene) as THREE.Group;
  const anims = src.animations.map((c) => inPlace(c, model));
  const by = new Map(anims.map((c) => [c.name, c]));
  const mixer = new THREE.AnimationMixer(model);
  const bones = ['Hips', ...LIMBS].map((n) => model.getObjectByName(n)!);
  const cfg = CAST[name], moves = ROSTER[name].moves;
  const out: THREE.AnimationClip[] = [], clips: Record<string, ClipInfo> = {};
  const motions = new Map<string, Motion>();
  const seen = (c: THREE.AnimationClip) => motions.get(c.name) ?? (motions.set(c.name, new Motion(c, model, mixer, bones)), motions.get(c.name)!);
  const add = (clip: THREE.AnimationClip, loop: boolean, source: string) => {
    out.push(clip);
    clips[clip.name] = { frames: Math.max(1, Math.round(clip.duration * 60)), loop, face: [], source };
  };

  // every motion under its own name, at its natural pace (the viewers and the quirks use them)
  for (const c of anims) if (c.name.includes('~')) add(c, !!src.meta[c.name]?.loop, c.name);

  const source = (slot: string): THREE.AnimationClip | undefined => {
    const named = cfg.borrow[slot] ?? POSE[name][slot] ?? (cfg.pick[slot] ? `${slot}~${cfg.pick[slot]}` : slot);
    return by.get(named) ?? by.get(slot);
  };
  const slots = new Set<string>([...Object.keys(LENGTH), ...LOOPS, ...ATTACKS, 'win', 'taunt', 'superIntro', 'ko']);
  for (const slot of slots) {
    const clip = source(slot);
    if (!clip) continue;
    const m = seen(clip), last = m.n - 1, dur = clip.duration;
    const [a, b] = m.bounds();
    if (LOOPS.includes(slot)) {
      let total = Math.round(dur * 60);
      if (slot === 'walkF' || slot === 'walkB' || slot === 'run') {
        const speed = ROSTER[name][slot] / 1000;                       // metres a frame on the ground
        total = Math.round(Math.min(Math.max(m.stride() / speed, total * 0.55), total * 2.2));
      }
      add(retime(clip, slot, [[0, 0], [total, dur]], total), true, clip.name);
    } else if (ATTACKS.includes(slot) || slot === 'super') {
      const mv = moves[slot];
      if (slot === 'super') {                                           // the scene's own pose: its length, not the move's
        const total = LENGTH.super;
        add(retime(clip, slot, [[0, seconds(a)], [total, seconds(Math.min(last, a + total * 0.6))]], total), false, clip.name);
        continue;
      }
      if (!mv) continue;
      const st = mv.startup, ac = mv.active, total = st + ac + mv.recovery;
      const [ready, hit] = cfg.kicks?.includes(slot) ? m.kick() : m.strike();
      add(retime(clip, slot, [[0, seconds(ready)], [st, seconds(hit)], [st + ac, seconds(Math.min(last, hit + 3))], [total, seconds(Math.min(last, hit + 30))]], total), false, clip.name);
    } else if (slot === 'block' || slot === 'crouchBlock') {
      const g = m.guard(), total = LENGTH[slot];
      add(retime(clip, slot, [[0, seconds(Math.max(0, g - 6))], [total, seconds(g)]], total), false, clip.name);
    } else if (slot === 'down') {
      const total = LENGTH.down;
      add(retime(clip, slot, [[0, seconds(a)], [total, seconds(Math.max(a + 1, Math.min(last, m.floor() + 4)))]], total), false, clip.name);
    } else if (slot === 'ko') {
      const total = Math.max(120, Math.round(dur * 60));
      const land = Math.round(((m.floor() - a) / Math.max(1, last - a)) * total);
      CAST_KO[name] = [Math.max(8, land - 10), Math.max(12, land)];
      add(retime(clip, slot, [[0, seconds(a)], [total, seconds(last)]], total), false, clip.name);
    } else if (slot === 'jump') {
      const total = LENGTH.jump;
      add(retime(clip, slot, [[0, 0], [total, Math.min(dur, total * 0.6 / FPS * 1.0 + 0.01)]], total), false, clip.name);
    } else if (slot === 'win') {
      const total = Math.round(Math.max(60, (dur - seconds(a)) * 60));
      add(retime(clip, slot, [[0, seconds(a)], [total, dur]], total), true, clip.name);      // wins go on until the match is over
    } else if (slot === 'taunt' || slot === 'intro' || slot === 'superIntro') {
      const total = Math.max(LENGTH[slot] ?? 100, Math.round((dur - seconds(a)) * 60));
      add(retime(clip, slot, [[0, seconds(a)], [total, dur]], total), false, clip.name);
    } else {                                                           // hit, hitHeavy, airHit, getup, land, prejump, backdash
      const total = LENGTH[slot];
      const end = slot === 'prejump' ? Math.min(last, a + 6) : slot === 'land' ? Math.min(last, a + 14) : last;
      add(retime(clip, slot, [[0, seconds(slot === 'prejump' || slot === 'land' ? 0 : a)], [total, seconds(end)]], total), false, clip.name);
    }
  }
  return { animations: out, clips };
}

const loaded = new Map<CastId, Promise<FighterAsset>>();
/** A cast member ready for the Fighter class, loaded once. */
export function loadCastAsset(name: CastId): Promise<FighterAsset> {
  let hit = loaded.get(name);
  if (!hit) {
    hit = (async () => {
      const [{ scene, animations }, meta] = await Promise.all([
        loadGltf(`cast/${name}-mixamo.glb`),
        fetch(asset(`cast/${name}-mixamo.json`)).then((r) => r.json()),
      ]);
      scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; });
      const made = build(name, scene, { animations, meta });
      return { scene, animations: made.animations, clips: made.clips, name } as FighterAsset;
    })();
    loaded.set(name, hit);
  }
  return hit;
}
