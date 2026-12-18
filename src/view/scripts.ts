// The scenes, shot by shot. x is metres toward the victim from where the attacker stood, y is up, z is toward the
// camera. Every fighter has two: the super (supers.ts, one idea each) and the longer second one on three bars.
import type { CharId } from '../sim/moves';
import type { Actor, Cue, Cut, Shot, V3 } from './cinema';
import { clouds, debris, grow, HANDBACK, HOME, named, reel, set, SUPERS } from './supers';
import type { Take } from './supers';

type Extra = Partial<Actor>;
const p = (at: V3, clip: string, f?: Actor['f'], extra: Extra = {}): Actor => ({ at, clip, f, ...extra });

// SURE: Goldilocks' look in her supers, a smirk with her eyes on you, not a head-back laugh
const SURE = { smirk: 1, angry: 0.3 };
const MAD = { angry: 1, open: 1 }, SMUG = { smirk: 1 }, OUCH = { hurt: 1, open: 0.6 }, WIDE = { wide: 1, open: 1 }, OUT = { blink: 1, open: 0.4 };

/** The same close-up every super opens on: face to camera, low and tilted, the name slammed across it. */
const opening = (sky: Shot['sky'], colour: string, extra: Partial<Shot> = {}): Shot => ({
  len: 40, sky, speed: 0.5, roll: [-0.16, -0.06], fov: [34, 28], track: true,
  eye: [0.75, 1.5, 2.1], eye2: [0.6, 1.52, 1.75], look: [0.05, 1.4, 0], look2: [0.02, 1.45, 0],
  a: p([0, 0, 0], 'superIntro', [20, 62], { yaw: -0.85, face: MAD }),
  v: p([3, 0, -0.5], 'idle', 0, { hide: true }),
  cues: [[0, 'sound', 'super'], [4, 'flash', colour, 0.7], [8, 'title'], [8, 'shake', 0.05]],
  ...extra,
});

/** A rain of blows with a beat to it: two quick ones and a heavy, the last held longest. Each one winds up, lands,
 *  freezes both fighters a moment on the contact (longer for a heavy), then follows through. */
function flurry(len: number, moves: string[], every: number, sky: Shot['sky'], words: string[] = []): Shot[] {
  const beat = moves.map((_, i) => (i === moves.length - 1 ? 1.6 : i % 3 === 2 ? 1.3 : 0.85));
  const sum = beat.reduce((a, b) => a + b, 0);
  let used = 0;
  return moves.map((clip, i): Shot => {
    const low = i % 3 === 1, far = i % 2, last = i === moves.length - 1, heavy = last || i % 3 === 2;
    const n = last ? len - used : Math.round((len * beat[i]!) / sum);
    used += n;
    const hit = Math.max(3, Math.round(n * 0.3));
    // one camera for the whole rain of blows: a slow dolly round them from the attacker's side to the victim's,
    // so the blows change and the picture doesn't cut on each one. It eases in and out over the whole flurry, on its
    // clock and not each shot's, so it keeps one smooth speed across the cuts.
    const at = (frame: number): [V3, V3, number] => {
      const k = frame / len, q = k * k * (3 - 2 * k);
      return [[1.9 - q * 1.4, 1.25 - q * 0.45, 3.3 - q * 0.5], [0.55 + q * 0.25, 1.05 + q * 0.05, 0], -0.06 + q * 0.12];
    };
    const [eye, look, roll] = at(used - n), [eye2, look2, roll2] = at(used);
    void low; void far;
    return {
      len: n, sky, speed: 0.35, ease: 'lin', stop: last ? 9 : heavy ? 6 : 3,
      roll: [roll, roll2], eye, eye2, look, look2,
      // played at its own pace: the wind-up before the contact frame, the follow-through after it
      a: p([-0.05 + i * 0.02, 0, 0.05], clip, [every - 6, every + 14], { ease: 'lin', face: MAD, paint: last ? '#14070b' : undefined }),
      v: p([0.95, far ? 0.12 : 0, -0.05], i % 2 || heavy ? 'hitHeavy' : 'hit', [2, 18], { from: hit, to: [heavy ? 1.2 : 1.1, far ? 0.3 : 0, -0.05], face: OUCH, paint: last ? '#fbf4e2' : undefined }),
      cues: [[hit, 'hit', 0.8, low ? 0.7 : 1.15 + (far ? 0.2 : 0), last], [hit, 'shake', heavy ? 0.09 : 0.04], ...(words[i] ? [[hit + 1, 'word', words[i]!, 0.8, 1.9] as Cue] : [])],
    };
  });
}

/** The last picture: the attacker showing off close to us, the other in a heap behind. */
const curtain = (len: number, sky: Shot['sky'], clip: string, f: [number, number], extra: Extra = {}): Shot => ({
  len, sky, ease: 'io',
  eye: [0.35, 1.0, 3.6], eye2: [0.2, 1.15, 3.0], look: [0.35, 0.95, 0], look2: [0.25, 1.1, 0],
  a: p([-0.15, 0, 0.5], clip, f, { yaw: -0.8, face: SMUG, ...extra }),
  v: p([1.35, 0, -0.5], 'down', [30, 34], { face: OUT }),
});

const circle = (kind: Cut['kind'], n: number, c: V3, r: number, size: number, extra: Partial<Cut> = {}): Cut[] =>
  Array.from({ length: n }, (_, i): Cut => {
    const a = (i / n) * Math.PI * 2 + 0.4;
    return { kind, at: c, to: [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.75, c[2]], size: [size * 0.4, size], rot: [0, i % 2 ? 2 : -2], from: i, ...extra };
  });


// ====================================================================== Goldilocks

// JUST RIGHT: she broke into the bears' house, and now it is her house. She whistles up the family one at a time, rides the
// biggest, and finishes it herself. Exit: Papa's landing bounces them up to the height the fight picks them up at.
const justRight: Take[] = reel([
  // she points: that one. The camera comes round her as the floor begins to shake
  { len: 120, sky: 'gold', speed: 0.2, swing: { c: [0.1, 1, 0], a: 0.75, r: 2.7, y: 1.35 }, cam: [[0, 0, 0], [0.15, 1.15, 0], 30, 0.08],
    a: { clip: 'taunt~pointing-gesture', f: [4, 70], yaw: [0, -0.4], face: SURE }, v: { clip: 'hitHeavy', f: [2, 30], to: [1.3, 0, -0.1], face: OUCH },
    cues: [...named('#ffb524'), [70, 'shake', 0.04], [90, 'shake', 0.06], [108, 'shake', 0.09]] },
  // Mama Bear, flat out, straight through the frame: the camera pans with her
  { len: 120, sky: 'porridge', speed: 0.6, stop: 9, cam: [[2.3, 1.1, 6.0], [2.0, 1.0, 0], 34, -0.05],
    a: { clip: 'taunt~stomping', f: [0, 80], to: [-0.5, 0, 0.2], face: SMUG }, v: { clip: 'airHit', f: [2, 40], to: [3.2, 0.2, 0], arc: 0.6, from: 58, ease: 'out', spin: [0, 6.283], face: OUCH },
    cameos: [{ kind: 'mama', at: [-5, 0, -0.3], to: [7, 0, -0.3], size: 1.15 }], cuts: debris('shard', '#7a4e2a', [1.4, 0.1, 0.2], 10, 1.4, 0.4, 60),
    cues: [[6, 'card', 'TOO BIG!', '#c4560f'], [60, 'hit', 1.4, 1.0, true], [60, 'shake', 0.18], [60, 'sound', 'big'], [60, 'dust', 1.3, 30], [100, 'dust', 3, 20]] },
  // Baby Bear rolls up to her feet like a ball: she addresses it, waggles the spoon...
  { len: 120, sky: 'cold', cam: [[0.3, 1.1, 4.1], [0.7, 0.8, 0], 32, 0.08],
    a: { clip: '236S', f: [0, 12], yaw: [0, -0.3], face: SURE }, v: { clip: 'airHit', f: [40, 54], to: [3.4, 0, 0], face: OUCH },
    cameos: [{ kind: 'baby', at: [-4, 0.42, 0.25], to: [0.45, 0.42, 0.25], spin: [0, -16] }],
    cues: [[6, 'card', 'TOO SMALL!', '#1e5fae'], [20, 'dust', 3.3, 16], [110, 'sound', 'swing']] },
  // ...and drives him down the fairway
  { len: 44, quick: true, sky: 'cold', speed: 1, stop: 6, ease: 'out', cam: [[2.3, 1.2, 6.2], [2.1, 0.95, 0], 36, -0.08],
    a: { clip: '236S', f: [13, 20], ease: 'lin', face: MAD }, v: { clip: 'hitHeavy', f: [2, 20], from: 24, to: [4.1, 0, 0], face: OUCH },
    cameos: [{ kind: 'baby', at: [0.45, 0.42, 0.25], to: [5.6, 1.1, 0.1], spin: [0, -14] }],
    cues: [[1, 'sound', 'heavy'], [1, 'burst', 0.5, 0.5, '#dff4ff', 20], [25, 'hit', 3.5, 1.0, true], [25, 'shake', 0.14], [25, 'sound', 'big']] },
  // the light goes: something stands up behind her, and goes on standing up
  { len: 132, sky: 'ink', cam: [[1.0, 0.95, 4.6], [0.1, 1.9, -0.3], 38, 0.06],
    a: { clip: 'superIntro', f: [44, 60], to: [0, 0, 0.5], yaw: [0, -0.5], face: SURE }, v: { clip: 'down', f: [0, 30], to: [4.2, 0, 0], face: WIDE },
    cameos: [{ kind: 'papa', key: 'huge', at: [-0.9, -3.6, -1.3], to: [-0.9, 0, -1.3], size: 1.75, clip: 'Chest_Pound_Taunt', rate: 1.4 }], cuts: debris('shard', '#5a3a24', [-0.8, 0, -0.8], 12, 1.6, 0.6, 16),
    cues: [[14, 'sound', 'big'], [14, 'shake', 0.1], [44, 'shake', 0.08], [60, 'card', 'BUT THIS ONE...', '#e8a00c'], [80, 'shake', 0.1], [80, 'sound', 'heavy']] },
  // she is on his back, spoon up like a lance: the camera gallops alongside, then falls behind the charge
  { len: 130, sky: 'porridge', speed: 1, ease: 'in', cam: [[3.6, 1.6, 6.4], [3.3, 1.4, 0], 36, -0.06],
    a: { clip: '63214S', f: [18, 54], at: [-1.2, 0.72, 0], to: [2.9, 0.72, 0], yaw: -0.2, face: MAD }, v: { clip: 'getup', f: [0, 20], to: [4.2, 0, 0], face: WIDE },
    cameos: [{ kind: 'papa', key: 'ride', at: [-1.75, 0, -0.15], to: [2.35, 0, -0.15], size: 1.2 }],
    cut: ['a shock: from the bear rearing in the dark straight to the charge', [[-2.2, 1.2, 4.6], [-1.0, 1.5, 0], 34, 0.06]],
    cues: [[0, 'flash', '#fff0b0', 0.9], [0, 'sound', 'super'], [20, 'dust', -0.6, 18], [50, 'dust', 0.2, 18], [80, 'dust', 1.4, 20], [108, 'dust', 2.4, 24]] },
  // contact, in black on white
  { len: 30, quick: true, sky: 'white', ease: 'out', cam: [[3.7, 1.5, 5.4], [3.6, 1.3, 0], 34, 0.1],
    a: { clip: '63214S', f: [54, 60], to: [3.4, 1.0, 0], paint: '#14070b' }, v: { clip: 'hitHeavy', f: [4, 16], to: [4.4, 0.2, 0], paint: '#c8202f' },
    cameos: [{ kind: 'papa', key: 'ride', at: [2.35, 0, -0.15], to: [2.9, 0, -0.15], size: 1.2 }],
    cues: [[2, 'hit', 4.0, 1.1, true], [2, 'shake', 0.24], [2, 'sound', 'big']] },
  // she vaults off his back over the top of them and brings the spoon down, huge
  { len: 126, sky: 'gold', speed: 0.5, stop: 12, cam: [[3.4, 1.6, 7.4], [3.5, 1.45, 0], 37, -0.04],
    a: { clip: 'jH~mutant-jump-attack', f: [2, 14], to: [3.3, 0, 0.1], arc: 0.9, size: [1, 1.35], face: MAD }, v: { clip: 'airHit', f: [10, 40], to: [4.1, 0, 0], from: 0, arc: 0.4, spin: [0, 6.283], face: WIDE },
    cuts: debris('shard', '#f0b860', [4.1, 0.1, 0.3], 14, 1.9, 0.6, 96),
    hits: [[10.6, 4.1, 0.6]], on: [[0, 'card', 'JUST RIGHT!!', '#e8323c'], [0, 'ring', 4.1, 0.05, '#fff0b0', 4], [0, 'burst', 4.1, 0.6, '#fff0b0', 70], [0, 'dust', 4.1, 40], [0, 'flash', '#ffffff', 0.8]] },
  // back to the mark: the spoon flicked up on to her shoulder, them dragged back through the air by the recoil
  { len: 120, sky: 'gold', cam: HOME,
    a: { clip: 'win~cheering', f: [10, 80], to: [0, 0, 0], arc: 0.5, size: [1.35, 1], ease: 'io', face: SURE }, v: { clip: 'airHit', f: [0, 20], to: HANDBACK, arc: 0.3, ease: 'io', face: OUCH },
    cuts: set('bowl', '#ffffff', [[-1.2, 2.3, -1.6, 0.8, 0.2], [1.2, 2.6, -1.8, 0.9, -0.2], [3.2, 2.1, -1.6, 0.8, 0.1]], { from: 8 }),
    cues: [[10, 'sound', 'swing'], [112, 'flash', '#ffffff', 0.7]] },
]);

// ====================================================================== Snow White: GLASS COFFIN
// She gives you the funeral first and the fight second: frozen where you stand, laid out in glass, the mourners let loose on
// it, and then she punches the lid in. Exit: a headbutt, because a kiss was never coming.
const glassCoffin: Take[] = reel([
  // the cold comes up out of the ground round her knuckles
  { len: 124, sky: 'frost', swing: { c: [0.3, 1, 0], a: -0.42, r: 3.6, y: 1.15 }, cam: [[0, 0, 0], [0.45, 1.1, 0], 32, 0.08],
    a: { clip: 'superIntro', f: [2, 44], yaw: [0, 0.2], face: SMUG }, v: { clip: 'hitHeavy', f: [4, 30], to: [1.3, 0, 0], face: OUCH },
    cuts: grow('shard', '#ffffff', [[-0.9, 0.4, -0.8, 1.5, -0.2], [-0.45, 0.2, -0.5, 1.0, 0.15], [0.5, 0.15, -0.8, 1.1, 0.1], [1.9, 0.5, -0.9, 1.7, 0.25], [2.4, 0.3, -0.6, 1.2, 0.4]], 1.4, 26),
    cues: [...named('#49c6f2'), [40, 'sound', 'heavy'], [40, 'shake', 0.06], [90, 'shake', 0.04]] },
  // both palms: they stop dead, blue, mid-flinch
  { len: 40, quick: true, sky: 'cold', speed: 0.9, stop: 8, ease: 'out', cam: [[1.4, 1.15, 5.2], [1.3, 1.05, 0], 33, -0.06],
    a: { clip: '236S~two-hand-spell-casting', f: [10, 26], ease: 'lin', face: MAD }, v: { clip: 'hitHeavy', f: [1, 14], to: [2.1, 0, 0], paint: '#a9dcf5' },
    hits: [[18, 1.3, 1.2]], on: [[0, 'flash', '#dff8ff', 0.9], [0, 'ring', 1.4, 1.1, '#bfeeff', 3], [0, 'burst', 1.5, 1.1, '#dff8ff', 60]] },
  // the coffin stands up behind them and ice closes in front, while she walks over to admire it
  { len: 128, sky: 'frost', cam: [[2.2, 1.25, 4.8], [1.9, 1.15, 0], 32, 0.06],
    a: { clip: 'walkF', f: [0, 100], to: [1.15, 0, 0.1], yaw: [0, -0.3], face: SMUG }, v: { clip: 'hitHeavy', f: [14, 16], paint: '#a9dcf5' },
    cuts: [...grow('coffin', '#ffffff', [[2.2, 1.25, -0.6, 3.1]], 3, 12), ...grow('shard', '#dff4ff', [[1.75, 0.15, 0.5, 0.9, -0.2], [2.5, 0.2, 0.5, 1.1, 0.25], [2.95, 0.4, 0.3, 1.3, 0.35]], 1.2, 64)],
    cues: [[12, 'shake', 0.1], [12, 'sound', 'big'], [40, 'dust', 2.2, 24], [56, 'card', 'HERE LIES YOU.', '#1e5fae'], [64, 'sound', 'heavy'], [64, 'shake', 0.08]] },
  // the mourners: seven small men with nothing to lose, leaping on it one after another as the camera wheels round
  { len: 130, sky: 'night', swing: { c: [2.0, 1, 0], a: -0.45, r: 6.2, y: 1.6 }, cam: [[0, 0, 0], [1.9, 1.1, 0], 34, -0.06],
    a: { clip: 'taunt~angry-point', f: [8, 50], to: [0.3, 0, 0], face: MAD }, v: { clip: 'hitHeavy', f: [16, 14], paint: '#a9dcf5' },
    cameos: [[-1.6, 1.8, 0.5, 2], [5.4, 2.6, 0.4, 24], [-1.5, 1.5, 0.2, 46], [5.2, 2.5, 0.3, 64]].map(([x0, x1, z, from], i) =>
      ({ kind: 'miner' as const, key: `mourner${i}`, at: [x0!, 0, z!] as V3, to: [x1!, 0, z!] as V3, arc: 0.35, clip: 'Basic_Jump', rate: 1.2, face: (x0! < 0 ? 1 : -1) as 1 | -1, from, till: from! + 46 })),
    cuts: [{ kind: 'coffin', at: [2.2, 1.25, -0.6], size: 3.1, soft: true }, ...debris('shard', '#ffffff', [2.1, 1.2, 0.3], 10, 1.5, 0.35, 70)],
    cues: [[6, 'card', 'SEVEN LITTLE REASONS', '#1e5fae'], [46, 'hit', 1.8, 1.0, false], [44, 'sound', 'heavy'], [68, 'hit', 2.5, 1.3, false], [66, 'sound', 'heavy'], [90, 'hit', 1.9, 0.7, false], [86, 'sound', 'heavy'], [108, 'hit', 2.3, 1.2, true], [108, 'shake', 0.14], [108, 'sound', 'big']] },
  // her turn: elbow, then the other hand coming up under it
  { len: 46, quick: true, sky: 'cold', speed: 0.7, stop: 5, ease: 'out', cam: [[1.7, 1.2, 4.6], [1.7, 1.15, 0], 32, 0.08],
    a: { clip: '2H~elbow-uppercut-combo', f: [3, 22], ease: 'lin', to: [1.2, 0, 0.1], face: MAD }, v: { clip: 'hitHeavy', f: [14, 10], paint: '#a9dcf5' },
    cuts: [{ kind: 'coffin', at: [2.2, 1.25, -0.6], size: 3.1, soft: true }, ...debris('shard', '#ffffff', [1.9, 1.3, 0.3], 10, 1.3, 0.35, 20)],
    hits: [[9, 1.85, 1.2, false], [15, 1.9, 1.5]] },
  // everything stops. The fist goes back and the camera goes with it
  { len: 126, sky: 'ink', ease: 'io', cam: [[1.15, 1.0, 3.0], [1.05, 1.0, 0], 30, -0.14],
    a: { clip: '6S', f: [0, 13], to: [0.75, 0, 0.1], yaw: [0, -0.3], face: MAD }, v: { clip: 'hitHeavy', f: [10, 14], paint: '#a9dcf5' },
    cuts: [{ kind: 'coffin', at: [2.2, 1.25, -0.6], size: 3.1, soft: true }],
    cues: [[26, 'card', 'NO KISS IS COMING.', '#2a6fc0'], [40, 'dust', 0.6, 14], [70, 'shake', 0.04], [96, 'shake', 0.08], [112, 'sound', 'swing']] },
  // black on white: the glove through the lid
  { len: 32, quick: true, sky: 'white', stop: 12, ease: 'out', cam: [[1.8, 1.2, 5.8], [1.8, 1.1, 0], 36, 0.12],
    a: { clip: '6S', f: [14, 26], ease: 'lin', to: [1.35, 0, 0.1], paint: '#14070b' }, v: { clip: 'hitHeavy', f: [2, 12], to: [2.3, 0, 0], paint: '#2a6fc0' },
    cuts: [{ kind: 'coffin', at: [2.2, 1.25, -0.6], size: 3.1, soft: true, till: 18 }],
    hits: [[18, 2.0, 1.1]], on: [[0, 'card', 'SMASH!', '#2a6fc0'], [0, 'shake', 0.26]] },
  // the glass hangs in the air with them in the middle of it
  { len: 126, sky: 'frost', speed: 0.3, cam: [[2.5, 1.45, 7.0], [2.5, 1.2, 0], 36, -0.05],
    a: { clip: '6S', f: [24, 44], to: [2.1, 0, 0.1], face: SMUG }, v: { clip: 'airHit', f: [4, 44], to: [2.8, 0.1, 0], arc: 0.5, spin: [0, 6.283], face: OUCH },
    cuts: [...debris('shard', '#ffffff', [2.2, 1.3, 0.3], 22, 2.6, 0.7, 1), ...debris('shard', '#f0d070', [2.2, 1.2, -0.3], 8, 2.2, 0.6, 2)],
    cues: [[0, 'burst', 2.2, 1.2, '#dff8ff', 80], [0, 'sound', 'big'], [60, 'sound', 'hit'], [104, 'dust', 2.8, 24]] },
  // she hauls them out of the snow by the collar and puts her forehead through the last of it
  { len: 132, sky: 'cold', stop: 12, cam: HOME,
    a: { clip: 'throw~headbutt', f: [4, 28], to: [0, 0, 0], face: MAD }, v: { clip: 'airHit', f: [44, 12], from: 0, to: HANDBACK, face: OUCH },
    cuts: debris('shard', '#dff4ff', [2.1, 1.3, 0.3], 10, 1.5, 0.35, 56),
    hits: [[14, 1.9, 1.5]], on: [[0, 'card', 'SLEEP TIGHT.', '#1e5fae'], [0, 'burst', 1.9, 1.5, '#dff8ff', 50], [54, 'flash', '#dff8ff', 0.7]] },
]);

// ====================================================================== Peter Pan: SECOND STAR TO THE RIGHT
// He takes you on the flight you were promised: dust, hand in hand over the rooftops, the star itself, and then he kicks you
// through it, because somebody has to come back down. Exit: they come down like a meteor; he lands first.
const secondStar: Take[] = reel([
  // the dust falls on them, and their feet leave the floor
  { len: 122, sky: 'night', cam: [[0.8, 1.25, 4.0], [0.6, 1.2, 0], 32, -0.07],
    a: { clip: 'taunt~being-cocky', f: [6, 70], to: [0, 0.25, 0], yaw: [0, -0.3], face: SURE }, v: { clip: 'airHit', f: [2, 20], to: [1.25, -0.15, 0], ease: 'io', face: WIDE },
    cameos: [{ kind: 'pixie', at: [-0.8, 2.2, 0.4], to: [2.4, 2.0, 0.2], arc: 0.35, clip: 'mage_soell_cast', rate: 1 }],
    cuts: Array.from({ length: 12 }, (_, i): Cut => ({ kind: 'star', tint: '#fff6a0', at: [-0.5 + i * 0.24, 2.3, i % 2 ? 0.5 : -0.3], to: [-0.6 + i * 0.25, 0.1, i % 2 ? 0.5 : -0.3], size: 0.1 + (i % 3) * 0.04, rot: [0, 4], from: 16 + i * 7, soft: true })),
    cues: [...named('#4fe06a'), [52, 'card', 'THINK HAPPY THOUGHTS', '#2740a0'], [100, 'sound', 'swing']] },
  // got you
  { len: 40, quick: true, sky: 'night', speed: 0.6, stop: 6, ease: 'out', cam: [[0.9, 1.2, 4.8], [0.9, 1.3, 0], 34, 0.1],
    a: { clip: 'throw~grab-and-slam', f: [3, 16], ease: 'lin', to: [0.55, 0.1, 0], face: SMUG }, v: { clip: 'airHit', f: [20, 12], to: [1.15, -0.1, 0], face: WIDE },
    hits: [[8, 1.0, 1.3, false]], on: [[2, 'word', 'UP WE GO!', 0.9, 2.5, '#4fe06a'], [14, 'dust', 0.8, 30]] },
  // flat out for the sky, towing them by the collar, the town dropping away underneath
  { len: 130, sky: 'heavens', rise: [0, 0.62], speed: 1, ease: 'in', cam: [[1.4, 5.0, 6.4], [1.1, 5.1, 0], 36, -0.12],
    a: { clip: '6S', f: [10, 12], to: [1.3, 4.3, 0], spin: [0, -0.5], face: MAD }, v: { clip: 'airHit', f: [12, 44], to: [0.45, 3.2, 0], spin: [0, -1.1], face: WIDE },
    cuts: clouds(1, 1.8, 7.6, 14, 3), cues: [[2, 'sound', 'super'], [40, 'sound', 'swing'], [84, 'sound', 'swing'], [84, 'word', 'DON\'T LOOK DOWN', 1.2, 5.8, '#bfe4ff']] },
  // the star. It is enormous. The camera goes round the three of them
  { len: 128, sky: 'stars', swing: { c: [1.1, 4.8, 0], a: -0.55, r: 5.6, y: 5.1 }, cam: [[0, 0, 0], [1.2, 5.0, 0], 34, 0.06],
    a: { clip: 'walkB~floating', f: [0, 100], to: [0.4, 4.1, 0.2], yaw: [0, 0.3], face: SMUG }, v: { clip: 'airHit', f: [44, 30], to: [1.7, 3.9, 0], spin: [-1.1, 0.4], face: WIDE },
    cuts: [{ kind: 'star', at: [2.6, 5.3, -2.2], size: [0.3, 4.6], rot: [0, 0.6], soft: true }, ...set('star', '#ffffff', [[-0.6, 6.2, -1.5, 0.3], [0.4, 6.7, -1.8, 0.22, 1], [-1.2, 4.6, -1.4, 0.26, 2]], { rot: [0, -1.2] })],
    cues: [[14, 'card', 'SECOND STAR...', '#2740a0'], [72, 'card', '...TO THE RIGHT!', '#1f9d42'], [112, 'sound', 'swing']] },
  // a somersault, and his heel sends them into it
  { len: 38, quick: true, sky: 'stars', speed: 0.8, stop: 8, ease: 'out', cam: [[1.8, 5.0, 6.6], [1.8, 4.95, 0], 36, -0.09],
    a: { clip: '2S~spin-flip-kick', f: [18, 34], ease: 'lin', to: [1.1, 4.2, 0.1], face: MAD }, v: { clip: 'airHit', f: [4, 22], to: [2.6, 4.3, -0.2], spin: [0.4, 4.4], face: OUCH },
    cuts: [{ kind: 'star', at: [2.6, 5.3, -2.2], size: 4.6, rot: [0.6, 0.9], soft: true }], hits: [[24, 1.6, 4.9]] },
  // it goes off like a firework, and he is all over them in the light of it: left, right, over the top
  { len: 124, sky: 'gold', speed: 0.5, stop: 5, cam: [[2.1, 4.9, 5.4], [2.1, 4.95, 0], 35, 0.1],
    a: { clip: '236S', f: [3, 30], to: [2.0, 4.1, 0.1], arc: 0.35, face: MAD }, v: { clip: 'airHit', f: [10, 48], to: [2.8, 4.0, 0], spin: [4.4, 16.96], face: OUCH },
    cuts: [...debris('star', '#ffffff', [2.6, 5.3, -0.6], 20, 3.0, 0.55, 1)], hits: [[10, 2.1, 5.1], [17, 2.2, 5.2, false], [24, 2.4, 5.1]],
    on: [[0, 'flash', '#fff6c0', 0.7], [0, 'card', 'AND STRAIGHT ON...', '#e8a00c']], cues: [[0, 'burst', 2.6, 5.3, '#fff6a0', 90], [0, 'sound', 'big']] },
  // he climbs a little, turns over, and the light goes behind him
  { len: 122, sky: 'ink', ease: 'io', cam: [[1.9, 4.7, 3.9], [1.9, 5.1, 0], 34, -0.14],
    a: { clip: 'superIntro', f: [8, 46], to: [1.6, 4.35, 0.3], yaw: [0, -0.4], face: SMUG }, v: { clip: 'airHit', f: [48, 54], to: [2.9, 3.6, -0.2], spin: [16.96, 18.4], face: WIDE },
    cuts: [{ kind: 'star', at: [1.7, 5.6, -1.6], size: [0.2, 2.6], rot: [0, 1.2], soft: true, from: 20 }],
    cues: [[20, 'sound', 'super'], [56, 'card', '...TILL MORNING.', '#1f9d42'], [84, 'shake', 0.05], [108, 'sound', 'swing']] },
  // the last kick, cut out of paper
  { len: 32, quick: true, sky: 'white', stop: 12, ease: 'out', cam: [[2.4, 4.8, 5.8], [2.4, 4.75, 0], 36, 0.12],
    a: { clip: 'jH', f: [3, 15], ease: 'lin', to: [2.2, 4.0, 0.1], paint: '#14070b' }, v: { clip: 'airHit', f: [2, 16], to: [3.1, 3.4, 0], spin: [18.4, 18.85], paint: '#1f9d42' },
    hits: [[8, 2.7, 4.6]], on: [[0, 'ring', 2.7, 4.6, '#14070b', 4], [0, 'shake', 0.26]] },
  // a falling star with somebody in it. He races them down and wins
  { len: 136, sky: 'heavens', rise: [0.62, 0], speed: 1, ease: 'io', cam: HOME,
    a: { clip: 'jump~stylish-flip', f: [2, 14], to: [0, 0, 0], arc: 0.5, face: SURE }, v: { clip: 'airHit', f: [16, 40], from: 0, to: HANDBACK, arc: -0.35, spin: [18.85, 37.7], face: WIDE },
    cuts: [...clouds(1.2, 1.4, 6.0, 12, 5), ...debris('star', '#fff6a0', [0.9, 0.7, 0.2], 12, 1.8, 0.28, 112)],
    cues: [[30, 'sound', 'swing'], [70, 'sound', 'swing'], [110, 'hit', 0.9, 1.1, true], [110, 'shake', 0.24], [110, 'sound', 'big'], [110, 'ring', 0.9, 0.05, '#fff6a0', 4], [110, 'dust', 0.9, 40], [114, 'card', 'GOOD MORNING!', '#1f9d42'], [126, 'flash', '#ffffff', 0.7]] },
]);

// ====================================================================== Red Riding Hood

const wolfBehind = (from: V3, to: V3, size: [number, number], extra: Partial<Cut> = {}): Cut => ({ kind: 'wolf', at: from, to, size, ...extra });
const jaws = (x: number, y: number, at: number): Cut[] => [
  { kind: 'jaw_top', at: [x, y + 2.6, 0.7], to: [x, y + 0.62, 0.7], size: 2.4, from: at, front: true },
  { kind: 'jaw_bottom', at: [x, y - 2.6, 0.7], to: [x, y - 0.62, 0.7], size: 2.4, from: at, front: true },
];
const slashes = (n: number, x: number, every: number): Cut[] => Array.from({ length: n }, (_, i): Cut =>
  ({ kind: 'slash', at: [x + (i % 3 - 1) * 0.4, 1.1 + (i % 2) * 0.45, 0.6], size: [0.25, 0.85], rot: [(i * 1.7) % 6, (i * 1.7) % 6], from: i * every, till: i * every + 6, front: true, tint: '#ff8a70' }));

const bigTeeth: Shot[] = [
  opening('blood', '#e8323c', { len: 46, a: p([0, 0, 0], 'superIntro', [20, 62], { yaw: -0.85, face: MAD }) }),
  { len: 58, sky: 'blood', ease: 'io', eye: [2.6, 0.5, 4.6], eye2: [2.0, 0.6, 5.4], look: [0.4, 1.3, 0], look2: [0.2, 2.0, 0], fov: [30, 36],
    a: p([0, 0, 0], 'crouch', [0, 40], { face: MAD }), v: p([1.7, 0, 0], 'walkB', [0, 40], { to: [2.0, 0, 0], face: { wide: 1 } }),
    cuts: [wolfBehind([-0.2, 0.6, -0.9], [-0.3, 2.4, -0.9], [0.4, 3.6])],
    cues: [[6, 'card', 'WHAT BIG EYES...', '#b0101f'], [30, 'card', 'WHAT BIG EARS...', '#b0101f'], [30, 'shake', 0.06]] },
  { len: 36, sky: 'ink', speed: 0.9, ease: 'in', eye: [0.6, 1.0, 4.6], look: [1.2, 1.1, 0], roll: -0.14,
    a: p([0, 0, 0], 'run', [0, 30], { to: [1.0, 0, 0], paint: '#14070b' }), v: p([2.0, 0, 0], 'hit', [0, 4], { to: [1.6, 0, 0], face: { wide: 1, open: 1 } }),
    cues: [[2, 'sound', 'super'], [30, 'hit', 1.6, 1.1, true], [30, 'shake', 0.14]] },
  ...flurry(130, ['5S', '2S', '6S', '236S', '2H', '5S', '236S', '2S'], 11, 'blood', []).map((s, i): Shot => ({ ...s, cuts: slashes(2, 1.0, 5 + (i % 2)) })),
  { len: 54, sky: 'white', eye: [1.0, 1.15, 5.0], eye2: [1.1, 1.15, 4.2], look: [1.3, 1.15, 0], roll: [0, 0.08],
    a: p([0.3, 0, -0.2], '63214S', [0, 8], { hide: true }), v: p([1.3, 0, 0], 'hit', 8, { paint: '#c8202f' }),
    cuts: jaws(1.3, 1.15, 6),
    cues: [[2, 'card', 'WHAT BIG TEETH...', '#14070b'], [30, 'card', 'ALL THE BETTER!', '#c8202f'], [34, 'shake', 0.24], [34, 'sound', 'big'], [34, 'flash', '#c8202f', 0.9], [34, 'hit', 1.3, 1.15, true]] },
  { len: 66, sky: 'blood', speed: 0.5, eye: [1.0, 1.4, 6.0], eye2: [2.0, 1.1, 6.4], look: [1.4, 1.3, 0], look2: [2.4, 0.8, 0], roll: -0.08,
    a: p([0.6, 0, 0], '2H', [8, 24], {}), v: p([1.3, 0.3, 0], 'airHit', [8, 52], { to: [3.2, 0, 0], arc: 2.4, spin: [0, 12.56], face: OUCH }),
    cues: [[58, 'dust', 3.2, 36], [58, 'shake', 0.16]] },
  { len: 90, sky: 'blood', ease: 'io', eye: [0.2, 0.3, 3.8], eye2: [0.0, 0.4, 4.6], look: [0, 1.3, 0], look2: [0, 1.7, 0], fov: [30, 34],
    a: p([0, 0, 0.2], 'superIntro', [6, 40], { yaw: -0.8, face: MAD }), v: p([2.0, 0, -0.6], 'down', 34, { face: OUT }),
    cuts: [wolfBehind([-0.1, 2.2, -0.9], [-0.1, 2.35, -0.9], [3.2, 3.4])],
    cues: [[12, 'sound', 'big'], [14, 'shake', 0.07], [40, 'shake', 0.07]] },
];

// ====================================================================== Sleeping Beauty
const zs = (x: number, y: number, from = 0): Cut => ({ kind: 'zzz', at: [x, y, 0.5], to: [x + 0.35, y + 0.75, 0.5], size: [0.2, 0.85], from, rot: [-0.2, 0.2] });
const feathers = (x: number, y: number, n: number, spread: number, from = 0): Cut[] => circle('feather', n, [x, y, 0.55], spread, 0.34, { from, front: true });


const thornsRound = (x: number, from: number): Cut[] => [-1.0, -0.55, 0.55, 1.0, -0.8, 0.8].map((dx, i): Cut =>
  ({ kind: 'thorn', at: [x + dx, -1.0, i > 3 ? -0.5 : 0.55], to: [x + dx * 0.9, 0.75 + (i % 3) * 0.22, i > 3 ? -0.5 : 0.55], size: [1.1, i > 3 ? 2.4 : 1.6], rot: [dx * 0.1, -dx * 0.25], from: from + i * 3, front: i < 4 }));

const hundredYears: Shot[] = [
  opening('thorn', '#8f7bff', { len: 50, a: p([0, 0, 0], 'superIntro', [10, 50], { yaw: -0.85, face: { blink: 1 } }), cuts: [zs(0.35, 1.7), ...circle('star', 7, [0, 1.5, -0.5], 1.05, 0.22)] }),
  { len: 70, sky: 'thorn', ease: 'io', eye: [2.6, 0.5, 4.2], eye2: [1.8, 1.8, 5.4], look: [1.2, 0.9, 0], look2: [1.2, 1.2, 0], roll: [-0.1, 0.06],
    a: p([-0.4, 0, -0.2], 'super', [0, 66], { face: { blink: 1 } }), v: p([1.3, 0, 0], 'hit', [0, 12], { face: { wide: 1 } }),
    cuts: thornsRound(1.3, 8), cues: [[8, 'sound', 'heavy'], [10, 'shake', 0.08], [14, 'card', 'A PRICK OF THE FINGER', '#4a2a8a'], [30, 'hit', 1.3, 0.8, true], [40, 'hit', 1.3, 1.3, true]] },
  { len: 72, sky: 'dream', ease: 'io', eye: [1.0, 1.5, 3.4], eye2: [1.6, 1.4, 2.2], look: [1.2, 1.3, 0], look2: [1.3, 1.35, 0], roll: [0, 0.22],
    a: p([-0.6, 0, -0.4], 'walkF', [0, 70], { to: [-0.2, 0, -0.4] }), v: p([1.3, 0, 0], 'idle', [0, 70], { yaw: -0.8, face: OUT }),
    cuts: [...thornsRound(1.3, 0), zs(1.3, 1.75, 10), zs(1.0, 1.9, 34)],
    cues: [[4, 'card', 'ONE YEAR...', '#4a2a8a'], [26, 'card', 'TEN YEARS...', '#4a2a8a'], [48, 'card', 'A HUNDRED.', '#2a1a5a'], [48, 'sound', 'super']] },
  ...flurry(120, ['5H', '6S', '236S', '2H', '5H', '236S'], 12, 'dream', ['', '', '', '', 'HUSH!', '']),
  { len: 40, sky: 'stars', speed: 0.8, ease: 'out', eye: [1.6, 0.3, 4.0], eye2: [1.4, 0.6, 4.8], look: [1.2, 1.2, 0], look2: [1.2, 2.8, 0], roll: 0.1,
    a: p([0.3, 0, 0], '2H', [6, 16]), v: p([1.3, 0.2, 0], 'airHit', [8, 24], { to: [1.3, 1.0, 0], spin: [0, 1.6], face: OUCH }),
    cues: [[2, 'hit', 1.2, 1.0, true], [2, 'sound', 'big']] },
  { len: 72, sky: 'stars', ease: 'in', eye: [1.2, 0.7, 7.0], look: [1.2, 1.9, 0], fov: [30, 34],
    a: p([-1.0, 0, 0], 'superIntro', [10, 46], { face: { blink: 1 } }), v: p([1.3, 1.0, 0], 'airHit', 24, { to: [1.3, 0, 0], spin: [1.6, 2.3], face: { wide: 1, open: 1 } }),
    cameos: [{ kind: 'pillow', key: 'giant', at: [1.3, 7.5, 0.2], to: [1.3, 0.5, 0.2], size: [6, 8], till: 66 }],
    cuts: circle('star', 9, [1.3, 3.4, -0.6], 2.4, 0.26),
    cues: [[6, 'word', 'LOOK UP...', 1.3, 2.9, '#c9b8ff'], [70, 'flash', '#ffffff', 1], [70, 'sound', 'big'], [70, 'shake', 0.26]] },
  { len: 56, sky: 'white', eye: [1.3, 1.4, 5.8], eye2: [1.3, 1.2, 5.0], look: [1.3, 0.9, 0], roll: [0.14, 0.04],
    a: p([-0.9, 0, 0], 'taunt', [0, 50], { paint: '#14070b' }), v: p([1.3, 0, 0], 'down', 20, { hide: true }),
    cameos: [{ kind: 'pillow', key: 'giant', at: [1.3, 0.55, 0.2], size: [8, 7.4] }],
    cuts: feathers(1.3, 0.8, 22, 3.2),
    cues: [[0, 'card', 'FLUMPH!!', '#5a3fd0'], [0, 'burst', 1.3, 0.8, '#ffffff', 90], [0, 'ring', 1.3, 0.3, '#c9b8ff', 4]] },
  curtain(60, 'dream', 'idle', [0, 60], { face: { blink: 1, smile: 1 }, yaw: -0.6 }),
];


// ====================================================================== the second cast
/** What one of them needs for a super and an ultra: told with the same shots as the first five, from their own clips. */
interface Tale {
  colour: string; sky: Shot['sky']; sky2?: Shot['sky']; face: Actor['face']; cut: Cut['kind'];
  /** The one-bar scene: a flurry (clips and the word that goes with each blow), the launch card and the landing card. */
  flurry: string[]; words: string[]; launch: string; land: string;
  /** The three-bar scene: three rounds of a card, a clip and the clip the victim takes it in, then a longer flurry and the last blow. */
  rounds: [card: string, clip: string][]; flurry2: string[]; last: string; finishCard: string;
}
const castUltra = (t: Tale): Shot[] => [
  opening(t.sky, t.colour, { len: 48, a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.85, face: t.face }), cuts: circle(t.cut, 7, [0, 1.45, -0.5], 1.0, 0.36) }),
  ...t.rounds.map(([card, clip], k): Shot => ({
    len: 66, sky: t.sky, speed: 0.3 + k * 0.1, ease: 'io', eye: [0.4 + k * 0.6, 1.2 + k * 0.1, 5.8 - k * 0.8], eye2: [1.2 + k * 0.4, 1.1, 5.2 - k * 0.6], look: [0.6, 1.1, 0], look2: [1.2 + k * 0.4, 1.1, 0], roll: [0.06 - k * 0.04, -0.04],
    a: p([-0.3, 0, 0.3], clip, [0, 44], { face: t.face }), v: p([1.0, 0, 0], 'airHit', [6, 44], { arc: 0.8 + k * 0.4, to: [1.2 + k * 0.5, 0, 0], spin: [0, 3.14 * (k + 1)], face: OUCH }),
    cuts: circle(t.cut, 4 + k * 2, [1.1, 1.2, 0.2], 0.9 + k * 0.3, 0.3),
    cues: [[2, 'card', card, t.colour], [30, 'hit', 1.0, 1.1, true], [30, 'shake', 0.12 + k * 0.04], [30, 'sound', 'big'], [32, 'burst', 1.0, 1.1, t.colour, 30 + k * 12], [60, 'dust', 1.2 + k * 0.5, 20]],
  })),
  ...flurry(90, t.flurry2, 11, t.sky2 ?? t.sky),
  { len: 40, sky: 'white', ease: 'in', eye: [0.6, 1.0, 4.6], look: [0.9, 1.4, 0], roll: [-0.1, -0.3], fov: [34, 26],
    a: p([0.0, 0, 0], t.last, [0, 14], { size: [1, 1.7], paint: '#14070b' }), v: p([1.35, 0, 0], 'hit', 10, { paint: '#c8202f' }),
    cues: [[26, 'hit', 1.3, 1.2, true], [26, 'shake', 0.2], [26, 'sound', 'big'], [28, 'flash', '#ffffff', 1]] },
  { len: 56, sky: t.sky2 ?? t.sky, speed: 0.6, eye: [1.2, 1.4, 6.0], eye2: [2.6, 1.3, 6.4], look: [1.4, 1.3, 0], look2: [3.0, 1.0, 0], roll: 0.08,
    a: p([0.1, 0, 0], t.last, 20, { size: [1.7, 1] }), v: p([1.3, 0.5, 0], 'airHit', [8, 50], { to: [3.6, 0, 0], arc: 2.2, spin: [0, 12.56], face: OUCH }),
    cues: [[0, 'card', t.finishCard, t.colour], [0, 'burst', 1.3, 1.2, '#fff0b0', 60], [0, 'ring', 1.3, 1.2, '#ffffff', 4], [50, 'dust', 3.6, 36], [50, 'shake', 0.14]] },
  curtain(60, t.sky2 ?? t.sky, 'win', [0, 60], { face: t.face, yaw: -0.5 }),
];

const wolfTale: Tale = {
  colour: '#e8a24a', sky: 'forest', sky2: 'blood', face: MAD, cut: 'wolf',
  flurry: ['5L', '5H', '2L', '5S', '6S', '5H'], words: ['HUFF!', '', 'PUFF!', '', '', ''], launch: 'AND BLOW...', land: 'YOUR HOUSE DOWN!',
  rounds: [['STRAW!', '5H'], ['STICKS!', '6S'], ['BRICKS!', '2H']], flurry2: ['5H', '5S', '5L', '6S', '5H'], last: '5H', finishCard: 'ALL THREE PIGS!!',
};
const pinocchioTale: Tale = {
  colour: '#e0b070', sky: 'dream', sky2: 'gold', face: SMUG, cut: 'shard',
  flurry: ['5L', '5S', '5L', '6S', '2H', '5H'], words: ['I NEVER LIE!', '', 'NOT ONCE!', '', '', ''], launch: 'IT GROWS...', land: 'REAL BOY!',
  rounds: [['I DID NOT!', '5S'], ['I NEVER!', '6S'], ['IT WAS NOT ME!', '5H']], flurry2: ['5L', '5S', '2H', '6S', '5H'], last: '6S', finishCard: 'WISHES COME TRUE!!',
};
const santaTale: Tale = {
  colour: '#ff4a3d', sky: 'night', sky2: 'blood', face: MAD, cut: 'star',
  flurry: ['5L', '5H', '2L', '5S', '6S', '5H'], words: ['NAUGHTY!', '', 'NICE!', '', 'NAUGHTY!', ''], launch: 'UP THE CHIMNEY!', land: 'COAL FOR YOU!',
  rounds: [['NAUGHTY!', '5H'], ['VERY NAUGHTY!', '6S'], ['SO NAUGHTY!', '2H']], flurry2: ['5H', '5S', '5L', '6S', '5H'], last: '5H', finishCard: 'MERRY CHRISTMAS!!',
};
const jackTale: Tale = {
  colour: '#7ed957', sky: 'forest', sky2: 'heavens', face: MAD, cut: 'thorn',
  flurry: ['5L', '5H', '2L', '6S', '5S', '5H'], words: ['CHOP!', '', 'CHOP!', '', '', 'TIMBER!'], launch: 'UP THE STALK!', land: 'BEANSTALK!',
  rounds: [['FEE!', '5H'], ['FI!', '6S'], ['FO!', '2H']], flurry2: ['5H', '5S', '5L', '6S', '5H'], last: '5H', finishCard: 'FUM!!',
};
const ducklingTale: Tale = {
  colour: '#fff2a8', sky: 'cold', sky2: 'gold', face: MAD, cut: 'feather',
  flurry: ['5L', '5H', '2L', '5S', '6S', '5H'], words: ['QUACK!', '', 'QUACK!', '', '', 'QUACK!'], launch: 'HONK?!', land: 'QUAAACK!',
  rounds: [['QUACK!', '5H'], ['QUAAACK!', '6S'], ['HOOONK!', '2H']], flurry2: ['5H', '5S', '5L', '6S', '5H'], last: '5H', finishCard: 'QUAAAACK!!',
};

export const CAST_SCRIPTS: Record<'wolf' | 'pinocchio' | 'santa' | 'jack' | 'duckling', { super: Shot[]; ultra: Shot[] }> = {
  wolf: { super: SUPERS.wolf, ultra: castUltra(wolfTale) },
  pinocchio: { super: SUPERS.pinocchio, ultra: castUltra(pinocchioTale) },
  santa: { super: SUPERS.santa, ultra: castUltra(santaTale) },
  jack: { super: SUPERS.jack, ultra: castUltra(jackTale) },
  duckling: { super: SUPERS.duckling, ultra: castUltra(ducklingTale) },
};

export const SCRIPTS: Record<CharId, { super: Take[]; ultra: Take[] }> = {
  goldilocks: { super: SUPERS.goldilocks, ultra: justRight },
  snowwhite: { super: SUPERS.snowwhite, ultra: glassCoffin },
  pan: { super: SUPERS.pan, ultra: secondStar },
  redhood: { super: SUPERS.redhood, ultra: bigTeeth },
  star: { super: SUPERS.star, ultra: hundredYears },
  ...CAST_SCRIPTS,
};
