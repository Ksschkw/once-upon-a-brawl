// The three-bar ultimates of the five storybook fighters: a whole tale each, not a longer super. Written like supers.ts:
// times are frames from the start of the beat, places are metres from where the attacker stood (x toward the victim).
import type { Beat, Prop, V3 } from './reel';
import { clouds, debris, DOZY, fall, flung, grow, halo, handback, MAD, named, OUCH, OUT, SMUG, SURE, TAU, WIDE } from './scenekit';

// ====================================================================== Goldilocks: JUST RIGHT
// She broke into the bears' house, and now it is her house. The chair, Mama, Baby: wrong, wrong, wrong. Papa is just right.
const justRight: Beat[] = [
  { len: 126, sky: 'porridge', speed: 0.2,
    cam: [[30, 0, 0.6, 3.2, 0.1, 32, 0.1, 1.05], [62, 0.6, -0.3, 3.8, 0.2, 34, -0.08], [92, 0.9, 0.35, 4.7, 0.1, 36, 0.1], [125, 0.9, -0.1, 5, 0.4, 36, 0]],
    a: { m: [[0, 'taunt~pointing-gesture', 4], [54, 'taunt~pointing-gesture', 60], [58, '236S', 0], [76, '236S', 13], [100, '236S', 36], [106, 'walkF', 0]], p: [[76, 0.4, 0, 0, 16], [125, 0.8, 0, 0.2, 20]], face: SURE },
    v: { p: flung(76, 40, 0.95, 2.8, 1.1, 0.1), face: OUCH },
    hits: [[76, 1.2, true, 'SIT.']], cues: [...named('#ffb524'), [40, 'sound', 'swing'], [116, 'hit', 2.8, 0.6, true], [116, 'sound', 'big'], [116, 'shake', 0.16], [118, 'card', 'TOO HARD!', '#c4560f']],
    props: [{ k: 'chair', at: [2.8, 0, -0.15], size: 1.5, till: 117 }, ...debris('plank', '#a8642e', [2.8, 0.6, 0], 14, 4, 0.4, 116, 190)] },
  // Mama Bear, flat out, straight through the middle of the picture
  { len: 128, sky: 'cold', speed: 0.8,
    cam: [[26, 0.7, 0.6, 5.2, 0.1, 37, 0.1, 1.1], [62, 0.8, -0.35, 5.6, -0.1, 40, -0.12, 1.2], [100, 0.7, 0.3, 5.4, 0.3, 38, 0.06]],
    a: { m: [[0, 'walkF', 20], [20, 'taunt~stomping', 10], [100, 'taunt~stomping', 90], [104, 'run', 0]], p: [[22, 1.1, 0, 0.9, 22], [127, 2.2, 0, 0.5, 24]], face: SMUG },
    v: { m: [[0, 'down', 10], [24, 'getup', 2], [50, 'hitHeavy', 6], [62, 'airHit', 2], [122, 'down', 6]], p: flung(62, 60, 2.8, 4.6, 2.7), spin: [[122, TAU * 2, 60]], face: WIDE },
    cameos: [{ kind: 'mama', at: [-5.5, 0, -0.2], to: [11.4, 0, -0.2], size: 1.2 }], props: [...debris('ice', '', [2.8, 0.2, 0], 12, 4, 0.4, 62), ...debris('rock', '#cfe8f6', [2.8, 0.1, 0], 8, 3.4, 0.24, 62)],
    cues: [[22, 'card', 'TOO BIG!', '#1e5fae'], [40, 'shake', 0.06], [62, 'hit', 2.9, 1, true], [62, 'shake', 0.26], [62, 'sound', 'big'], [62, 'dust', 2.8, 40], [122, 'dust', 4.6, 24], [122, 'sound', 'heavy']] },
  // Baby rolls up to her feet like a ball: she addresses it, and drives him down the fairway
  { len: 138, sky: 'heavens', speed: 0.4,
    cam: [[30, 0.2, -0.5, 4.0, 0.2, 34, -0.1, 0.9], [66, 0.3, 0.35, 3.6, 0, 33, 0.1, 0.9], [92, 0.8, -0.2, 5.8, 0.1, 38, -0.06], [137, 0.6, 0.4, 5.6, 0.2, 37, 0.02]],
    a: { m: [[0, 'run', 24], [14, '236S', 0], [60, '236S', 8], [72, '236S', 13], [96, '236S', 38], [100, 'taunt~laughing', 10]], p: [[16, 2.6, 0, 0.1, 16]], face: SURE },
    v: { m: [[0, 'down', 14], [34, 'getup', 0], [64, 'getup', 22], [70, 'hitHeavy', 8], [90, 'airHit', 2], [130, 'down', 8]], p: flung(90, 40, 4.6, 6.6, 1.6), spin: [[130, TAU * 3, 40]], face: OUCH },
    cameos: [{ kind: 'baby', at: [-3, 0.42, 0.25], to: [3.1, 0.42, 0.25], spin: [0, -18], till: 72, ease: 'out' }, { kind: 'baby', at: [3.1, 0.42, 0.25], to: [4.5, 1.1, 0], spin: [0, -10], from: 72, till: 90 }, { kind: 'baby', at: [4.5, 1.1, 0], to: [8.5, 0.4, -2], arc: 1.6, spin: [0, -12], from: 90 }],
    cues: [[20, 'card', 'TOO SMALL!', '#1f7a42'], [64, 'sound', 'swing'], [72, 'sound', 'heavy'], [72, 'burst', 3.1, 0.5, '#dff4ff', 24], [72, 'word', 'FORE!', 3, 2, '#ffd23a'], [90, 'hit', 4.6, 1, true], [90, 'sound', 'big'], [90, 'shake', 0.16], [130, 'dust', 6.6, 24]] },
  // the light goes. Something stands up behind her, and goes on standing up
  { len: 128, sky: 'ink',
    cam: [[36, 0, -0.4, 3.6, -0.3, 34, -0.1, 1.3], [84, 0, 0.2, 5.6, -0.4, 40, 0.06, 1.9], [120, 0, 0.35, 4.6, -0.2, 38, 0.02, 1.8]],
    a: { m: [[0, 'taunt~laughing', 48], [50, 'taunt~laughing', 98], [60, 'taunt~taunt-gesture', 8], [127, 'taunt~taunt-gesture', 76]], p: [[40, 2.6, 0, 0.5, 30]], face: SURE }, v: { m: [[0, 'down', 18], [60, 'getup', 0], [90, 'getup', 22], [96, 'hitHeavy', 8]], face: WIDE },
    cameos: [{ kind: 'papa', key: 'huge', at: [2.2, -4, -1.4], to: [2.2, 0, -1.4], size: 1.75, clip: 'Chest_Pound_Taunt', rate: 1.4 }], props: debris('rock', '#5a3a24', [2.2, 0.1, -0.8], 12, 3, 0.4, 14),
    cues: [[14, 'shake', 0.12], [14, 'sound', 'big'], [46, 'shake', 0.08], [46, 'sound', 'heavy'], [64, 'card', 'BUT THIS ONE...', '#e8a00c'], [100, 'shake', 0.12], [100, 'sound', 'heavy']] },
  // on his back, spoon up like a lance: the camera gallops alongside
  { len: 132, sky: 'porridge', speed: 1, cut: 'a shock: from the bear rearing in the dark straight into the charge',
    cam: [[0, 0, -0.5, 4.2, -0.1, 36, -0.1, 1.2], [40, 0, 0.5, 5, 0.3, 38, 0.12, 1.0], [88, 0.3, -0.35, 5.6, 0, 39, -0.1], [131, 0.6, 0.1, 5.4, 0.1, 37, 0.05]],
    a: { m: [[0, '63214S', 18], [60, '63214S', 40], [131, '63214S', 54]], p: [[0, -1.4, 0.72, 0], [131, 5.6, 0.72, 0, 130]], face: MAD }, v: { m: [[0, 'hitHeavy', 10], [50, 'walkB', 0], [110, 'hitHeavy', 6]], p: [[0, 6.2, 0, 0], [110, 6.7, 0, 0, 60]], spin: [[0, 0, 1]], face: WIDE },
    cameos: [{ kind: 'papa', key: 'ride', at: [-1.95, 0, -0.15], to: [5.05, 0, -0.15], size: 1.2, ease: 'io' }],
    cues: [[0, 'flash', '#fff0b0', 0.9], [0, 'sound', 'super'], [24, 'dust', -0.8, 18], [50, 'dust', 0.6, 18], [50, 'sound', 'heavy'], [76, 'dust', 2.4, 20], [76, 'sound', 'heavy'], [100, 'dust', 4, 24], [100, 'sound', 'heavy']] },
  { len: 32, quick: true, sky: 'white', cam: [[8, 0.6, -0.15, 5, -0.2, 37, 0.1], [31, 0.7, 0.15, 5.4, 0, 38, -0.02]],
    a: { m: [[0, '63214S', 55], [31, '63214S', 60]], p: [[30, 6.2, 1.6, 0, 26]], paint: '#14070b' }, v: { p: [[31, 7.2, 2.2, 0, 27]], paint: '#c8202f' },
    cameos: [{ kind: 'papa', key: 'ride', at: [5.05, 0, -0.15], to: [5.7, 0, -0.15], size: 1.2 }], hits: [[4, 1.1, true]], cues: [[4, 'ring', 6.7, 1.1, '#14070b', 4]] },
  // she vaults off him over the top of them, and the spoon comes down
  { len: 124, sky: 'gold', speed: 0.6,
    cam: [[20, 0.5, 0.4, 5, -0.3, 38, 0.12], [48, 0.5, -0.3, 5.6, 0.5, 38, -0.1], [84, 0.7, 0.3, 4.6, 0.4, 35, 0.06], [123, 0.4, -0.4, 3.8, 0, 33, -0.06]],
    a: { m: [[0, 'jump', 2], [20, 'jH~mutant-jump-attack', 0], [42, 'jH~mutant-jump-attack', 10], [62, 'jH~mutant-jump-attack', 24], [66, 'land', 0], [74, 'win~cheering', 10]], p: [[24, 6.5, 3.4, 0, 24], [42, 6.6, 2.8, 0, 16], [62, 6.3, 0, 0, 18]], size: [[30, 1.3, 20], [90, 1, 24]], face: MAD },
    v: { p: [[30, 7.3, 2.8, 0, 30], [62, 7.4, 0.1, 0, 20]], spin: [[62, TAU * 4, 60]], face: WIDE },
    hits: [[42, 1.0, true]], cues: [[62, 'hit', 7.4, 0.5, true], [62, 'sound', 'big'], [62, 'shake', 0.28], [62, 'ring', 7.4, 0.05, '#fff0b0', 5], [62, 'dust', 7.4, 50], [64, 'card', 'JUST RIGHT!!', '#e8323c'], [108, 'sound', 'swing']], props: [...debris('shard', '#f0b860', [7.4, 0.2, 0], 18, 4.6, 0.5, 62), ...debris('star', '#fff0a8', [7.4, 0.4, 0], 10, 4, 0.24, 62)] },
  // and the dishes: she bats them back out of the house
  { len: 124, sky: 'porridge', speed: 0.4, cut: 'a shock: out of the crater to the kitchen door, the bat already swinging',
    cam: [[0, 0.5, 0.6, 4.4, 0, 35, 0.12, 1.15], [44, 0.5, -0.4, 4.3, 0.1, 34, -0.1, 1.2], [98, 0.5, 0.2, 4.8, 0, 33, 0.04, 0.9]],
    a: { m: [[0, '2S', 0], [10, '2S', 5], [30, '2S', 24], [34, '5H', 0], [52, '5H', 11], [72, '5H', 31], [78, '2H', 0], [100, '2H', 6], [108, '2H', 10]], p: [[0, 0, 0, 0]], face: SURE },
    v: { p: [[0, 1.0, 0.1, 0], [30, 1.1, 0.8, 0, 20], [52, 0.95, 0.3, 0, 20], [72, 1.6, 0.6, 0, 20], [104, 0.95, 0.1, 0, 28], handback(123, 15)], spin: [[0, 0, 1], [52, TAU, 42], [104, TAU * 2, 50]], face: OUCH },
    hits: [[10, 0.7, false], [52, 1.0, true, 'OUT!'], [108, 0.9, true]], cues: [[0, 'flash', '#fff0c0', 0.6], [70, 'card', 'MY HOUSE.', '#c4560f'], [84, 'sound', 'swing']], props: [...debris('drop', '#f3dca4', [1, 1, 0], 12, 3.6, 0.16, 52), ...debris('shard', '#c4713a', [1, 1, 0], 10, 3.6, 0.24, 108)] },
];

// ====================================================================== Snow White: GLASS COFFIN
// She gives you the funeral first and the fight second: frozen where you stand, shut in glass, the mourners let loose on it,
// and then she comes in after you. A kiss was never coming.
const CASE = 1.5;
const coffin = (more: Partial<Prop> = {}): Prop => ({ k: 'coffin', at: [CASE, 0, 0], size: 2.7, ...more });
const glassCoffin: Beat[] = [
  { len: 130, sky: 'frost',
    cam: [[34, 0, -0.6, 2.8, 0, 31, -0.1, 1.15], [72, 0.2, 0.4, 3.0, 0.3, 32, 0.1, 1.15], [104, 0.9, -0.1, 3.8, 0, 34, -0.05, 1.1]],
    a: { m: [[0, 'superIntro', 2], [50, 'superIntro', 46], [58, '236S~two-hand-spell-casting', 0], [80, '236S~two-hand-spell-casting', 16], [110, '236S~two-hand-spell-casting', 34]], face: SMUG },
    v: { m: [[0, 'hitHeavy', 6], [60, 'hitHeavy', 30], [80, 'hitHeavy', 3], [129, 'hitHeavy', 14]], p: [[100, CASE, 0, 0, 20]], face: WIDE },
    hits: [[80, 1.2, true]], cues: [...named('#49c6f2'), [44, 'sound', 'heavy'], [44, 'shake', 0.06], [80, 'burst', 1.2, 1.1, '#dff8ff', 50], [80, 'ring', 1.2, 1.1, '#bfeeff', 3], [82, 'word', 'FREEZE.', 1.4, 2.2, '#bfeeff']],
    props: [...grow('ice', '', [[-0.9, -0.8, 1.5, -0.2], [0.5, -0.9, 1.2, 0.1], [1.9, -1, 1.9, 0.2], [2.6, -0.7, 1.3, 0.3], [-1.6, -1.2, 2.2, -0.2]], 30), ...grow('ice', '#dff4ff', [[1.2, -0.45, 0.7, -0.3], [1.8, -0.4, 0.8, 0.3], [2.0, 0.35, 0.45, 0.4]], 82)] },
  // it comes down out of the sky, and shuts round them
  { len: 132, sky: 'cold',
    cam: [[26, 1, 0.4, 4.2, -0.5, 37, 0.1, 1.5], [52, 1, 0.1, 5, 0.1, 38, -0.04, 1.2], [94, 1, -0.6, 3.6, 0.2, 33, -0.08, 1.2], [131, 0.8, 0.2, 4.2, 0.1, 34, 0.04, 1.1]],
    a: { m: [[0, '236S~two-hand-spell-casting', 42], [12, 'walkF', 0], [84, 'walkF', 72], [88, 'super~blow-a-kiss', 4], [131, 'super~blow-a-kiss', 46]], p: [[80, 0.15, 0, 0.5, 60]], yaw: [[80, 0.2, 40]], face: SMUG },
    v: { m: [[0, 'hitHeavy', 14], [131, 'hitHeavy', 16]], paint: '#a9dcf5' },
    props: [coffin({ at: [CASE, 9, 0], to: [CASE, 0, 0], from: 8, till: 49, ease: 'in' }), coffin({ from: 42, at: [CASE, 0, 0], till: 260 }), ...debris('shard', '#ffffff', [CASE, 0.1, 0], 14, 3.6, 0.28, 49), ...fall('feather', '#e8f8ff', 1, 3, 12, 0.2, 20, 130)],
    cues: [[10, 'sound', 'swing'], [49, 'sound', 'big'], [49, 'shake', 0.24], [49, 'dust', CASE, 50], [49, 'ring', CASE, 0.05, '#bfeeff', 4], [66, 'card', 'HERE LIES YOU.', '#1e5fae'], [112, 'word', 'mwah', 0.5, 2.1, '#ff9ab0']] },
  // the mourners: small men with nothing to lose, one after another, while the camera wheels round the glass
  { len: 140, sky: 'night', speed: 0.2,
    cam: [[30, 1, 0.75, 5, 0.5, 36, 0.12, 1.1], [72, 1, -0.5, 4.6, 0.1, 36, -0.12, 1.1], [110, 1, 0.5, 4.8, 0.7, 36, 0.1, 1.0], [139, 0.7, 0, 4.2, 0, 34, 0]],
    a: { m: [[0, 'taunt~angry-point', 6], [80, 'taunt~angry-point', 84], [88, 'walkF', 0]], p: [[26, -0.35, 0, -0.9, 24], [136, 0.35, 0, 0, 40]], yaw: [[40, 0, 30]], face: MAD }, v: { m: [[0, 'hitHeavy', 16], [139, 'hitHeavy', 14]], paint: '#a9dcf5' },
    cameos: [[-2.4, 3.6, 0.75, 2], [5.4, -0.6, 0.7, 28], [-2.2, 3.4, 0.6, 54], [5.2, -0.4, 0.75, 78]].map(([x0, x1, z, from], i) =>
      ({ kind: 'miner' as const, key: `mourner${i}`, at: [x0!, 0, z!] as V3, to: [x1!, 0, z!] as V3, arc: 0.9, clip: 'Basic_Jump', rate: 1.2, face: (x0! < x1! ? 1 : -1) as 1 | -1, from, till: from! + 52 })),
    props: [coffin(), ...grow('grave', '', [[-1.4, -1.6, 1.3], [3.8, -1.4, 1.5], [4.9, -1.9, 1.2]], 4), ...[28, 54, 80, 104].flatMap((t, i) => debris('shard', '#e8faff', [CASE + (i % 2 ? 0.5 : -0.5), 1.2 + i * 0.15, 0.5], 6, 2.6, 0.2, t, t + 50))],
    cues: [[6, 'card', 'SEVEN LITTLE REASONS', '#1e5fae'], ...[28, 54, 80, 104].flatMap((t, i): Beat['cues'] & object => [[t, 'hit', CASE + (i % 2 ? 0.4 : -0.4), 1 + i * 0.12, i === 3], [t, 'sound', 'heavy'], [t, 'shake', 0.06 + i * 0.02]])] },
  // everything stops. Two taps to find the weak place, and the fist goes back, and the camera with it
  { len: 128, sky: 'ink',
    cam: [[28, 0.6, -0.5, 3.4, 0.1, 32, -0.1, 1.25], [64, 0.9, 0.3, 2.8, 0, 30, 0.08, 1.35], [112, 0.1, -0.3, 2.9, -0.1, 31, -0.12, 1.25]],
    a: { m: [[0, 'walkF', 50], [14, '236S~punch-to-elbow-combo', 2], [24, '236S~punch-to-elbow-combo', 8], [38, '236S~punch-to-elbow-combo', 20], [58, '236S~punch-to-elbow-combo', 33], [72, '6S', 0], [127, '6S', 13]], p: [[20, 0.4, 0, 0, 14]], face: MAD }, v: { m: [[0, 'hitHeavy', 14], [127, 'hitHeavy', 12]], paint: '#a9dcf5' },
    props: [coffin(), ...debris('shard', '#e8faff', [1, 1.35, 0.4], 6, 2, 0.14, 24, 90), ...debris('shard', '#e8faff', [1, 1.3, 0.4], 8, 2.4, 0.18, 38, 100), ...debris('shard', '#e8faff', [1, 1.4, 0.4], 10, 2.6, 0.2, 58, 120)],
    hits: [[24, 1.35, false, 'tink'], [38, 1.3, false, 'TINK'], [58, 1.4, false, 'CRACK']], cues: [[76, 'card', 'NO KISS IS COMING.', '#2a6fc0'], [100, 'shake', 0.05], [118, 'shake', 0.09], [120, 'sound', 'swing']] },
  // the glove through the lid
  { len: 34, quick: true, sky: 'white', cam: [[8, 0.7, -0.1, 4.2, -0.2, 37, 0.12], [33, 0.8, 0.2, 5.2, 0.1, 37, -0.02]],
    a: { m: [[0, '6S', 13], [4, '6S', 15], [33, '6S', 24]], p: [[4, 0.6, 0, 0, 4]], paint: '#14070b' }, v: { m: [[0, 'hitHeavy', 2], [5, 'airHit', 2]], p: [[34, 2.5, 1.4, 0, 30]], paint: '#2a6fc0' },
    props: [coffin({ till: 5 }), ...debris('shard', '#9fdcff', [CASE, 1.3, 0], 34, 5.4, 0.6, 4, 150), ...debris('plank', '#e0b040', [CASE, 1.2, 0], 10, 4.8, 0.5, 4, 150)], hits: [[4, 1.3, true]], cues: [[4, 'shake', 0.28], [4, 'ring', CASE, 1.2, '#14070b', 4]] },
  // the glass still hanging in the air, and her through the middle of it
  { len: 128, sky: 'frost', speed: 0.5,
    cam: [[22, 0.7, 0.55, 4.6, -0.2, 37, 0.12], [50, 0.7, -0.4, 4.2, 0.5, 35, -0.12], [84, 0.8, 0.3, 4, 0.1, 34, 0.08, 1.1], [127, 0.5, -0.4, 3.6, 0.1, 33, -0.04, 1.1]],
    a: { m: [[0, 'jump', 2], [24, '22H', 0], [34, '22H', 10], [48, 'jH', 0], [58, 'jH', 8], [78, 'land', 0], [86, 'walkF', 0]], p: [[34, 2.1, 1.6, 0, 30], [58, 2.5, 2.2, 0, 18], [78, 2.0, 0, 0, 20], [127, 1.3, 0, 0, 36]], face: MAD },
    v: { p: [[32, 3.0, 1.9, 0, 32], [56, 3.2, 2.6, 0, 22], [78, 3.1, 0.1, 0, 20]], spin: [[78, TAU * 2, 76]], m: [[0, 'airHit', 10], [34, 'airHit', 2], [58, 'airHit', 2], [78, 'down', 8]], face: OUCH },
    hits: [[34, 1.0, true, 'SMASH!'], [58, 0.9, true]], cues: [[0, 'flash', '#dff8ff', 0.9], [78, 'sound', 'big'], [78, 'shake', 0.2], [78, 'dust', 3.1, 40], [96, 'card', 'SUCH A LOVELY SERVICE.', '#1e5fae']], props: [{ k: 'grave', at: [3.3, -1.6, -0.7], to: [3.3, 0, -0.7], size: 1.5, from: 80 }, ...debris('ice', '', [3.1, 0.2, 0], 12, 3.6, 0.4, 78)] },
  // up by the collar, and a forehead where the kiss would have gone
  { len: 132, sky: 'cold', speed: 0.2,
    cam: [[38, 0.5, 0.5, 3.2, 0.1, 32, 0.1, 1.1], [80, 0.6, -0.3, 2.6, 0, 30, -0.1, 1.25], [112, 0.5, 0.1, 4.4, 0.1, 33, 0.04, 0.9]],
    a: { m: [[0, 'throw', 0], [30, 'throw', 8], [84, 'throw', 11], [94, 'throw~headbutt', 0], [114, 'throw~headbutt', 8]], p: [[50, 0, 0, 0, 46]], face: SMUG },
    v: { m: [[0, 'down', 30], [10, 'airHit', 40], [90, 'airHit', 50], [114, 'airHit', 2]], p: [[50, 0.95, 0.1, 0, 44], [96, 0.75, 0.2, 0, 40], handback(131, 16)], spin: [[50, TAU * 2, 40]], face: OUT },
    hits: [[114, 1.3, true, 'GOODNIGHT!']], cues: [[14, 'sound', 'swing'], [44, 'sound', 'hit'], [60, 'card', 'SLEEP TIGHT.', '#1e5fae'], [114, 'burst', 0.9, 1.5, '#dff8ff', 60]], props: [...debris('shard', '#e8faff', [0.9, 1.5, 0], 16, 3.8, 0.26, 114), ...fall('feather', '#e8f8ff', 0.6, 3, 14, 0.2, 1, 131)] },
];

// ====================================================================== Peter Pan: SECOND STAR TO THE RIGHT
// He takes you on the flight you were promised: dust, the rooftops, the star itself. Then he kicks you through it, because
// somebody has to come back down.
const secondStar: Beat[] = [
  { len: 126, sky: 'night',
    cam: [[34, 0, -0.5, 3.0, 0.2, 32, -0.1, 1.3], [74, 0.3, 0.4, 3.2, -0.1, 32, 0.1, 1.3], [104, 0.6, -0.1, 4.4, -0.3, 36, 0]],
    a: { m: [[0, 'taunt~being-cocky', 6], [76, 'taunt~being-cocky', 82], [86, 'throw', 0], [100, 'throw', 8], [125, 'throw', 12]], p: [[60, 0.1, 0.35, 0, 50], [100, 0.3, 0.1, 0, 14], [125, 0.7, 0.9, 0, 18]], face: SMUG },
    v: { m: [[0, 'hitHeavy', 6], [60, 'airHit', 20], [100, 'airHit', 2]], p: [[90, 1.2, 0.4, 0, 60], [125, 1.1, 0.6, 0, 18]], face: WIDE },
    cameos: [{ kind: 'pixie', at: [-1.2, 2.3, 0.4], to: [2.6, 2.0, 0.2], arc: 0.4, clip: 'mage_soell_cast', rate: 1 }], props: [...fall('star', '#fff6a0', 0.9, 2.3, 16, 0.13, 16, 125), ...halo('star', '#fff6a0', 'v', 0.9, 5, 0.6, 0.12, 50, 120)],
    hits: [[100, 1.2, false, 'UP WE GO!']], cues: [...named('#4fe06a'), [44, 'card', 'THINK HAPPY THOUGHTS', '#2740a0']] },
  // flat out for the sky with them in tow, a barrel roll round each cloud
  { len: 140, sky: 'heavens', speed: 1,
    cam: [[30, 0.4, -0.7, 4.6, 0.8, 38, -0.16], [70, 0.4, 0.5, 4.2, -0.4, 37, 0.16], [106, 0.5, -0.4, 4.8, 0.5, 38, -0.14], [139, 0.5, 0.2, 4.8, -0.2, 36, 0.04]],
    a: { m: [[0, '6S', 6], [20, '6S', 10], [120, '6S', 14], [130, 'jump~stylish-flip', 4]], p: [[44, 1.5, 3.0, 0.5, 44], [88, 1.2, 5.2, -0.4, 44], [136, 1.0, 7.0, 0, 46]], spin: [[20, -0.6, 18], [80, -0.6 - TAU, 34], [134, -TAU, 24]], face: MAD },
    v: { m: [[0, 'airHit', 12], [139, 'airHit', 50]], p: [[48, 0.9, 2.2, 0.3, 48], [92, 0.6, 4.4, -0.2, 44], [139, 2.0, 7.0, 0, 47]], spin: [[139, TAU, 120]], face: WIDE },
    props: [...clouds(1, 4.2, 10.5, 16, 3), { k: 'bell', at: [3.4, 3.4, -2.4], size: 1.4, turn: [0, 0, 0.5] }], cues: [[2, 'sound', 'super'], [46, 'sound', 'swing'], [46, 'word', 'LOOK! NO STRINGS!', 1.4, 4.4, '#bfe4ff'], [88, 'sound', 'swing'], [92, 'word', "DON'T LOOK DOWN", 1.4, 6.6, '#bfe4ff']] },
  // the star. It is enormous. A somersault, and his heel sends them into it
  { len: 134, sky: 'stars', speed: 0.2,
    cam: [[40, 0.6, 0.6, 5, 0.3, 35, 0.1, 1.3], [84, 0.7, -0.3, 6, -0.2, 38, -0.08, 1.4], [116, 0.8, 0.1, 5, 0.1, 37, 0.06, 1.1]],
    a: { m: [[0, 'jump~stylish-flip', 14], [20, 'win~rallying', 10], [86, 'win~rallying', 76], [92, '2S~spin-flip-kick', 8], [112, '2S~spin-flip-kick', 26], [133, '2S~spin-flip-kick', 38]], p: [[80, 1.1, 7.2, 0.1, 70], [112, 1.7, 7.0, 0, 18]], face: SMUG },
    v: { p: [[80, 2.4, 7.2, 0, 70], [133, 3.8, 7.6, -0.2, 21]], spin: [[90, TAU, 10], [133, TAU * 3, 22]], face: WIDE, m: [[0, 'airHit', 44], [112, 'airHit', 2]] },
    props: [{ k: 'star', at: [4.2, 8.6, -2.8], size: 0.4, size2: 5.6, turn: [0, 0, 0.5], ease: 'io' }, ...halo('star', '#fff6c0', 'v', 1, 6, 1, 0.16, 10, 110)], hits: [[112, 1.0, true, 'IN YOU GO!']],
    cues: [[12, 'card', 'SECOND STAR...', '#2740a0'], [66, 'card', '...TO THE RIGHT!', '#1f9d42'], [66, 'sound', 'super']] },
  // it goes off like a firework, and he is all over them in the light of it: left, right, over the top
  { len: 132, sky: 'gold', speed: 0.7,
    cam: [[18, 0.6, -0.6, 4.4, -0.3, 37, -0.14], [48, 0.6, 0.6, 4.0, 0.3, 35, 0.14], [86, 0.6, -0.5, 4.4, -0.4, 37, -0.1], [131, 0.4, 0.3, 4.6, 0.4, 35, 0.06]],
    a: { m: [[0, '236S', 2], [16, '236S', 10], [26, '236S', 14], [40, '236S', 21], [54, '236S', 34], [58, '5H~stable-sword-inward-slash', 2], [70, '5H~stable-sword-inward-slash', 11], [82, '22H', 0], [96, '22H', 19], [116, '22H', 28]], p: [[16, 3.0, 7.5, 0, 16], [40, 3.4, 7.6, 0, 20], [56, 5.2, 7.7, 0.3, 12], [94, 4.7, 8.0, 0, 18]], yaw: [[56, Math.PI, 10], [130, TAU, 24]], face: MAD },
    v: { p: [[14, 4.0, 7.6, 0, 14], [38, 4.2, 7.7, 0, 12], [66, 4.2, 7.8, 0, 24], [92, 3.7, 8.2, 0, 22], [131, 3.2, 9.4, 0, 35]], spin: [[131, TAU * 5, 34]], face: OUCH },
    hits: [[16, 1.0, false, 'LEFT!'], [26, 0.9, false], [40, 1.1, false, 'RIGHT!'], [70, 1.1, false], [96, 0.8, true, 'OVER THE TOP!']], cues: [[0, 'flash', '#fff6c0', 0.9], [0, 'burst', 4, 8.2, '#fff6a0', 90], [0, 'sound', 'big']], props: [...debris('star', '#ffd84a', [4.2, 8.6, -0.8], 26, 5, 0.5, 1), ...halo('star', '#fff6c0', 'a', 1, 5, 0.9, 0.16, 50, 120)] },
  // he climbs, turns over, and the light goes behind him
  { len: 122, sky: 'ink',
    cam: [[34, 0.45, -0.3, 5.0, -0.5, 35, -0.1, 1.1], [78, 0.4, 0.35, 4.4, -0.4, 35, 0.1, 1.1], [114, 0.5, 0.0, 4.4, 0.2, 35, 0]],
    a: { m: [[0, 'jump~stylish-flip', 6], [30, 'jump~stylish-flip', 34], [34, 'taunt~cocky-head-turn', 10], [98, 'taunt~cocky-head-turn', 74], [104, 'jH', 0], [121, 'jH', 5]], p: [[40, 2.4, 10.4, 0, 40], [121, 2.6, 10.2, 0, 22]], face: SMUG },
    v: { m: [[0, 'airHit', 20], [121, 'airHit', 52]], p: [[60, 3.5, 9.5, 0, 60]], spin: [[60, TAU * 5.5, 50], [121, TAU * 6, 60]], face: WIDE },
    props: [{ k: 'star', at: [2.5, 11.6, -2.2], size: 0.2, size2: 3.4, turn: [0, 0, 1], from: 20 }, ...halo('star', '#ffd84a', 'v', 1, 5, 0.7, 0.16, 10, 118)], cues: [[22, 'sound', 'super'], [44, 'card', 'AND STRAIGHT ON...', '#e8a00c'], [86, 'card', '...TILL MORNING.', '#1f9d42'], [112, 'sound', 'swing']] },
  { len: 32, quick: true, sky: 'white', cam: [[8, 0.5, 0.15, 5.2, 0.1, 38, -0.1], [31, 0.55, -0.1, 7, 0.4, 40, 0.04]],
    a: { m: [[0, 'jH', 5], [4, 'jH', 7], [31, 'jH', 22]], paint: '#14070b' }, v: { p: [[32, 3.6, 7.0, 0, 28]], paint: '#1f9d42' }, hits: [[4, 0.9, true]], cues: [[4, 'ring', 3.5, 10.4, '#14070b', 4], [4, 'shake', 0.26]] },
  // a falling star with somebody in it. He races them down, and wins
  { len: 138, sky: 'heavens', speed: 1,
    cam: [[26, 0.7, 0.6, 5, 0.8, 40, 0.16], [64, 0.6, -0.5, 4.6, 0.3, 39, -0.16], [100, 0.5, 0.2, 5.4, 0.4, 38, 0.06]],
    a: { m: [[0, 'fall', 4], [20, '6S', 8], [74, '6S', 12], [84, 'land', 0], [92, '2H~flip-kick-2', 0], [114, '2H~flip-kick-2', 5], [122, '2H~flip-kick-2', 9]], p: [[84, 0, 0, 0, 84]], spin: [[24, 2.4, 20], [80, 0, 18]], face: SURE },
    v: { m: [[0, 'airHit', 16], [96, 'airHit', 46], [122, 'airHit', 2]], p: [[96, 0.95, 0.1, 0, 96], handback(137, 15)], spin: [[96, TAU * 10, 94]], face: WIDE },
    props: [...clouds(1.6, 3.8, 10, 12, 5), ...halo('star', '#ffd84a', 'v', 0.9, 8, 0.7, 0.2, 1, 94), ...debris('star', '#ffd84a', [0.95, 0.3, 0], 18, 4.8, 0.3, 96), ...debris('rock', '#6a8a4a', [0.95, 0.1, 0], 14, 4.4, 0.28, 96)], hits: [[122, 0.9, true]],
    cues: [[34, 'sound', 'swing'], [66, 'sound', 'swing'], [66, 'word', 'RACE YOU!', 1.4, 5, '#4fe06a'], [96, 'hit', 0.95, 0.4, true], [96, 'shake', 0.3], [96, 'sound', 'big'], [96, 'ring', 0.95, 0.05, '#fff6a0', 5], [96, 'dust', 0.95, 50], [98, 'card', 'GOOD MORNING!', '#1f9d42']] },
];

// ====================================================================== Red Riding Hood: WHAT BIG TEETH
// Grandmother's questions, asked by the one with the axe, and answered by the thing that has been following both of you.
const whatBigTeeth: Beat[] = [
  { len: 128, sky: 'forest',
    cam: [[34, 0, 0.6, 2.8, 0.1, 31, 0.1, 1.2], [72, 0.4, -0.4, 3.4, 0.2, 33, -0.1, 1.2], [100, 0.8, 0.2, 4.4, 0, 36, 0.06, 1.2]],
    a: { m: [[0, 'superIntro', 2], [52, 'superIntro', 54], [56, 'walkF', 0], [84, '5S', 0], [94, '5S', 8], [116, '5S', 28]], p: [[94, 0.35, 0, 0, 34]], face: MAD },
    v: { p: flung(94, 46, 0.95, 2.8, 1.2), face: OUCH }, hits: [[94, 1.3, true]],
    props: [{ k: 'lantern', at: [0.2, 1.1, 0.4], to: [0.5, 0.2, 0.7], size: 0.4, from: 20, till: 190 }, ...[-0.45, 0.45].map((d): Prop => ({ k: 'drop', tint: '#ffd23a', at: [3.6 + d, 3.2, -2.6], size: 0.02, size2: 0.34, from: 44, till: 128 })), ...fall('leaf', '#8a3a2c', 1, 3, 12, 0.24, 8, 126)],
    cues: [...named('#e8323c'), [48, 'card', 'WHAT BIG EYES...', '#b0101f'], [48, 'shake', 0.05]] },
  // the whole head comes out from between the trees behind them, and goes on coming
  { len: 142, sky: 'ink', speed: 0.2,
    cam: [[32, 0.9, 0.4, 4.2, -0.3, 36, 0.1, 1.5], [74, 0.8, -0.3, 5.4, -0.3, 39, -0.08, 1.7], [112, 0.8, 0.2, 4.6, 0, 36, 0.06, 1.2]],
    a: { m: [[0, 'taunt~taunt-3', 10], [50, 'taunt~taunt-3', 60], [56, 'run', 0], [80, '6S', 0], [98, '6S', 14], [120, '6S', 34]], p: [[94, 2.0, 0, 0, 36]], face: MAD },
    v: { m: [[0, 'airHit', 24], [14, 'down', 4], [44, 'getup', 0], [70, 'getup', 22], [76, 'hitHeavy', 8], [98, 'airHit', 2]], p: [[129, 4.6, 0.9, 0, 31]], face: WIDE },
    props: [{ k: 'wolfhead', tint: 'shadow', at: [6.4, 1.6, -3.2], to: [5.0, 2.3, -2.2], size: 1.6, size2: 4.6, rot: [0, 2.6, 0], from: 6, till: 131, ease: 'io' }], hits: [[98, 1.1, true, 'GO AND SEE.']],
    cues: [[10, 'sound', 'heavy'], [10, 'shake', 0.08], [26, 'card', 'WHAT BIG EARS...', '#b0101f'], [60, 'shake', 0.1], [60, 'sound', 'heavy']] },
  // caught between the two halves of its mouth, and it is not a quick eater
  { len: 136, sky: 'blood', speed: 0.5,
    cam: [[24, 1, -0.5, 5.2, 0, 38, -0.12, 1.0], [52, 1, 0.2, 4.4, 0.1, 36, 0.1, 1.0], [86, 0.9, -0.3, 5, -0.2, 37, -0.1, 1.1], [135, 0.8, 0.3, 4.6, 0, 36, 0.06, 1]],
    a: { m: [[0, 'taunt~insult', 10], [80, 'taunt~insult', 90], [90, 'taunt~mutant-flexing-muscles', 20]], p: [[60, 2.8, 0, 0.5, 50]], face: SMUG },
    v: { m: [[0, 'airHit', 24], [46, 'airHit', 2], [78, 'airHit', 4], [108, 'airHit', 4]], p: [[30, 4.8, 0.9, 0, 30], [64, 4.7, 1.1, 0, 14], [94, 4.9, 0.9, 0, 14]], spin: [[90, TAU, 40]], face: WIDE },
    // the wolf's own head lunging in from the trees, three bites
    props: [[22, 52], [60, 78], [90, 108]].map(([from, till], i): Prop => ({ k: 'wolfhead', tint: 'shadow', at: [9.4, 2.9 + i * 0.3, -1.4], to: [6.1, 1.75, -0.75], size: 3 + i * 0.5, rot: [0, 2.75, [0.1, -0.14, 0.06][i]!], from, till: till! + (i === 2 ? 27 : 6), ease: 'in' })).concat(debris('shard', '#fbf4e2', [4.8, 1.2, 0], 10, 3, 0.2, 108)),
    cues: [[4, 'card', 'WHAT BIG TEETH...', '#14070b'], ...[52, 78, 108].flatMap((t, i): Beat['cues'] & object => [[t, 'hit', 4.8, 1.3, i === 2], [t, 'sound', i === 2 ? 'big' : 'heavy'], [t, 'shake', 0.14 + i * 0.05], [t + 1, 'word', ['CHOMP', 'CHOMP', 'GULP!'][i]!, 4.9, 3.2, '#ff5a3c']]), [112, 'card', 'ALL THE BETTER.', '#c8202f']] },
  { len: 32, quick: true, sky: 'white', cam: [[8, 0.6, 0.1, 5, -0.2, 38, -0.1], [31, 0.7, -0.15, 5.2, 0.1, 37, 0.03]],
    a: { m: [[0, '236S~back-flip-to-uppercut', 9], [5, '236S~back-flip-to-uppercut', 13], [31, '236S~back-flip-to-uppercut', 26]], p: [[5, 3.8, 0.3, 0, 5], [31, 4.1, 1.4, 0, 20]], paint: '#14070b' }, v: { p: [[31, 5.1, 2.4, 0, 26]], paint: '#c8202f' },
    hits: [[5, 0.9, true]], cues: [[5, 'ring', 4.8, 1.4, '#14070b', 4], [5, 'shake', 0.28]] },
  // she cuts them out of it herself, all the way up and all the way down
  { len: 146, sky: 'blood', speed: 0.8,
    cam: [[20, 0.5, -0.6, 4.6, -0.3, 37, -0.14], [52, 0.5, 0.5, 4.2, 0.4, 36, 0.14], [84, 0.6, -0.3, 5, 0.5, 37, -0.08], [133, 0.6, 0.3, 4.2, 0, 34, 0.04]],
    a: { m: [[0, '22H', 2], [12, '22H', 8], [26, '22H', 16], [42, 'jH', 0], [54, 'jH', 7], [72, 'land', 0], [80, '63214S', 0], [92, '63214S', 6], [112, '63214S', 22], [133, '63214S', 29]], p: [[12, 4.3, 1.9, 0, 12], [52, 4.6, 3.2, 0, 24], [72, 4.4, 0, 0, 18], [92, 4.6, 0, 0, 14]], face: MAD },
    v: { p: [[26, 5.4, 2.8, 0, 14], [52, 5.5, 3.5, 0, 24], [74, 5.6, 0.1, 0, 20], [100, 5.2, 1.5, 0, 14], [112, 5.6, 0, 0, 11]], spin: [[74, TAU * 3, 70]], face: OUCH },
    hits: [[12, 0.8, false, 'ONE.'], [26, 0.9, false, 'TWO.'], [54, 0.9, true, 'TIMBER.'], [112, 0.5, true]],
    props: [...[12, 26, 54].map((t, i): Prop => ({ k: 'claw', tint: '#ff5a3c', at: [5, 2.6 + i * 0.7, 0.4], size: 1.6, size2: 2.3, rot: [0, 0, i * 1.2], from: t, till: t + 22 })), ...debris('shard', '#4a424e', [5.4, 3.2, 0], 12, 4, 0.4, 54), ...debris('rock', '#4a1a20', [5.6, 0.1, 0], 16, 4.6, 0.32, 112, 190)],
    cues: [[74, 'sound', 'big'], [74, 'shake', 0.2], [74, 'dust', 5.6, 40], [112, 'ring', 5.6, 0.05, '#ff8a70', 4]] },
  // the wood again, quiet. The thing lies where it fell, and she has one question left
  { len: 136, sky: 'forest', speed: 0.2, cut: 'a shock: from the slam straight to the path, as if she had never left it',
    cam: [[0, 0.3, 0.5, 3.2, 0.2, 32, 0.08, 1.2], [44, 0.2, -0.4, 2.6, 0, 30, -0.08, 1.3], [96, 0.5, 0.2, 4.4, 0.1, 34, 0.06, 0.9]],
    a: { m: [[0, 'taunt~taunt-2', 20], [58, 'taunt~taunt-2', 78], [66, '2H', 0], [108, '2H', 6], [118, '2H', 10]], p: [[0, 0, 0, 0]], face: SMUG }, v: { m: [[0, 'down', 20], [20, 'getup', 0], [60, 'getup', 22], [68, 'hitHeavy', 8], [118, 'airHit', 2]], p: [[0, 1.5, 0, 0], [70, 0.95, 0, 0, 40], handback(135, 15)], spin: [[0, 0, 1]], face: OUT },
    props: [{ k: 'wolfhead', tint: 'shadow', at: [2.6, 0.7, -1.8], size: 2.6, rot: [0, 2.8, 1.1] }, ...fall('leaf', '#8a3a2c', 0.6, 3, 16, 0.26, 1, 135), { k: 'moon', at: [1, 6.2, -9], size: 3 }], hits: [[118, 0.9, true, 'NO.']],
    cues: [[0, 'flash', '#14070b', 0.6], [22, 'card', 'ANY MORE QUESTIONS?', '#b0101f'], [80, 'sound', 'swing'], [118, 'burst', 1, 1, '#ff8a70', 60]] },
];

// ====================================================================== Sleeping Beauty: HUNDRED-YEAR SLEEP
// You get the spindle, the briars and all hundred years of it. She only opens her eyes once, and that is the worst part.
const hundredYears: Beat[] = [
  { len: 128, sky: 'thorn',
    cam: [[36, 0, 0.5, 2.8, 0.1, 31, 0.1, 1.2], [70, 0.6, -0.4, 3.4, 0.1, 32, -0.1, 1.2], [104, 0.9, 0.2, 4.0, 0.2, 34, 0.04, 1.1]],
    a: { m: [[0, 'superIntro', 4], [44, 'superIntro', 40], [48, '5S', 0], [62, '5S', 9], [84, '5S', 28], [90, 'walkF', 0]], face: DOZY },
    v: { m: [[0, 'hitHeavy', 6], [66, 'hit', 2], [90, 'hitHeavy', 12], [127, 'hitHeavy', 30]], p: [[78, 1.4, 0, 0, 12]], face: WIDE },
    props: [{ k: 'spindle', at: [0.5, 1.6, 0.2], size: 0.7, size2: 1.4, rot: [0, 0, -1.2], from: 20, till: 62 }, { k: 'spindle', at: [0.5, 1.6, 0.2], to: [1.0, 1.1, 0.1], size: 1.4, rot: [0, 0, -1.57], from: 56, till: 70, ease: 'in' }, ...grow('thorn', '#2c2038', [[0.5, -1, 1.6, -0.2], [2.2, -0.9, 2.2, 0.2], [2.9, -1.2, 2.8, 0.3], [-0.8, -1.1, 2, -0.2]], 80), ...debris('heart', '#b48cff', [1.1, 1.1, 0], 8, 2.6, 0.18, 66)],
    cues: [...named('#8f7bff'), [40, 'card', 'A PRICK OF THE FINGER', '#4a2a8a'], [66, 'hit', 1.1, 1.1, true], [66, 'sound', 'heavy'], [66, 'shake', 0.12], [68, 'word', 'ow', 1.5, 2.1, '#c9b8ff'], [110, 'shake', 0.06]] },
  // the hands go round, the briars come up, and they are too tired to mind
  { len: 136, sky: 'night',
    cam: [[34, 1, -0.5, 4.2, -0.1, 35, -0.1, 1.4], [76, 1, 0.5, 5.2, 0.3, 37, 0.1, 1.6], [112, 1, -0.2, 4, 0.2, 34, -0.05, 1.4]],
    a: { m: [[0, 'walkF', 38], [30, 'taunt', 4], [100, 'taunt', 70], [110, 'walkF', 0]], p: [[30, 0.2, 0, 0.3, 30], [135, 0.7, 0.0, 0, 26]], face: DOZY },
    v: { m: [[0, 'hitHeavy', 30], [24, 'airHit', 20], [135, 'airHit', 52]], p: [[70, 1.8, 0.9, 0, 56]], spin: [[120, 0.4, 100]], face: DOZY },
    props: [{ k: 'clock', at: [1.9, 2.4, -2.6], size: 0.5, size2: 4.4, from: 4, till: 136 }, ...grow('thorn', '#2c2038', [[1.0, -0.5, 1.5, -0.3], [2.7, -0.5, 1.7, 0.3], [0.9, 0.35, 0.9, -0.4], [2.8, 0.4, 1.0, 0.4], [1.8, -0.7, 2.4, 0.1]], 40, 260, 10), ...halo('zzz', '#c9b8ff', 'v', 1.7, 4, 0.6, 0.24, 30, 130)],
    cues: [[6, 'sound', 'heavy'], [14, 'card', 'ONE YEAR...', '#4a2a8a'], [50, 'card', 'TEN YEARS...', '#4a2a8a'], [50, 'sound', 'heavy'], [92, 'card', 'A HUNDRED.', '#2a1a5a'], [92, 'sound', 'super'], [92, 'shake', 0.08]] },
  // she turns over in her sleep, and they are where she turns
  { len: 138, sky: 'thorn', speed: 0.4,
    cam: [[20, 0.6, 0.6, 4, 0.1, 36, 0.12], [52, 0.6, -0.5, 3.8, 0.4, 35, -0.12], [90, 0.7, 0.4, 4, 0, 35, 0.1], [137, 1, -0.1, 4.8, -0.4, 38, -0.02]],
    a: { m: [[0, '236S', 0], [18, '236S', 15], [36, '236S', 30], [40, 'jH', 0], [50, 'jH', 7], [66, 'jH', 20], [70, '6S', 0], [82, '6S', 7], [96, '6S', 18], [100, '2H', 1], [112, '2H', 10], [134, '2H', 28]], p: [[18, 1.2, 0, 0, 12], [50, 1.6, 0.5, 0, 10], [66, 1.7, 0, 0, 12], [82, 2.1, 0, 0, 12], [110, 2.4, 0, 0, 10]], face: DOZY },
    v: { p: [[40, 2.5, 0.2, 0, 22], [64, 2.7, 0, 0, 14], [96, 3.2, 0, 0, 14], [140, 3.4, 3.0, 0, 28]], spin: [[40, 0, 22], [140, TAU, 28]], face: OUCH },
    hits: [[18, 1.1, false, 'MINE.'], [50, 1.4, false, 'MY PILLOW.'], [82, 1.2, false, 'MMF.'], [112, 1.0, true, 'MOVE OVER!']], props: [...[18, 50, 82].flatMap((t, i) => debris('feather', '', [2 + i * 0.4, 1.3, 0], 7, 2.6, 0.28, t)), ...debris('thorn', '#2c2038', [2.2, 0.3, 0], 8, 3.4, 0.7, 18)] },
  // the part everybody knows: a heart comes down, very slowly. She has other ideas
  { len: 132, sky: 'dream',
    cam: [[40, 0.8, -0.4, 3.8, 0.2, 33, -0.08, 1.2], [80, 0.6, 0.3, 3.2, 0.1, 31, 0.08, 1.3], [112, 0.8, -0.2, 4.8, -0.1, 37, -0.04]],
    a: { m: [[0, '2H', 32], [8, 'walkF', 0], [82, 'walkF', 74], [90, '22H', 0], [108, '22H', 11], [130, '22H', 24]], p: [[84, 2.4, 0, 0, 70]], face: DOZY },
    v: { m: [[0, 'airHit', 16], [80, 'airHit', 50], [108, 'airHit', 2]], p: [[80, 3.3, 0.5, 0, 80], [131, 4.4, 2.6, 0, 23]], spin: [[60, TAU, 50], [131, TAU * 2.5, 23]], face: DOZY },
    props: [{ k: 'heart', tint: '#ff7a9a', at: [2.9, 5, 0.3], to: [2.9, 2.1, 0.3], size: 0.3, size2: 1.2, turn: [0, 6, 0], from: 10, till: 109, ease: 'lin' }, ...debris('heart', '#ff7a9a', [2.9, 2, 0.3], 16, 4, 0.34, 108), ...fall('star', '#fff6c0', 3, 3, 10, 0.14, 10, 120)],
    hits: [[108, 1.2, true, 'NO.']], cues: [[22, 'card', "TRUE LOVE'S KISS?", '#c0406a'], [72, 'word', 'shhh...', 2.6, 2.6, '#c9b8ff'], [108, 'ring', 3.2, 1.5, '#ff9ab0', 4]] },
  // the clock has had enough as well
  { len: 130, sky: 'stars', speed: 0.6,
    cam: [[32, 1, 0.5, 4.6, 0.3, 36, 0.12, 1.2], [70, 0.9, -0.2, 6, 0.6, 39, -0.08, 1.2], [104, 0.7, 0.3, 5.2, 0.2, 37, 0.08, 1.0]],
    a: { m: [[0, '22H', 26], [6, 'jump', 2], [30, 'fall', 4], [50, '2S', 0], [60, '2S', 6], [86, '2S', 30], [92, 'idle~drunk-idle-variation', 10]], p: [[34, 3.6, 3.2, 0, 28], [60, 3.7, 2.6, 0, 20], [88, 2.8, 0, 0, 24]], face: DOZY },
    v: { m: [[0, 'airHit', 22], [60, 'airHit', 2], [94, 'down', 8]], p: [[44, 4.7, 3.4, 0, 44], [92, 4.8, 0, 0, 30]], spin: [[60, TAU * 3, 50], [92, TAU * 4, 30]], face: WIDE },
    props: [{ k: 'clock', at: [4.8, 13, 0], to: [4.8, 0.5, 0], size: 4, turn: [1.5, 0, 0], from: 48, till: 94, ease: 'in' }, { k: 'clock', at: [4.8, 0.35, -0.3], size: 4, rot: [1.5, 0, 0], from: 88, till: 130 }, ...debris('plank', '#e0b040', [4.8, 0.6, 0], 22, 5.4, 0.4, 94, 190)],
    hits: [[60, 0.9, true]], cues: [[10, 'sound', 'swing'], [94, 'hit', 4.8, 0.7, true], [94, 'sound', 'big'], [94, 'shake', 0.32], [94, 'ring', 4.8, 0.05, '#ffe9a0', 5], [94, 'dust', 4.8, 50], [97, 'word', 'DONG!', 4.8, 3.4, '#ffd23a'], [98, 'card', "TIME'S UP.", '#2a1a5a']] },
  // and now she is awake
  { len: 138, sky: 'gold', cut: 'a shock: her eyes open, for the first time in a hundred years',
    cam: [[0, 0, 0.2, 2.6, 0, 30, 0, 1.3], [44, 0, -0.25, 2.2, 0, 30, -0.08, 1.35], [92, 0.4, 0.3, 3.4, 0, 33, 0.1, 1.2], [120, 0.5, 0, 4.8, 0.1, 33, 0.02, 0.8]],
    a: { m: [[0, 'superIntro', 40], [50, 'superIntro', 64], [60, 'run', 0], [84, '5H', 0], [108, '5H', 9], [120, '5H', 14]], p: [[0, 0, 0, 0]], face: { wide: 0.6, angry: 1 } }, v: { m: [[0, 'down', 30], [10, 'getup', 0], [60, 'getup', 22], [66, 'hitHeavy', 8], [120, 'airHit', 2]], p: [[0, 1.6, 0, 0], [80, 1.0, 0, 0, 30], handback(137, 15)], spin: [[0, 0, 1]], face: WIDE },
    props: [{ k: 'moon', tint: '#ffd978', at: [1, 0.4, -9], to: [1, 4.4, -9], size: 5, turn: [0, 0.5, 0] }, ...debris('feather', '', [1, 1.2, 0], 22, 4, 0.34, 120)], hits: [[120, 1.1, true, 'I WAS ASLEEP!']],
    cues: [[0, 'flash', '#fff6d0', 1], [0, 'sound', 'super'], [24, 'card', 'WHO. WOKE. ME.', '#c22a35'], [70, 'shake', 0.06], [92, 'shake', 0.1], [120, 'burst', 1, 1.1, '#ffffff', 80], [120, 'ring', 1, 1.1, '#fff0b0', 4]] },
];

export const TALES = { goldilocks: justRight, snowwhite: glassCoffin, pan: secondStar, redhood: whatBigTeeth, star: hundredYears } as const;
