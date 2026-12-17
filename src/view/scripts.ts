// The super scenes, shot by shot. x is metres toward the victim from where the attacker stood, y is up,
// z is toward the camera. Every fighter has two: the super, and the longer second one on three bars.
import type { CharId } from '../sim/moves';
import type { Actor, Cue, Cut, Shot, V3 } from './cinema';

type Extra = Partial<Actor>;
const p = (at: V3, clip: string, f?: Actor['f'], extra: Extra = {}): Actor => ({ at, clip, f, ...extra });

// SURE: Goldilocks' look in her supers, a smirk with her eyes on you, not a head-back laugh
const SURE = { smirk: 1, angry: 0.3 };
const MAD = { angry: 1, open: 1 }, SMUG = { smirk: 1 }, OUCH = { hurt: 1, open: 0.6 }, OUT = { blink: 1, open: 0.4 };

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

/** Clouds hung in the sky at fixed heights, some behind and some in front: a camera climbing or falling past them
 *  sees them stream by at different speeds. */
const clouds = (x: number, low: number, high: number, n: number, seed = 1): Cut[] => Array.from({ length: n }, (_, i): Cut => {
  const k = (i * 0.618 + seed * 0.37) % 1, near = i % 3 === 0;
  return { kind: 'cloud', at: [x + (k - 0.5) * (near ? 3 : 6), low + ((high - low) * i) / Math.max(1, n - 1), near ? 1.6 : -3 - k * 3], size: near ? 1.6 : 2.6 + k * 2, soft: true, front: near };
});

// ====================================================================== Goldilocks
const porridgeStorm: Shot[] = [
  opening('porridge', '#ffb524', { a: p([0, 0, 0], 'superIntro', [40, 58], { yaw: -0.85, face: SURE }) }),
  ...flurry(96, ['5H', '2H', '5L', '6S', '2L', '5H'], 10, 'porridge', ['TOO HOT!', '', 'TOO COLD!', '', '', '']),
  { len: 44, sky: 'porridge', speed: 0.7, ease: 'out', eye: [1.4, 0.3, 3.6], eye2: [1.2, 0.5, 4.2], look: [0.9, 1.0, 0], look2: [0.9, 2.3, 0], roll: [0.05, 0.14],
    a: p([0.1, 0, 0], '2H', [6, 16], { face: MAD }), v: p([0.95, 0.2, 0], 'airHit', [8, 30], { to: [1.0, 2.5, 0], face: OUCH, spin: [0, 0.2] }),
    cues: [[2, 'hit', 0.9, 1.2, true], [2, 'flash', '#ffd978', 0.6], [4, 'sound', 'big'], [12, 'word', 'UP!', 0.9, 2.6]] },
  { len: 26, sky: 'white', eye: [1.0, 2.6, 4.0], look: [0.9, 2.4, 0], roll: [-0.2, -0.24],
    a: p([0.3, 2.9, 0], 'jH', [4, 14], { to: [0.65, 2.55, 0], paint: '#14070b' }), v: p([1.0, 2.2, 0], 'airHit', 28, { paint: '#c8202f', spin: [0.2, 0.4] }),
    cues: [[14, 'hit', 0.9, 2.5, true], [14, 'shake', 0.14], [14, 'sound', 'heavy'], [15, 'card', 'JUST RIGHT!', '#ffb524']] },
  { len: 34, sky: 'porridge', ease: 'in', eye: [-0.4, 3.2, 5.4], eye2: [-0.2, 1.6, 5.0], look: [0.8, 2.7, 0], look2: [0.9, 0.6, 0],
    a: p([0.45, 2.3, 0], 'fall', [0, 30], { to: [0.25, 0, 0] }), v: p([1.0, 2.2, 0], 'airHit', [30, 52], { to: [1.25, 0, 0], face: OUCH, spin: [0.4, 1.1] }),
    cues: [[30, 'dust', 1.2, 30], [30, 'ring', 1.2, 0.05, '#ffd978', 2.6], [30, 'shake', 0.16], [30, 'sound', 'big']] },
  curtain(30, 'gold', 'idle', [0, 30], { face: SURE, yaw: -0.5 }),
];

const justRight: Shot[] = [
  opening('gold', '#ffb524', { len: 48, a: p([0, 0, 0], 'superIntro', [40, 58], { yaw: -0.85, face: SURE }), cuts: [...circle('star', 6, [0, 1.45, -0.5], 0.95, 0.34)] }),
  // one: Mama Bear, too hard
  { len: 66, sky: 'porridge', speed: 0.4, ease: 'io', eye: [0.4, 1.3, 6.2], eye2: [1.1, 1.2, 5.6], look: [0.6, 1.1, 0], look2: [1.3, 1.1, 0], roll: 0.06,
    a: p([-0.3, 0, 0.3], 'taunt', [0, 60], { face: SMUG }), v: p([1.0, 0, 0], 'hit', [0, 30], { to: [1.0, 0, 0], face: OUCH }),
    cameos: [{ kind: 'mama', at: [-4.2, 0, -0.2], to: [3.8, 0, -0.2] }],
    cues: [[4, 'card', 'TOO BIG!', '#c4560f'], [34, 'hit', 1.0, 1.1, true], [34, 'shake', 0.14], [34, 'sound', 'big'], [34, 'burst', 1.0, 1.1, '#ffd978', 30]] },
  // two: Baby Bear, at the ankles
  { len: 58, sky: 'cold', speed: 0.3, ease: 'io', eye: [2.6, 0.35, 3.6], eye2: [1.5, 0.4, 3.4], look: [1.0, 0.8, 0], roll: -0.1,
    a: p([-0.3, 0, 0.3], '236S', [0, 30], {}), v: p([1.1, 0, 0], 'airHit', [6, 40], { arc: 1.2, to: [1.0, 0, 0], spin: [0, 6.28], face: OUCH }),
    cameos: [{ kind: 'baby', at: [4.4, 0.42, 0.1], to: [-1.0, 0.42, 0.1], spin: [0, 22] }],
    cues: [[2, 'card', 'TOO SMALL!', '#1e5fae'], [34, 'hit', 1.05, 0.4, true], [34, 'shake', 0.1], [34, 'sound', 'heavy'], [56, 'dust', 1.0, 20]] },
  // three: Papa stands behind her
  { len: 62, sky: 'porridge', ease: 'io', eye: [0.9, 0.3, 4.4], eye2: [0.6, 0.5, 5.2], look: [0.2, 1.3, 0], look2: [0.2, 1.8, 0], fov: [30, 34],
    a: p([0, 0, 0.3], 'superIntro', [44, 58], { yaw: -0.6, face: SURE }), v: p([2.0, 0, -0.2], 'getup', [0, 22], { face: OUCH }),
    cameos: [{ kind: 'papa', at: [-1.45, -1.2, -0.7], to: [-1.25, 0.1, -0.7], clip: 'Chest_Pound_Taunt', rate: 2 }],
    cues: [[8, 'sound', 'big'], [14, 'shake', 0.08], [22, 'card', 'BUT THIS ONE...', '#7a2c04'], [30, 'shake', 0.08], [46, 'shake', 0.1]] },
  ...flurry(90, ['5H', '6S', '2H', '236S', '5H'], 11, 'gold'),
  { len: 40, sky: 'white', ease: 'in', eye: [0.6, 1.0, 4.6], look: [0.9, 1.4, 0], roll: [-0.1, -0.3], fov: [34, 26],
    a: p([0.0, 0, 0], '5H', [0, 14], { size: [1, 1.7], paint: '#14070b' }), v: p([1.35, 0, 0], 'hit', 10, { paint: '#c8202f' }),
    cues: [[26, 'hit', 1.3, 1.2, true], [26, 'shake', 0.2], [26, 'sound', 'big'], [28, 'flash', '#ffffff', 1]] },
  { len: 56, sky: 'gold', speed: 0.6, eye: [1.2, 1.4, 6.0], eye2: [2.6, 1.3, 6.4], look: [1.4, 1.3, 0], look2: [3.0, 1.0, 0], roll: 0.08,
    a: p([0.1, 0, 0], '5H', 20, { size: [1.7, 1] }), v: p([1.3, 0.5, 0], 'airHit', [8, 50], { to: [3.6, 0, 0], arc: 2.2, spin: [0, 12.56], face: OUCH }),
    cues: [[0, 'card', 'JUST RIGHT!!', '#e8323c'], [0, 'burst', 1.3, 1.2, '#fff0b0', 60], [0, 'ring', 1.3, 1.2, '#ffffff', 4], [50, 'dust', 3.6, 36], [50, 'shake', 0.14]] },
  curtain(60, 'gold', 'idle', [0, 60], { face: SURE, yaw: -0.5 }),
];

// ====================================================================== Snow White
const poisonedApple: Shot[] = [
  opening('poison', '#9dff4a', { a: p([0, 0, 0], 'superIntro', [20, 50], { yaw: -0.8, face: SMUG }),
    cuts: [{ kind: 'apple', at: [0.55, 0.9, 0.35], to: [0.42, 1.42, 0.45], size: [0.1, 0.42], rot: [-1, 0.25] }] }),
  { len: 36, sky: 'poison', speed: 0.6, ease: 'in', eye: [1.0, 1.4, 3.6], eye2: [1.5, 1.4, 2.8], look: [0.6, 1.3, 0], look2: [1.0, 1.45, 0], roll: -0.1,
    a: p([0, 0, 0], '5S', [0, 14], { face: SMUG }), v: p([1.25, 0, 0], 'idle', [0, 20], { face: { wide: 1 } }),
    cuts: [{ kind: 'apple', at: [0.4, 1.4, 0.4], to: [1.12, 1.5, 0.35], size: [0.3, 0.24], rot: [0, 9] }], cues: [[4, 'sound', 'swing'], [32, 'sound', 'heavy']] },
  { len: 40, sky: 'white', eye: [1.7, 1.55, 1.9], eye2: [1.55, 1.55, 1.6], look: [1.15, 1.5, 0], roll: [0.12, 0.05], fov: [28, 24],
    a: p([0, 0, 0], 'idle', 0, { hide: true }), v: p([1.2, 0, 0], 'hit', [6, 20], { yaw: -0.8, face: { wide: 1, open: 1 } }),
    cuts: [{ kind: 'apple', at: [1.12, 1.45, 0.4], size: [0.24, 0.2], rot: [0, 0.4] }],
    cues: [[0, 'hit', 1.15, 1.5, true], [0, 'shake', 0.1], [10, 'sound', 'hit']] },
  { len: 56, sky: 'poison', ease: 'io', eye: [1.3, 1.1, 3.4], eye2: [1.2, 0.9, 4.0], look: [1.1, 1.1, 0], look2: [1.2, 0.8, 0], roll: [0, 0.16],
    a: p([-0.1, 0, 0], 'taunt', [0, 50], { face: SMUG }), v: p([1.2, 0, 0], 'ko', [0, 24], { face: OUCH, paint: undefined }),
    cuts: circle('blob', 8, [1.2, 1.3, 0.2], 1.1, 0.5, { tint: '#8ff03a' }),
    cues: [[2, 'word', 'DIZZY...', 1.2, 2.1, '#c9ff7a'], [20, 'burst', 1.2, 1.3, '#9dff4a', 30], [40, 'burst', 1.2, 0.8, '#7a2bb0', 30]] },
  ...flurry(48, ['6S', '236S', '5H'], 12, 'poison'),
  { len: 30, sky: 'white', eye: [1.0, 1.0, 4.8], look: [1.1, 1.0, 0], roll: -0.12,
    a: p([0.25, 0, 0], '236S', [10, 18], { paint: '#14070b' }), v: p([1.3, 0.2, 0], 'airHit', [6, 18], { to: [2.2, 0.8, 0], paint: '#3f8f1e' }),
    cues: [[2, 'hit', 1.15, 1.2, true], [2, 'shake', 0.16], [2, 'sound', 'big'], [3, 'card', 'SWEET DREAMS, DEARIE', '#3f8f1e']] },
  curtain(32, 'poison', 'win', [30, 62]),
];

const miners = (x: number, from: number): Shot['cameos'] => [-1.75, -1.2, 1.2, 1.75].map((dx, i) =>
  ({ kind: 'miner' as const, key: `miner${i}`, at: [x + dx, -1.3, i % 2 ? 0.45 : -0.45] as V3, to: [x + dx, 0, i % 2 ? 0.45 : -0.45] as V3, clip: 'Chest_Pound_Taunt', rate: 2.4 + i * 0.2, face: (dx > 0 ? -1 : 1) as 1 | -1, from: from + i * 5, till: 999 }));

const coffinOn = (x: number): Cut => ({ kind: 'coffin', at: [x, 1.15, 0.5], size: 2.5, front: true });

const glassCoffin: Shot[] = [
  opening('frost', '#49c6f2', { len: 48, a: p([0, 0, 0], 'superIntro', [20, 62], { yaw: -0.85, face: SMUG }), cuts: circle('shard', 9, [0, 1.4, -0.4], 1.1, 0.4) }),
  ...flurry(84, ['5H', '6S', '2H', '236S'], 12, 'cold'),
  { len: 46, sky: 'frost', ease: 'in', eye: [1.2, 2.4, 4.4], eye2: [1.2, 1.4, 4.6], look: [1.2, 1.2, 0], look2: [1.2, 0.9, 0],
    a: p([-0.6, 0, -0.3], '5S', [0, 30], { face: SMUG }), v: p([1.2, 0, 0], 'idle', 0, { face: OUT, yaw: -1.2 }),
    cuts: [{ kind: 'coffin', at: [1.2, 4.2, 0.5], to: [1.2, 1.15, 0.5], size: 2.5, till: 22, front: true }, { ...coffinOn(1.2), from: 23 }],
    cues: [[22, 'shake', 0.18], [22, 'sound', 'big'], [22, 'dust', 1.2, 30], [22, 'flash', '#dff8ff', 0.7]] },
  { len: 100, sky: 'cold', ease: 'io', eye: [2.8, 1.1, 6.4], eye2: [-0.2, 1.4, 6.8], look: [1.1, 0.9, 0], roll: [0.08, -0.06],
    a: p([-0.6, 0, -0.3], 'taunt', [0, 100], { face: SMUG, yaw: -0.6 }), v: p([1.2, 0, 0], 'idle', 0, { face: OUT, yaw: -1.2 }),
    cuts: [coffinOn(1.2)], cameos: miners(1.2, 0),
    cues: [[10, 'card', 'SEVEN LITTLE REASONS', '#1e5fae'], [24, 'sound', 'heavy'], [24, 'ring', 0.4, 0.8, '#ffd86a', 1.4], [42, 'hit', 1.9, 0.8, true], [58, 'hit', 0.5, 1.2, true], [72, 'hit', 1.7, 1.4, true], [86, 'hit', 0.8, 0.6, true], [86, 'shake', 0.09]] },
  { len: 48, sky: 'poison', ease: 'io', eye: [0.5, 1.4, 2.6], eye2: [0.9, 1.45, 2.2], look: [0.8, 1.4, 0], look2: [1.1, 1.4, 0], roll: [-0.14, -0.04],
    a: p([0.2, 0, 0.2], 'walkF', [0, 44], { to: [0.72, 0, 0.2], face: { kiss: 1, blink: 1 } }), v: p([1.2, 0, 0], 'idle', 0, { face: OUT, yaw: -0.6 }),
    cuts: [{ kind: 'heart', at: [0.95, 1.6, 0.6], to: [1.2, 2.1, 0.6], size: [0.05, 0.3], from: 24 }, coffinOn(1.2)], cues: [[24, 'sound', 'super']] },
  { len: 34, sky: 'white', eye: [0.8, 1.2, 4.2], look: [1.15, 1.2, 0], roll: 0.18,
    a: p([0.2, 0, 0.2], '5H', [4, 16], { paint: '#14070b' }), v: p([1.2, 0, 0], 'hit', 8, { paint: '#2a6fc0' }), cuts: [{ ...coffinOn(1.2), till: 15 }, ...circle('shard', 14, [1.2, 1.2, 0.6], 2.4, 0.55, { from: 16, front: true })],
    cues: [[16, 'hit', 1.1, 1.3, true], [16, 'shake', 0.22], [16, 'sound', 'big'], [16, 'burst', 1.2, 1.2, '#dff8ff', 70], [17, 'card', 'SMASH!', '#2a6fc0']] },
  { len: 60, sky: 'frost', speed: 0.3, eye: [1.4, 1.4, 6.0], eye2: [2.2, 1.0, 6.2], look: [1.4, 1.2, 0], look2: [2.4, 0.8, 0],
    a: p([0.3, 0, 0], 'taunt', [20, 70], { face: SMUG }), v: p([1.3, 0.4, 0], 'airHit', [8, 52], { to: [2.9, 0, 0], arc: 1.9, spin: [0, 6.28], face: OUCH }), cuts: circle('shard', 10, [1.3, 1.4, 0.3], 2.0, 0.3),
    cues: [[50, 'dust', 2.9, 30], [50, 'shake', 0.12]] },
  curtain(60, 'cold', 'win', [40, 100]),
];

// ====================================================================== Peter Pan
/** One diving kick from a direction, the victim juggled toward the other side. */
const dive = (len: number, from: V3, hitAt: number, vy: number, sky: Shot['sky'], side: 1 | -1, spin: [number, number], word?: string): Shot => ({
  len, sky, speed: 0.75, ease: 'io', roll: side * 0.18,
  eye: [1.1 + side * 1.3, vy + 0.2, 5.6], eye2: [1.1 + side * 0.9, vy + 0.4, 4.4], look: [1.1, vy + 1.2, 0],
  a: p(from, 'jH', [4, 16], { to: [1.1 - side * 0.35, vy + 0.35, 0.05], spin: [side * 0.5, side * 0.15], face: { smile: 1, angry: 0.6 } }),
  v: p([1.1, vy, 0], 'airHit', [12, 34], { to: [1.1 + side * 0.25, vy + 0.25, 0], face: OUCH, spin }),
  cues: [[hitAt, 'hit', 1.1, vy + 1.0, true], [hitAt, 'shake', 0.08], [hitAt, 'sound', 'heavy'], ...(word ? [[hitAt, 'word', word, 1.1, vy + 2.0, '#4fe06a'] as Cue] : [])],
});

const neverGrowUp: Shot[] = [
  opening('dream', '#4fe06a', { a: p([0, 0, 0], 'superIntro', [62, 76], { yaw: -0.5, face: { smile: 1 } }), cuts: circle('star', 8, [0, 1.6, -0.4], 1.0, 0.24) }),
  { len: 34, sky: 'dream', speed: 0.6, ease: 'io', eye: [0.4, 1.0, 5.4], eye2: [1.6, 1.6, 5.0], look: [1.0, 1.3, 0], look2: [1.1, 1.8, 0],
    a: p([0, 0.1, 0], 'run', [0, 34], { to: [1.0, 0.1, 0.5], arc: 1.9, spin: [0, 6.28] }), v: p([1.1, 0, 0], 'airHit', [6, 22], { to: [1.1, 1.0, 0], face: OUCH, spin: [0, 1.0], from: 18 }),
    cues: [[4, 'sound', 'swing'], [18, 'hit', 1.1, 1.2, true], [18, 'dust', 1.1, 20]] },
  { ...dive(28, [-0.4, 2.5, 0], 20, 1.0, 'heavens', 1, [1.0, 2.9]), rise: [0.08, 0.16] },
  { ...dive(26, [2.6, 2.5, 0], 18, 1.3, 'heavens', -1, [2.9, 4.75]), rise: [0.2, 0.3] },
  { ...dive(24, [-0.4, 2.8, 0], 16, 1.6, 'heavens', 1, [4.75, 6.58]), rise: [0.34, 0.46] },
  { len: 40, sky: 'white', eye: [1.6, 3.4, 4.6], look: [1.1, 2.6, 0], roll: [-0.2, -0.3],
    a: p([0.7, 3.4, 0.25], 'jH', [6, 18], { to: [0.9, 2.55, 0.25], paint: '#14070b', size: [1.3, 1.3] }), v: p([1.1, 1.8, 0], 'airHit', 26, { paint: '#1f9d42', spin: [0.3, 0.55] }),
    cues: [[22, 'hit', 1.1, 2.8, true], [22, 'shake', 0.18], [22, 'sound', 'big'], [23, 'card', 'COCK-A-DOODLE-DOO!', '#1f9d42']] },
  { len: 36, sky: 'heavens', rise: [0.45, 0.02], ease: 'in', eye: [2.6, 3.0, 6.0], eye2: [2.0, 1.2, 5.6], look: [1.1, 2.6, 0], look2: [1.2, 0.6, 0],
    a: p([1.0, 2.7, 0], 'jump', [10, 30], { to: [0, 1.0, 0.4] }), v: p([1.1, 2.0, 0], 'airHit', [30, 52], { to: [1.3, 0, 0], face: OUCH, spin: [0.55, 1.3] }),
    cues: [[32, 'dust', 1.3, 34], [32, 'ring', 1.3, 0.05, '#bff7c8', 2.8], [32, 'shake', 0.18], [32, 'sound', 'big']] },
  curtain(42, 'dream', 'idle', [0, 42], { face: { smile: 1 }, at: [-0.15, -0.25, 0.5] }),
];

const secondStar: Shot[] = [
  opening('stars', '#4fe06a', { len: 52, a: p([0, 0, 0], 'superIntro', [62, 76], { yaw: -0.5, face: { smile: 1 } }), cuts: [{ kind: 'star', at: [0.5, 1.9, -0.4], to: [1.3, 2.3, -0.4], size: [0.05, 0.45], rot: [0, 4] }] }),
  ...flurry(60, ['6S', '5H', '2H'], 11, 'heavens'),
  // grab him by the collar and go
  { len: 58, sky: 'heavens', rise: [0, 0.55], speed: 0.8, ease: 'in', cuts: clouds(0.9, 2.2, 7.5, 9), eye: [2.6, 0.4, 4.6], eye2: [2.2, 3.0, 5.0], look: [0.9, 1.0, 0], look2: [0.9, 6.0, 0], roll: [0, 0.2],
    a: p([0.55, 0, 0], 'throw', [0, 20], { to: [0.55, 6.0, 0] }), v: p([0.95, 0, 0], 'airHit', [4, 16], { to: [0.95, 5.6, 0], face: { wide: 1, open: 1 } }),
    cues: [[0, 'dust', 0.9, 30], [0, 'sound', 'big'], [6, 'word', 'UP WE GO!', 0.9, 2.6, '#4fe06a']] },
  { len: 84, sky: 'heavens', rise: [0.62, 0.86], ease: 'io', eye: [-1.0, 1.6, 8.2], eye2: [2.6, 1.4, 7.6], look: [0.8, 1.9, 0], look2: [1.2, 2.2, 0], roll: [0.1, -0.1],
    a: p([-2.2, 0.2, -0.3], 'run', [0, 84], { to: [3.0, 1.4, -0.3], arc: 1.0, spin: [-0.3, -0.7] }), v: p([-1.7, -0.2, -0.3], 'airHit', 20, { to: [3.5, 1.0, -0.3], arc: 1.0, spin: [-0.4, 0.3], face: OUCH }),
    cuts: [...circle('star', 10, [0.8, 2.0, -0.8], 2.6, 0.22), ...clouds(0.4, -0.4, 0.6, 6, 2)], cues: [[4, 'card', 'SECOND STAR...', '#2740a0'], [44, 'card', 'TO THE RIGHT!', '#1f9d42']] },
  { len: 60, sky: 'stars', speed: 0.3, eye: [1.0, 1.1, 4.0], eye2: [1.1, 1.2, 3.2], look: [1.0, 1.5, 0], roll: [-0.05, 0.05],
    a: p([0.4, 0.55, 0.1], 'taunt', [0, 60], { yaw: -0.5, face: { smile: 1, blink: 0.6 } }), v: p([1.55, 0.3, -0.2], 'airHit', 12, { spin: [0.3, 1.6], face: { wide: 1, open: 1 } }),
    cues: [[20, 'word', 'BYE!', 0.6, 2.4, '#4fe06a'], [40, 'sound', 'swing']] },
  // and let go
  { len: 70, sky: 'heavens', rise: [0.9, 0], speed: 1, ease: 'in', cuts: clouds(1.2, 0.8, 5.4, 8, 3), eye: [1.2, 6.0, 5.4], eye2: [1.2, 1.4, 6.0], look: [1.2, 5.2, 0], look2: [1.2, 0.8, 0], fov: [34, 30],
    a: p([-0.2, 4.6, -0.6], 'idle', [0, 60], { face: SMUG }), v: p([1.2, 4.4, 0], 'airHit', [20, 52], { to: [1.2, 0, 0], spin: [1.6, 11.02], face: { wide: 1, open: 1 } }),
    cues: [[68, 'flash', '#ffffff', 1], [68, 'shake', 0.2], [68, 'sound', 'big'], [68, 'dust', 1.2, 40]] },
  { len: 40, sky: 'white', eye: [1.4, 0.4, 4.0], look: [1.2, 0.9, 0], roll: 0.16,
    a: p([0.9, 2.8, 0.1], 'jH', [6, 18], { to: [1.15, 0.45, 0.1], paint: '#14070b' }), v: p([1.2, 0, 0], 'down', [0, 12], { paint: '#1f9d42' }),
    cues: [[22, 'hit', 1.2, 0.5, true], [22, 'ring', 1.2, 0.2, '#4fe06a', 3.4], [22, 'burst', 1.2, 0.5, '#bff7c8', 60], [22, 'shake', 0.24], [22, 'sound', 'big']] },
  curtain(56, 'heavens', 'idle', [0, 56], { face: { smile: 1 }, at: [-0.15, -0.25, 0.5] }),
];

// ====================================================================== Red Riding Hood
const theHunter: Shot[] = [
  // Three beats, few cuts. She calls him (a held close-up). Then ONE wide shot, panning steadily with him from
  // left to right: he rides in at full gallop behind her, time slows as the scythe goes up, it comes down once,
  // and he rides out at speed. (The shot is split where the blow lands only so the victim can change pose; the
  // camera carries straight on, so it reads as one take.) Last, her face: "GOOD BOY." The hooves follow the
  // ground he covers, so slowing him down never makes him slide.
  opening('blood', '#6e1420', {
    len: 90, speed: 0, eye2: [0.66, 1.5, 1.9], fov: [32, 29], roll: [-0.1, -0.05],
    a: p([0, 0, 0], 'superIntro', [10, 58], { yaw: -0.85, face: { angry: 0.6, smirk: 1 } }),
    cues: [[0, 'sound', 'super'], [4, 'flash', '#6e1420', 0.4], [8, 'title'], [62, 'sound', 'big'], [62, 'shake', 0.04], [78, 'shake', 0.05]],
  }),
  { len: 92, sky: 'blood', speed: 0.25, ease: 'lin', fov: [34, 34],
    eye: [-3.2, 1.25, 7.6], eye2: [0.38, 1.25, 7.6], look: [-2.6, 1.4, 0], look2: [0.47, 1.4, 0],
    a: p([0, 0, 0.6], 'idle', [0, 60], { face: { smirk: 1 } }), v: p([1.6, 0, 0], 'block', [0, 30], { face: { wide: 1, open: 1 } }),
    cameos: [
      { kind: 'hunter', at: [-5.5, 0, -0.15], to: [-0.3, 0, -0.15], rate: 0.5, from: 0, till: 60 },
      { kind: 'hunter', at: [-0.3, 0, -0.15], to: [0.43, 0, -0.15], rate: 0.3143, start: 11.14, from: 60, till: 92 },
    ],
    cues: [[6, 'shake', 0.05], [22, 'card', 'THE HUNTER', '#6e1420'], [40, 'shake', 0.05]] },
  { len: 88, sky: 'blood', speed: 0.3, ease: 'lin', fov: [34, 34],
    eye: [0.38, 1.25, 7.6], eye2: [3.8, 1.25, 7.6], look: [0.47, 1.4, 0], look2: [3.4, 1.4, 0],
    a: p([0, 0, 0.6], 'idle', [60, 110], { face: { smirk: 1 } }),
    v: p([1.6, 0, 0], 'airHit', [8, 52], { to: [4.2, 0, 0], arc: 1.4, spin: [0, 6.28], ease: 'out', face: OUCH }),
    cameos: [
      { kind: 'hunter', at: [0.43, 0, -0.15], to: [1.3, 0, -0.15], rate: 0.3143, start: 40, from: 0, till: 38 },
      { kind: 'hunter', at: [1.3, 0, -0.15], to: [6.5, 0, -0.15], rate: 1, start: 14, from: 38, till: 88 },
    ],
    cuts: [{ kind: 'slash', at: [1.6, 1.2, 0.6], size: [0.6, 3.2], rot: [0.5, 0.2], from: 0, front: true }],
    cues: [[0, 'hit', 1.6, 1.3, true], [0, 'shake', 0.18], [0, 'sound', 'big'], [3, 'card', 'REAPED!', '#c8202f'], [80, 'dust', 4.2, 30], [80, 'shake', 0.1]] },
  { len: 60, sky: 'forest', ease: 'io', eye: [0.5, 1.45, 2.1], eye2: [0.4, 1.5, 1.9], look: [0.02, 1.45, 0], roll: [0.06, 0.02], fov: [30, 28],
    a: p([0, 0, 0], 'superIntro', [44, 54], { yaw: -0.85, face: { angry: 0.5, smirk: 1 } }), v: p([3, 0, 0], 'idle', 0, { hide: true }),
    cues: [[12, 'word', 'GOOD BOY.', 0.55, 1.75, '#ff5a4a']] },
];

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

const sweetDreams: Shot[] = [
  opening('dream', '#8f7bff', { a: p([0, 0, 0], 'superIntro', [10, 50], { yaw: -0.85, face: { blink: 1, smile: 1 } }), cuts: [zs(0.35, 1.7)] }),
  { len: 58, sky: 'dream', speed: 0.4, ease: 'io', eye: [2.4, 0.7, 4.6], eye2: [1.2, 0.8, 4.4], look: [1.0, 1.2, 0], roll: -0.08,
    a: p([-0.3, 0, 0], 'super', [0, 56]), v: p([1.25, 0, 0], 'hit', [0, 20], { face: OUCH }),
    cameos: [0, 1, 2, 3, 4].map((i) => ({ kind: 'pillow' as const, key: `pillow${i}`, at: [1.0 + (i % 3) * 0.25, 4.2, (i % 2 ? 0.3 : -0.2)] as V3, to: [1.1 + (i % 3 - 1) * 0.6, 0.15, i % 2 ? 0.4 : -0.3] as V3, size: 1.8, spin: [0, 5] as [number, number], from: i * 8, till: i * 8 + 18 })),
    cues: [[18, 'hit', 1.1, 1.6, true], [26, 'hit', 1.3, 1.2, true], [34, 'hit', 1.0, 1.5, true], [42, 'hit', 1.4, 1.0, true], [50, 'hit', 1.2, 1.4, true]] },
  ...flurry(66, ['5H', '6S', '236S'], 12, 'dream'),
  { len: 44, sky: 'thorn', ease: 'io', eye: [1.5, 1.3, 3.2], eye2: [1.6, 1.0, 3.8], look: [1.2, 1.1, 0], look2: [1.2, 0.8, 0], roll: [0, -0.18],
    a: p([-0.2, 0, -0.2], 'taunt', [0, 40], { face: { blink: 1 } }), v: p([1.25, 0, 0], 'ko', [0, 22], { face: OUT, yaw: -0.5 }),
    cuts: [zs(1.25, 1.8, 8)], cues: [[6, 'word', 'so sleepy...', 1.3, 2.3, '#c9b8ff']] },
  { len: 34, sky: 'white', eye: [1.2, 1.4, 4.6], look: [1.25, 1.1, 0], roll: 0.14,
    a: p([0.6, 3.0, 0.1], 'jH', [6, 18], { to: [1.0, 0.8, 0.1], paint: '#14070b' }), v: p([1.3, 0, 0], 'down', [0, 10], { paint: '#5a3fd0' }),
    cameos: [{ kind: 'pillow', key: 'giant', at: [1.25, 5.0, 0], to: [1.25, 0.35, 0], size: 4.5, till: 20 }, { kind: 'pillow', key: 'giant', at: [1.25, 0.35, 0], size: 4.5, from: 21 }],
    cuts: feathers(1.25, 0.6, 14, 2.3, 20),
    cues: [[20, 'shake', 0.2], [20, 'sound', 'big'], [20, 'burst', 1.25, 0.7, '#ffffff', 60], [21, 'card', 'NIGHT NIGHT!', '#5a3fd0']] },
  curtain(28, 'dream', 'idle', [0, 28], { face: { blink: 1, smile: 1 }, yaw: -0.6 }),
];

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

export const SCRIPTS: Record<CharId, { super: Shot[]; ultra: Shot[] }> = {
  goldilocks: { super: porridgeStorm, ultra: justRight },
  snowwhite: { super: poisonedApple, ultra: glassCoffin },
  pan: { super: neverGrowUp, ultra: secondStar },
  redhood: { super: theHunter, ultra: bigTeeth },
  star: { super: sweetDreams, ultra: hundredYears },
};
