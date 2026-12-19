// The supers: one idea each, told in one take. Times are frames from the start of the beat, places are metres from where the
// attacker stood (x toward the victim). How a scene is put together is in reel.ts; the three-bar ultimates are in scripts.ts.
import type { Beat, Prop } from './reel';
import { clouds, debris, DOZY, fall, flung, grow, halo, handback, MAD, named, OUCH, OUT, SMUG, SURE, TAU, WIDE } from './scenekit';

// ====================================================================== Goldilocks: PORRIDGE STORM
// She grades you like breakfast, and you are the breakfast: tapped, tossed, dropped in the bowl, stirred, and served.
const porridgeStorm: Beat[] = [
  { len: 124, sky: 'porridge', speed: 0.2,
    cam: [[34, 0, 0.6, 3.9, -0.15, 34, 0.1, 1.55], [70, 0.2, 0.3, 3.1, 0.1, 32, 0.02, 1.15], [92, 0.7, -0.35, 4.1, 0.2, 35, -0.06], [123, 0.8, 0.2, 5, 0.1, 36, 0.05]],
    a: { m: [[0, 'superIntro', 0], [18, 'superIntro', 12], [30, 'superIntro', 24], [46, 'superIntro', 48], [66, 'superIntro', 62], [68, '5S', 1], [78, '5S', 9], [90, '5S', 18], [92, '2H', 0], [104, '2H', 6], [110, '2H', 10], [123, '2H', 19]], p: [[78, 0.25, 0, 0, 10], [108, 0.8, 0, 0, 16]], face: SURE },
    v: { p: [[86, 1.65, 0, 0, 8], [134, 1.95, 2.0, 0, 24]], face: OUCH },
    hits: [[78, 1.45, false, 'TOO HOT!'], [110, 1.1, true, 'TOO COLD!']], cues: [...named('#ffb524'), [110, 'ring', 1.6, 0.05, '#ffd978', 2.4]],
    props: [...fall('drop', '#f3dca4', 0.8, 2.4, 9, 0.16, 30, 110), ...debris('drop', '#f3dca4', [1.6, 0.8, 0.1], 9, 3.4, 0.16, 110, 123)] },
  // she goes up after them; one to keep them there, one to bat them down into what has just slid in underneath
  { len: 120, sky: 'cold', speed: 0.5,
    cam: [[22, 0.6, 0.55, 4.4, -0.3, 36, 0.14], [54, 0.7, -0.5, 3.8, 0.4, 34, -0.1], [84, 1, 0.1, 4.6, 0.9, 34, 0.05, 0.9], [112, 1, 0.5, 4.2, 1.1, 33, 0.02, 0.8]],
    a: { m: [[0, 'jump', 6], [14, '2S', 1], [22, '2S', 5], [38, '2S', 20], [42, 'jH~mutant-jump-attack', 2], [54, 'jH~mutant-jump-attack', 10], [76, 'jH~mutant-jump-attack', 22], [84, 'taunt~stomping', 8]], p: [[20, 1.2, 1.2, 0, 18], [48, 1.35, 2.3, 0, 22], [80, 0.55, 0, 0, 26]], face: MAD },
    v: { p: [[20, 2.0, 2.0, 0, 8], [44, 2.1, 2.7, 0, 22], [80, 2.0, 0.28, 0, 26]], spin: [[80, TAU, 26]], face: WIDE },
    hits: [[22, 1.0, false], [54, 1.1, true, 'JUST WAIT...']], cues: [[80, 'shake', 0.14], [80, 'sound', 'big'], [80, 'burst', 2, 0.7, '#f3dca4', 40]],
    props: [{ k: 'bowl', at: [8, 0.62, 0], to: [2.0, 0.62, 0], size: 2.1, from: 44, till: 120 }, { k: 'porridge', at: [8, 0.72, 0], to: [2.0, 0.72, 0], size: 2.05, from: 44, till: 120 }, ...debris('drop', '#f3dca4', [2, 1, 0], 16, 4.2, 0.18, 81)] },
  // stirred: the spoon goes round, they go round, the camera goes round the other way
  { len: 144, sky: 'porridge', speed: 0.45,
    cam: [[24, 0.75, 0.95, 4.1, 1.3, 35, 0.1, 0.9], [72, 0.8, -0.2, 3.5, 1.7, 36, -0.12, 0.9], [112, 0.75, -0.9, 4.2, 0.7, 36, -0.04], [143, 0.7, -0.35, 4.8, 0.2, 34, 0]],
    a: { m: [[0, 'super', 2], [44, 'super', 45], [46, 'super', 8], [84, 'super', 45], [86, 'super', 8], [112, 'super', 45], [124, '5H', 0], [143, '5H', 6]], p: [[10, 0.75, 0, 0.15, 10]], face: SURE },
    v: { m: [[0, 'airHit', 20], [60, 'airHit', 44], [120, 'airHit', 26]], yaw: [[130, TAU * 5, 126]], face: WIDE },
    cues: [[14, 'sound', 'swing'], [16, 'card', 'STIR.', '#c4560f'], [46, 'sound', 'swing'], [48, 'card', 'AND STIR.', '#c4560f'], [78, 'sound', 'swing'], [96, 'sound', 'swing'], [112, 'card', 'TASTE...', '#c4560f'], [130, 'sound', 'swing']],
    props: [{ k: 'bowl', at: [2, 0.62, 0], size: 2.1, turn: [0, 4, 0], ease: 'lin' }, { k: 'porridge', at: [2, 0.72, 0], size: 2.05, turn: [0, 9, 0], ease: 'lin' },
      ...debris('drop', '#fbeec4', [2, 0.9, 0], 8, 3, 0.13, 20), ...debris('drop', '#fbeec4', [2, 0.9, 0], 8, 3.4, 0.13, 52), ...debris('drop', '#fbeec4', [2, 0.9, 0], 10, 3.8, 0.13, 86),
      ...Array.from({ length: 7 }, (_, i): Prop => ({ k: 'cloud', tint: '#fff0d0', at: [1.6 + (i % 3) * 0.4, 1.1, -0.4], to: [1.3 + (i % 4) * 0.5, 3.4, -0.6], size: 0.2, size2: 0.9, from: i * 18, till: i * 18 + 44, ease: 'lin' }))] },
  // served
  { len: 124, sky: 'gold', speed: 0.6,
    cam: [[10, 0.75, 0.35, 5.6, 0.0, 38, 0.1], [40, 1, 0.1, 5.2, -0.2, 36, -0.05], [84, 0.6, -0.4, 4.6, 0.1, 33, 0.05]],
    a: { m: [[0, '5H', 7], [5, '5H', 10], [30, '5H', 24], [34, 'runH', 4], [58, 'runH', 30], [84, '2H', 0], [100, '2H', 6], [108, '2H', 10]], p: [[70, 0.0, 0, 0, 34]], face: SURE },
    v: { p: [[26, 2.0, 2.5, 0, 21], [88, 0.95, 0.15, 0, 50], handback(123, 15)], spin: [[88, TAU * 3, 82]], face: OUCH },
    hits: [[5, 0.9, true, 'JUST RIGHT!'], [108, 0.9, true]], cues: [[5, 'burst', 2, 0.9, '#fff0b0', 70], [5, 'ring', 2, 0.05, '#ffd978', 4], [5, 'flash', '#fff0c0', 0.7], [56, 'sound', 'swing']],
    props: [{ k: 'bowl', at: [2, 0.62, 0], size: 2.1, till: 6 }, ...debris('shard', '#c4713a', [2, 0.7, 0], 20, 5, 0.42, 5), ...debris('drop', '#f3dca4', [2, 0.9, 0], 16, 5.2, 0.2, 5)] },
];

// ====================================================================== Snow White: POISONED APPLE
// Perfect manners: an apple, then a bigger apple, then she puts her fist through what is left of both.
const poisonedApple: Beat[] = [
  { len: 130, sky: 'poison',
    cam: [[30, 0, -0.7, 2.6, 0.1, 30, -0.1, 1.2], [72, 0.15, 0.35, 2.5, -0.1, 30, 0.08, 1.2], [100, 0.5, 0.6, 3.2, 0, 34, 0.02, 1.2], [129, 0.9, -0.1, 3.6, 0.2, 34, -0.08, 1.2]],
    a: { m: [[0, 'superIntro', 0], [14, 'superIntro', 10], [18, 'super~blow-a-kiss', 2], [80, 'super~blow-a-kiss', 46], [86, '5S', 0], [100, '5S', 7], [104, '5S', 10]], p: [[104, 0.3, 0, 0, 10]], face: SMUG },
    v: { m: [[0, 'hitHeavy', 6], [40, 'hitHeavy', 30], [104, 'hitHeavy', 2]], p: [[118, 1.7, 0, 0, 14]], face: WIDE },
    hits: [[104, 1.45, true, 'CRUNCH!']],
    cameos: [{ kind: 'apple', at: [0.45, 1.2, 0.45], to: [0.5, 1.35, 0.45], arc: 0.45, size: 1.5, from: 22, till: 86, spin: [0, -18] }, { kind: 'apple', key: 'fed', at: [0.5, 1.35, 0.45], to: [1.0, 1.5, 0.15], size: 1.5, from: 86, till: 106, ease: 'in' }],
    cues: [...named('#9dff4a'), [40, 'card', 'FRESH PICKED.', '#3f8a1c'], [104, 'burst', 1.1, 1.45, '#9dff4a', 50]], props: debris('shard', '#ff5a5a', [1.1, 1.45, 0.1], 10, 3, 0.18, 104, 129) },
  // the poison takes; she has sent for a bigger one
  { len: 126, sky: 'ink',
    cam: [[26, 1, 0.5, 2.7, 0.1, 30, 0.16, 1.2], [62, 0.8, -0.3, 4.6, -0.25, 36, -0.1, 1.4], [100, 0.5, 0.1, 6.6, -0.3, 40, 0, 1.6]],
    a: { m: [[0, '5S', 16], [10, 'walkF', 0], [70, 'taunt~angry-point', 10], [125, 'taunt~angry-point', 50]], p: [[66, 0.55, 0, -0.1, 56]], face: SMUG },
    v: { m: [[0, 'hitHeavy', 12], [24, 'hit', 4], [60, 'hit', 20], [64, 'hitHeavy', 4], [110, 'hitHeavy', 22]], p: [[60, 2.4, 0, 0, 50]], spin: [[30, 0.15, 28], [60, -0.15, 28], [90, 0, 28]], face: WIDE },
    cameos: [{ kind: 'apple', key: 'big', at: [4.4, 9, 0], to: [4.4, 1.05, 0], size: 6.2, from: 60, ease: 'in', spin: [0, -0.6] }],
    props: halo('star', '#9dff4a', 'v', 1.95, 5, 0.42, 0.16, 8, 110),
    cues: [[20, 'card', 'FEELING ALL RIGHT?', '#3f8a1c'], [64, 'sound', 'swing'], [76, 'card', 'HAVE ANOTHER.', '#3f8a1c'], [124, 'shake', 0.26], [124, 'sound', 'big'], [124, 'dust', 4.2, 40]] },
  // she runs round behind it, puts her shoulder down, and bowls it back over them
  { len: 132, sky: 'poison', speed: 0.5,
    cam: [[24, 0.8, -0.5, 5.2, 0.2, 38, -0.1, 1.2], [50, 0.6, 0.4, 5.4, -0.2, 38, 0.1, 1.1], [92, 0.4, 0.1, 5.2, 0.5, 38, -0.1], [131, 0.6, -0.5, 4.2, -0.1, 34, 0.04]],
    a: { m: [[0, 'run', 0], [40, '6S', 0], [56, '6S', 13], [62, '6S', 16], [78, '6S', 32], [82, 'run', 0], [114, '22H', 0], [131, '22H', 6]], p: [[42, 5.9, 0, 1.2, 40], [56, 5.6, 0, 0.1, 12], [62, 5.2, 0, 0, 6], [114, 3.0, 0, 0, 32]], yaw: [[50, -2.8, 14], [100, -2.8], [114, 0, 12]], face: MAD },
    v: { m: [[0, 'hitHeavy', 8], [40, 'hitHeavy', 26], [74, 'down', 0], [100, 'down', 34], [104, 'getup', 0], [131, 'getup', 22]], p: [[110, 3.9, 0, 0, 20]], face: WIDE },
    cameos: [{ kind: 'apple', key: 'big', at: [4.4, 1.05, 0], size: 6.2, till: 62, spin: [-0.6, -0.6] }, { kind: 'apple', key: 'big', at: [4.4, 1.05, 0], to: [-7, 1.05, -0.4], size: 6.2, from: 62, till: 124, spin: [-0.6, 9] }],
    cues: [[54, 'sound', 'swing'], [62, 'hit', 4.9, 1.1, true], [62, 'sound', 'big'], [62, 'shake', 0.2], [74, 'card', 'STRIKE!', '#b0182a'], [74, 'shake', 0.14], [74, 'sound', 'heavy'], [74, 'dust', 2.6, 40], [116, 'sound', 'swing']] },
  // black on white: the uppercut
  { len: 32, quick: true, sky: 'white', cam: [[6, 0.6, -0.4, 4.4, -0.2, 38, 0.14], [31, 0.8, 0.1, 5.2, 0.2, 36, -0.04]],
    a: { m: [[0, '22H', 7], [4, '22H', 10], [31, '22H', 18]], paint: '#14070b' }, v: { p: [[30, 4.1, 1.9, 0, 26]], paint: '#3f9a1c' },
    hits: [[4, 1.3, true]], cues: [[4, 'ring', 3.9, 1.3, '#14070b', 3]] },
  { len: 128, sky: 'poison', speed: 0.5, cut: 'a shock: out of the black and white, back where it began, already in the air with them',
    cam: [[0, 0.7, 0.5, 4.4, 0.2, 36, 0.1], [40, 0.8, -0.5, 4.0, 0.6, 34, -0.1], [92, 0.6, -0.2, 4.6, -0.1, 33, 0.02]],
    a: { m: [[0, '236S~punch-to-elbow-combo', 0], [10, '236S~punch-to-elbow-combo', 8], [34, 'jH', 0], [46, 'jH', 8], [72, 'land', 0], [80, '2H~elbow-uppercut-combo', 0], [104, '2H~elbow-uppercut-combo', 5], [112, '2H~elbow-uppercut-combo', 11]], p: [[0, 0.9, 1.5, 0], [44, 1.0, 2.0, 0, 28], [72, 0.2, 0, 0, 20], [104, 0, 0, 0, 14]], face: MAD },
    v: { p: [[0, 1.8, 2.0, 0], [40, 1.9, 2.5, 0, 28], [70, 1.4, 0.1, 0, 24], [104, 1.0, 0.05, 0, 20], handback(127, 15)], spin: [[0, 0, 1], [70, TAU, 24]], face: OUCH },
    hits: [[10, 1.0, false], [20, 1.2, false], [46, 1.0, true, 'FAIREST!'], [112, 1.0, true]], cues: [[0, 'flash', '#e8ffd0', 0.7], [70, 'dust', 1.4, 34], [70, 'shake', 0.14], [70, 'sound', 'big'], [112, 'burst', 1, 1.1, '#ff9a8a', 50]],
    props: [...debris('shard', '#ff5a5a', [1.8, 1.6, 0], 18, 4.4, 0.3, 1), ...debris('shard', '#fff3c8', [1.9, 2.6, 0], 10, 3.4, 0.24, 46), ...debris('shard', '#c8ffb0', [1.4, 0.2, 0], 10, 3, 0.24, 70)] },
];

// ====================================================================== Peter Pan: NEVER GROW UP
// You are the ball. He keeps you up, all the way through the clouds, and surfs you home.
const neverGrowUp: Beat[] = [
  { len: 120, sky: 'heavens',
    cam: [[30, 0, -0.6, 4.2, -0.2, 34, -0.1, 1.5], [64, 0.2, 0.2, 3.9, 0.1, 33, 0.08, 1.35], [92, 0.8, 0.6, 3.8, -0.3, 36, 0.12], [119, 0.8, 0.1, 5, -0.5, 38, 0]],
    a: { m: [[0, 'superIntro', 0], [20, 'superIntro', 14], [44, 'superIntro', 48], [60, 'superIntro', 62], [66, 'super~capoeira', 2], [78, 'super~capoeira', 12], [94, 'super~capoeira', 30], [100, 'jump~stylish-flip', 3]], p: [[78, 0.35, 0, 0, 12], [119, 1.1, 1.9, 0, 18]], face: SMUG },
    v: { p: [[104, 1.25, 2.4, 0, 26], [119, 1.35, 3.0, 0, 15]], spin: [[119, TAU * 1.5, 41]], face: OUCH },
    hits: [[78, 0.9, true, 'KEEPIE-UPPIE!']], cameos: [{ kind: 'pixie', at: [-1.4, 0.6, 0.7], to: [1.8, 2.4, -0.4], arc: 0.6, clip: 'mage_soell_cast', rate: 1 }],
    cues: [...named('#4fe06a'), [78, 'dust', 1, 24]], props: [...fall('star', '#fff6a0', 0.6, 2.3, 9, 0.14, 20, 100), ...clouds(1, 3.2, 8.5, 7)] },
  // one, two, three: each touch from the other side, each one higher
  { len: 132, sky: 'heavens', speed: 0.8,
    cam: [[20, 0.8, -0.7, 4.2, -0.4, 37, -0.14], [50, 0.8, 0.7, 4.0, 0.2, 36, 0.14], [80, 0.8, -0.4, 4.2, -0.7, 38, -0.1], [112, 0.6, 0.3, 5, 0.1, 36, 0.06]],
    a: { m: [[0, 'jump~stylish-flip', 20], [10, '236S', 2], [20, '236S', 10], [34, '236S', 24], [38, '2S~spin-flip-kick', 10], [50, '2S~spin-flip-kick', 27], [64, '2S~spin-flip-kick', 38], [66, '6S', 2], [80, '6S', 10], [98, '6S', 26], [102, 'jump~stylish-flip', 4]], p: [[18, 1.0, 3.7, 0, 18], [48, 2.6, 5.0, 0, 26], [78, 1.2, 6.7, 0, 24], [124, 1.0, 9.0, 0, 34]], yaw: [[44, 3.14, 10], [72, 0, 10]], face: MAD },
    v: { p: [[18, 1.75, 4.0, 0, 18], [48, 1.8, 5.3, 0, 28], [78, 1.95, 7.1, 0, 28], [124, 2.1, 9.3, 0, 44]], spin: [[131, TAU * 5, 131]], face: WIDE },
    hits: [[20, 0.9, false, 'ONE!'], [50, 0.9, false, 'TWO!'], [80, 0.8, true, 'THREE!']], cues: [[112, 'sound', 'swing']], props: clouds(1.6, 4.2, 11.5, 12, 2) },
  // the top: gravity forgets them both, and he sits down on nothing
  { len: 122, sky: 'stars',
    cam: [[36, 0.4, 0.6, 3.6, 0.3, 32, 0.1, 1], [80, 0.4, -0.3, 4.0, 0.1, 33, -0.06, 1.2], [108, 0.8, -0.1, 4.8, 0.9, 36, 0.1]],
    a: { m: [[0, 'jump~stylish-flip', 30], [14, 'win~sitting-laughing', 8], [84, 'win~sitting-laughing', 78], [88, '22H', 0], [100, '22H', 11], [108, '22H', 19]], p: [[40, 1.15, 9.3, 0.2, 40], [98, 2.0, 10.0, 0, 14], [108, 2.15, 9.6, 0, 8]], face: SMUG },
    v: { p: [[60, 2.25, 9.2, 0, 60], [100, 2.3, 8.8, 0, 40]], spin: [[100, TAU * 5.6, 98]], face: WIDE },
    hits: [[108, 1.0, true]], cues: [[24, 'card', 'GROW UP?', '#1f9d42'], [66, 'card', 'NEVER.', '#1f9d42'], [108, 'ring', 2.3, 9.8, '#ffffff', 3.4]],
    props: [{ k: 'moon', at: [1.6, 11.4, -5], to: [1.9, 11.1, -5], size: 3.6, turn: [0, 0.8, 0] }, ...halo('star', '#fff6a0', 'v', 1.1, 6, 0.8, 0.18, 6, 100)] },
  // and he rides them down like a board
  { len: 136, sky: 'heavens', speed: 1,
    cam: [[24, 0.5, -0.7, 4.6, 0.9, 40, -0.16], [62, 0.5, 0.6, 4.0, 0.2, 38, 0.16], [100, 0.5, -0.2, 5, 0.6, 38, -0.05]],
    a: { m: [[0, 'jD', 4], [98, 'jD', 38], [104, '2H~flip-kick-2', 0], [116, '2H~flip-kick-2', 9]], p: [[96, 0.9, 0.85, 0, 92], [110, 0, 0, 0, 12]], face: SMUG },
    v: { m: [[0, 'airHit', 16], [96, 'airHit', 46], [116, 'airHit', 2]], p: [[96, 0.95, 0.1, 0, 94], handback(135, 18)], spin: [[14, TAU * 5.75, 14], [108, TAU * 6, 10]], face: WIDE },
    hits: [[116, 0.9, true]], cues: [[10, 'word', 'WHEEEE!', 1.6, 10, '#4fe06a'], [40, 'sound', 'swing'], [70, 'sound', 'swing'], [96, 'hit', 0.95, 0.4, true], [96, 'shake', 0.24], [96, 'sound', 'big'], [96, 'dust', 0.95, 40], [96, 'ring', 0.95, 0.05, '#bff7c8', 4]],
    props: [...clouds(1.4, 0.8, 10, 14, 3), ...debris('rock', '#6a8a4a', [0.95, 0.1, 0], 12, 4.2, 0.26, 96, 135), ...debris('leaf', '#6fcf4a', [0.95, 0.2, 0], 8, 4, 0.22, 96, 135)] },
];

// ====================================================================== Red Riding Hood: THE HUNTER
// Her super is the Hunter riding through the live fight. This is the moment he meets them, and it lasts just as long as the sim
// stops for him (330 frames): through them once, round, and through them again into her hands.
const theHunter: Beat[] = [
  { len: 150, sky: 'forest', speed: 0.9,
    cam: [[20, 0.9, -0.6, 5.2, -0.1, 38, -0.1, 1.2], [60, 1, 0.5, 5.4, 0.1, 40, 0.1], [104, 0.8, 0.2, 4.2, -0.2, 34, -0.06], [149, 0.5, -0.5, 5.2, 0.2, 38, 0.04]],
    a: { m: [[0, 'superIntro', 4], [44, 'superIntro', 54], [60, 'taunt~insult', 20], [130, 'taunt~insult', 70]], p: [[40, -0.2, 0, 0.7, 30]], face: MAD },
    v: { p: flung(22, 64, 0.95, 2.9, 2.3), spin: [[86, TAU * 2, 64]], m: [[0, 'hitHeavy', 4], [22, 'airHit', 2], [86, 'down', 4], [120, 'getup', 0], [146, 'getup', 22]], face: WIDE },
    cameos: [{ kind: 'hunter', at: [-3.6, 0, 0], to: [13, 0, 0], till: 84, rate: 1.2, start: 20 }], props: [...debris('leaf', '#8a3a2c', [1, 0.4, 0], 14, 4, 0.24, 22), ...debris('rock', '#4a3a34', [1, 0.1, 0], 8, 3.4, 0.2, 22)],
    cues: [[0, 'flash', '#e8323c', 0.7], [10, 'title'], [22, 'hit', 1, 1.2, true], [22, 'shake', 0.24], [22, 'sound', 'big'], [24, 'dust', 1, 40], [70, 'card', 'HE NEVER PASSES ONLY ONCE.', '#b0101f'], [86, 'dust', 2.9, 24], [86, 'sound', 'heavy']] },
  { len: 34, quick: true, sky: 'white', cam: [[10, 0.8, -0.2, 5, -0.2, 38, 0.12], [33, 0.8, 0.2, 5.4, 0, 38, -0.02]],
    a: { paint: '#14070b' }, v: { m: [[0, 'hitHeavy', 2], [10, 'airHit', 2]], p: [[34, 1.9, 1.5, 0, 24]], paint: '#c8202f' },
    cameos: [{ kind: 'hunter', at: [5.6, 0, 0], to: [-0.6, 0, 0], face: -1, rate: 1.4, start: 20 }], cues: [[10, 'hit', 2.9, 1.2, true], [10, 'shake', 0.28], [10, 'sound', 'big'], [10, 'ring', 2.9, 1.2, '#14070b', 4]] },
  { len: 146, sky: 'blood', speed: 0.5,
    cam: [[26, 0.8, 0.6, 4.6, -0.1, 36, 0.12], [64, 0.6, -0.3, 3.4, 0.2, 32, -0.08, 1.1], [112, 0.5, 0.3, 4.6, -0.1, 33, 0.04]],
    a: { m: [[0, 'taunt~taunt-2', 20], [40, '63214S', 0], [56, '63214S', 6], [76, '63214S', 16], [86, '63214S', 22], [104, '63214S', 29], [108, '2H', 1], [122, '2H', 6], [130, '2H', 10]], p: [[40, 0.05, 0, 0, 34]], face: MAD },
    v: { m: [[0, 'airHit', 20], [56, 'airHit', 30], [86, 'airHit', 2], [104, 'airHit', 20], [130, 'airHit', 2]], p: [[40, 0.95, 0.2, 0, 40], [70, 0.7, 1.4, 0, 14], [86, 1.15, 0.0, 0, 12], [112, 0.95, 0.15, 0, 20], handback(145, 14)], spin: [[50, TAU * 3, 50]], face: WIDE },
    hits: [[86, 0.5, true, 'GOT YOU!'], [130, 0.9, true]], cues: [[20, 'card', 'STAY ON THE PATH.', '#b0101f'], [86, 'dust', 1.1, 36], [86, 'ring', 1.1, 0.05, '#ff8a70', 3]], props: debris('rock', '#4a1a20', [1.1, 0.1, 0], 14, 4, 0.26, 86) },
];

// ====================================================================== Sleeping Beauty: SWEET DREAMS
// She never opens her eyes. She sleepwalks straight through you, and the bed does the rest.
const sweetDreams: Beat[] = [
  { len: 126, sky: 'dream',
    cam: [[40, 0, 0.5, 2.5, 0.1, 30, 0.1, 1.2], [84, 0.5, -0.4, 3.4, 0.3, 32, -0.08], [125, 0.7, 0.2, 4.4, -0.2, 36, 0.06]],
    a: { m: [[0, 'superIntro', 4], [44, 'superIntro', 34], [58, 'superIntro', 50], [64, 'walkF', 0], [84, '6S', 1], [92, '6S', 7], [110, '6S', 22]], p: [[84, 0.3, 0, 0, 22], [94, 0.75, 0, 0, 10]], face: DOZY },
    v: { p: flung(92, 42, 0.95, 2.6, 0.9), face: OUCH }, hits: [[92, 1.2, true, 'BUMP.']],
    cues: [...named('#8f7bff'), [44, 'card', 'FIVE MORE MINUTES...', '#5a3fd0']],
    props: Array.from({ length: 5 }, (_, i): Prop => ({ k: 'zzz', tint: '#c9b8ff', on: 'aHead', at: [0.2, 0.2, 0.1], to: [0.5 + i * 0.1, 1.5, 0.1], size: 0.1, size2: 0.5, rot: [0, 0.3, 0.2], from: 10 + i * 18, till: 52 + i * 18, ease: 'lin' })) },
  // the pillow fight, all hers: across, back, round, and up
  { len: 138, sky: 'night', speed: 0.4,
    cam: [[20, 0.5, 0.7, 3.8, 0.1, 35, 0.1], [58, 0.6, -0.6, 3.5, 0.5, 34, -0.12], [96, 0.7, 0.3, 4.4, -0.4, 37, 0.1], [137, 1, 0, 5, -0.5, 38, 0]],
    a: { m: [[0, 'runH', 2], [18, '236S', 4], [28, '236S', 15], [44, '236S', 30], [46, 'jH', 0], [54, 'jH', 7], [68, 'jH', 20], [70, 'super', 0], [82, 'super', 13], [100, 'super', 44], [104, '2H', 1], [114, '2H', 10], [132, '2H', 24]], p: [[22, 1.75, 0, 0, 20], [56, 1.9, 0, 0, 10], [110, 2.15, 0, 0, 10]], face: DOZY },
    v: { p: [[40, 2.75, 0, 0, 12], [66, 2.85, 0, 0, 12], [94, 2.9, 0.05, 0, 12], [140, 3.0, 2.9, 0, 26]], face: OUCH },
    hits: [[28, 1.3, false, 'FWUMP'], [54, 1.5, false, 'FWUMP'], [82, 1.2, false, 'FWUMP'], [114, 1.0, true, 'SHHH!']],
    props: [...debris('feather', '', [2.7, 1.3, 0], 9, 2.6, 0.3, 28), ...debris('feather', '', [2.8, 1.5, 0], 9, 2.6, 0.3, 54), ...debris('feather', '', [2.8, 1.2, 0], 12, 2.8, 0.3, 82)] },
  // the lullaby: they hang there asleep, and something the size of a house comes down out of the dark
  { len: 128, sky: 'stars',
    cam: [[34, 1, -0.5, 3.2, 0.2, 31, -0.12], [76, 0.7, 0.2, 5.4, -0.7, 40, 0.06, 1.6], [118, 0.8, 0.1, 6.4, 0.2, 40, 0, 1.1]],
    a: { m: [[0, '2H', 30], [10, 'walkF', 0], [60, 'idle~drunk-idle-variation', 10]], p: [[70, 1.0, 0, 0.3, 60]], yaw: [[70, -0.6, 30]], face: DOZY },
    v: { m: [[0, 'airHit', 26], [100, 'airHit', 52], [112, 'down', 8]], p: [[80, 2.9, 2.2, 0, 60], [114, 2.8, 0, 0, 14]], spin: [[90, 0.5, 80], [112, 0, 10]], face: DOZY },
    cameos: [{ kind: 'pillow', key: 'giant', at: [2.8, 14, 0], to: [2.8, 0.9, 0], size: 6, from: 56, till: 115, ease: 'in' }, { kind: 'pillow', key: 'giant', at: [2.8, 0.8, 0], size: [7, 6], from: 115 }],
    props: [{ k: 'moon', at: [3.4, 5.4, -7], size: 3.4, turn: [0, 0.6, 0] }, ...halo('zzz', '#c9b8ff', 'v', 1.8, 4, 0.6, 0.26, 4, 100), ...debris('feather', '', [2.8, 0.8, 0], 22, 4.4, 0.4, 115)],
    cues: [[18, 'card', 'HUSH NOW.', '#5a3fd0'], [60, 'sound', 'swing'], [114, 'hit', 2.8, 0.8, true], [114, 'sound', 'big'], [114, 'shake', 0.28], [114, 'ring', 2.8, 0.05, '#c9b8ff', 5], [114, 'dust', 2.8, 50]] },
  // she lies down to finish her sleep, and kicks in it
  { len: 142, sky: 'dream', speed: 0.2,
    cam: [[40, 0.4, 0.6, 3.6, 0.4, 32, 0.08, 0.9], [84, 0.3, -0.3, 3.6, 0.3, 32, -0.06, 0.55], [120, 0.5, -0.1, 4.8, 0.2, 32, 0, 0.7]],
    a: { m: [[0, 'walkF', 20], [40, 'taunt', 4], [92, 'taunt', 60], [106, '22H', 2], [118, '22H', 7], [126, '22H', 11]], p: [[40, 0, 0, 0, 40]], yaw: [[40, 0, 30]], face: DOZY },
    v: { m: [[0, 'down', 34], [50, 'getup', 0], [78, 'getup', 22], [84, 'hit', 4], [126, 'airHit', 2]], p: [[56, 1.6, 0, 0, 50], [112, 0.95, 0.05, 0, 44], handback(141, 14)], face: OUT },
    hits: [[126, 0.8, true, 'ZZZ!']], cameos: [{ kind: 'pillow', key: 'giant', at: [2.8, 0.8, 0], to: [5.4, 0.8, -2.4], size: [6, 5], till: 60 }], props: fall('feather', '', 1.2, 3, 16, 0.32, 1, 141),
    cues: [[30, 'card', 'SWEET DREAMS.', '#5a3fd0'], [66, 'word', 'yawn...', 0.2, 2.1, '#c9b8ff'], [126, 'ring', 1, 1, '#c9b8ff', 3]] },
];

// ====================================================================== the Big Bad Wolf: HUFF AND PUFF
// He breathes in, and everything leans toward him; he breathes out, and nothing is left standing.
const huffAndPuff: Beat[] = [
  { len: 128, sky: 'forest', speed: 0.5,
    cam: [[30, 0, 0.6, 3.6, -0.3, 34, 0.12, 1.3], [78, 0.1, -0.2, 2.9, -0.2, 40, -0.06, 1.4], [127, 0.6, 0.1, 5.2, 0.1, 34, 0.02, 1.1]],
    a: { m: [[0, 'superIntro', 6], [36, 'superIntro', 50], [54, 'superIntro', 64], [56, 'taunt~roar', 20], [90, 'taunt~roar', 62], [127, 'taunt~roar', 100]], face: MAD },
    v: { m: [[0, 'hitHeavy', 6], [40, 'walkB', 0], [70, 'runH', 4], [110, 'hitHeavy', 10]], p: [[36, 2.4, 0, 0, 30], [112, 1.15, 0, 0, 64]], face: WIDE },
    props: [...Array.from({ length: 10 }, (_, i): Prop => ({ k: 'gust', tint: '#f2ead8', at: [6, 0.6 + (i % 5) * 0.5, -0.8 + (i % 3) * 0.7], to: [0.5, 1.7, 0], size: 0.9, size2: 0.2, rot: [0, Math.PI, 0], turn: [3, 0, 0], from: 34 + i * 6, till: 68 + i * 6, ease: 'in' })),
      ...Array.from({ length: 8 }, (_, i): Prop => ({ k: 'leaf', tint: '#8a5a2c', at: [5 - i * 0.2, 0.2 + i * 0.2, 0.6 - (i % 4) * 0.5], to: [0.5, 1.7, 0], size: 0.28, turn: [9, 5, 12], from: 40 + i * 6, till: 78 + i * 6, ease: 'in' }))],
    cues: [...named('#e8a24a'), [44, 'card', 'HUFF...', '#a8641c'], [60, 'shake', 0.05], [84, 'shake', 0.08], [110, 'shake', 0.1]] },
  // and out: the straw goes first, with them through it
  { len: 134, sky: 'forest', speed: 1.2,
    cam: [[12, 0.5, 0.75, 5, -0.2, 42, 0.14, 1.1], [46, 0.9, 0.3, 4.8, 0.2, 38, -0.12], [92, 0.8, -0.4, 5.4, 0, 40, 0.1], [133, 0.6, 0.2, 5, 0.1, 36, 0]],
    a: { m: [[0, '5S', 2], [12, '5S', 14], [56, '5S', 31], [60, 'run', 0], [100, '5H', 4], [112, '5H', 16]], p: [[98, 4.6, 0, 0, 38]], face: MAD },
    v: { p: [[60, 5.2, 1.4, 0, 48], [84, 5.8, 1.0, 0, 24], [106, 5.7, 0.2, 0, 22], [133, 6.4, 0, 0, 21]], spin: [[76, TAU * 3, 64]], face: OUCH },
    hits: [[12, 1.1, true, 'PUFF!'], [112, 1.0, true]],
    props: [...Array.from({ length: 12 }, (_, i): Prop => ({ k: 'gust', tint: '#fff8e8', at: [0.7, 1.6, 0], to: [9, 0.6 + (i % 5) * 0.6, -1 + (i % 4) * 0.5], size: 0.3, size2: 1.3, turn: [4, 0, 0], from: 6 + i * 4, till: 42 + i * 4, ease: 'lin' })), { k: 'straw', at: [5.9, 0, -1.5], size: 2.8, till: 58 }, ...debris('plank', '#f0d070', [5.8, 1, -0.4], 26, 6, 0.5, 58)],
    cues: [[58, 'hit', 5.2, 2.2, true], [58, 'sound', 'big'], [58, 'shake', 0.2], [62, 'card', 'STRAW!', '#a8641c'], [74, 'dust', 5, 30]] },
  // then sticks, by hand, with them in the way
  { len: 130, sky: 'blood', speed: 0.6,
    cam: [[24, 0.6, -0.6, 4.4, -0.3, 36, -0.12, 1.1], [60, 0.8, 0.4, 4.2, 0.4, 36, 0.1], [104, 0.7, 0, 5.4, -0.2, 38, 0.04]],
    a: { m: [[0, 'runH', 0], [18, '236S~elbow-uppercut-combo', 40], [30, '236S~elbow-uppercut-combo', 54], [56, '236S~elbow-uppercut-combo', 81], [72, '236S~elbow-uppercut-combo', 96], [76, '6S', 0], [92, '6S', 13], [112, '6S', 27]], p: [[24, 5.45, 0, 0, 20], [56, 5.8, 0, 0, 12], [92, 6.2, 0, 0, 16]], face: MAD },
    v: { p: [[44, 6.75, 0, 0, 14], [80, 6.9, 1.1, 0, 24], [130, 9.0, 0, 0, 38]], spin: [[130, TAU * 5, 38]], face: OUCH },
    hits: [[30, 1.2, false], [56, 1.0, true, 'STICKS!'], [92, 0.9, true]],
    props: [{ k: 'sticks', at: [7.5, 0, -1.7], size: 3, till: 92 }, ...debris('log', '', [7.4, 1, -0.3], 22, 6, 0.6, 92)], cues: [[92, 'dust', 7.2, 40]] },
  // the bricks can wait: he has them by the scruff, right up against the glass
  { len: 132, sky: 'forest', speed: 0.4, cut: 'a shock: from the last house flying apart to his face, close enough to smell',
    cam: [[0, 0.2, 0.35, 3.1, 0, 36, 0.1, 1.3], [44, 0.3, -0.3, 3.2, -0.1, 34, -0.08, 1.3], [92, 0.6, 0.3, 4.8, -0.2, 36, 0.08]],
    a: { m: [[0, 'throw~grab-and-slam', 34], [44, 'throw~grab-and-slam', 80], [60, 'throw~grab-and-slam', 190], [70, 'throw~grab-and-slam', 211], [86, '2H', 0], [108, '2H', 6], [116, '2H', 12]], p: [[0, 0, 0, 0]], face: MAD },
    v: { m: [[0, 'airHit', 34], [70, 'airHit', 4], [100, 'airHit', 26], [116, 'airHit', 2]], p: [[0, 0.8, 0.5, 0], [60, 0.7, 1.5, 0, 14], [70, 1.2, 0, 0, 9], [98, 1.0, 0.15, 0, 22], handback(131, 14)], spin: [[0, 0, 1]], face: WIDE },
    hits: [[70, 0.5, true], [116, 0.9, true]], cues: [[0, 'flash', '#ffffff', 0.7], [12, 'card', 'LITTLE PIG, LITTLE PIG...', '#a8641c'], [70, 'ring', 1.2, 0.05, '#e8a24a', 4], [70, 'dust', 1.2, 40]], props: [...fall('leaf', '#8a5a2c', 0.6, 3, 10, 0.26, 1, 131), ...debris('rock', '#5a564a', [1.2, 0.1, 0], 16, 4.4, 0.3, 70)] },
];

// ====================================================================== Pinocchio: LIES, LIES, LIES
// Every lie, the nose is longer, and he is standing closer than he says he is.
const nose = (from: number, till: number, size: number, size2: number): Prop => ({ k: 'nose', on: 'aHead', at: [0.1, 0.08, 0], size, size2, from, till });
const liesLiesLies: Beat[] = [
  { len: 134, sky: 'dream',
    cam: [[34, 0, 0.8, 2.2, 0, 30, 0.08, 1.45], [74, 0.4, -0.3, 3.0, 0.1, 32, -0.08, 1.3], [98, 0.5, 0.4, 3.2, 0.1, 33, 0.06, 1.3], [133, 0.8, 0.1, 4.2, 0, 35, -0.04, 1.1]],
    a: { m: [[0, 'superIntro', 10], [60, 'superIntro', 60], [70, 'super~breakdance-uprock', 20], [104, 'super~breakdance-uprock', 60], [108, '236S', 3], [120, '236S', 14]], p: [[120, 0.5, 0, 0, 10]], face: SMUG },
    v: { p: [[70, 1.35, 0, 0, 12], [92, 1.75, 0, 0, 12], [133, 2.6, 0, 0, 13]], face: OUCH },
    hits: [[58, 1.5, false], [80, 1.5, false], [120, 1.35, true]], cues: [...named('#e0b070'), [26, 'card', 'I AM NOT GOING TO HIT YOU.', '#8a5a2c'], [58, 'word', 'boink', 1.2, 2.1, '#ffd978'], [80, 'word', 'BOINK', 1.6, 2.2, '#ffd978'], [120, 'word', 'HONEST!', 1.7, 2.3, '#ffd978']],
    props: [nose(44, 70, 0.3, 0.9), nose(70, 108, 0.9, 1.4), ...debris('leaf', '', [1.2, 1.6, 0], 5, 2, 0.16, 58), ...debris('leaf', '', [1.6, 1.6, 0], 7, 2.4, 0.16, 80)] },
  // the strings come down out of the dark and he is worked like the puppet he was, four times as fast
  { len: 138, sky: 'stars', speed: 0.5,
    cam: [[26, 0.3, -0.7, 4.0, -0.5, 36, -0.14, 1.3], [62, 0.6, 0.5, 3.6, 0.2, 34, 0.1], [100, 0.6, -0.4, 3.6, 0.6, 35, -0.1], [137, 0.9, 0.1, 5, -0.5, 38, 0.02]],
    a: { m: [[0, 'walkB~floating', 20], [28, 'walkB~floating', 60], [32, '5S~punch-to-elbow-combo', 14], [42, '5S~punch-to-elbow-combo', 27], [60, '5S~punch-to-elbow-combo', 55], [78, '5S~punch-to-elbow-combo', 88], [82, '2H~elbow-uppercut-combo', 42], [96, '2H~elbow-uppercut-combo', 67], [108, '6S', 4], [118, '6S', 15], [137, '6S', 24]], p: [[22, 0.8, 0.7, 0, 20], [40, 1.75, 0.05, 0, 12], [92, 2.0, 0, 0, 10], [116, 2.2, 0, 0, 8]], face: SMUG },
    v: { p: [[54, 2.75, 0, 0, 12], [74, 2.85, 0, 0, 12], [108, 3.05, 0, 0, 12], [140, 3.2, 2.6, 0, 22]], spin: [[140, TAU, 22]], face: OUCH },
    hits: [[42, 1.4, false], [60, 1.3, false], [96, 1.3, false], [118, 1.1, true, 'WHO, ME?']],
    props: [{ k: 'cross', on: 'a', at: [0, 3.6, 0], size: 1.2, turn: [0, 1.4, 0], ease: 'lin' }, ...([['aLeft', -0.45], ['aKneeL', -0.2], ['aKneeR', 0.2], ['aHand', 0.45]] as const).map(([on, x]): Prop => ({ k: 'string', on, at: [0, 0, 0], to: [x, 3.6, 0], size: 1 }))], cues: [[8, 'card', 'NO STRINGS ON ME.', '#8a5a2c']] },
  // the big one
  { len: 128, sky: 'gold', speed: 0.3,
    cam: [[30, 0, 0.5, 3.0, 0.2, 31, 0.1, 1.4], [64, 0.5, -0.2, 4.6, 0.3, 34, -0.06, 1.4], [98, 0.8, 0.5, 5.4, 0.2, 38, 0.1, 1.1], [127, 0.8, 0, 6.4, 0.1, 40, 0, 0.9]],
    a: { m: [[0, 'taunt~robot-hip-hop-dance', 84], [60, 'taunt~robot-hip-hop-dance', 150], [64, '236S', 2], [80, '236S', 10], [86, '236S', 14], [127, '236S', 40]], p: [[84, 2.4, 0, 0, 10]], face: SMUG },
    v: { m: [[0, 'airHit', 18], [44, 'land', 0], [52, 'hitHeavy', 8], [86, 'airHit', 2]], p: [[40, 3.3, 0, 0, 38], [112, 6.2, 1.0, 0, 26], [127, 6.8, 0.2, 0, 15]], spin: [[40, TAU, 2], [127, TAU * 3, 40]], face: WIDE },
    props: [nose(26, 84, 0.2, 0.7), nose(84, 127, 0.8, 4), ...debris('leaf', '', [4, 1.6, 0], 14, 4, 0.22, 88), ...fall('star', '#fff0a8', 3, 3.4, 12, 0.18, 20, 120)], hits: [[86, 1.45, true, 'REAL BOY!']],
    cues: [[20, 'card', 'THAT WAS MY LAST LIE.', '#8a5a2c'], [64, 'sound', 'super'], [88, 'ring', 3.6, 1.5, '#ffd978', 4]] },
  { len: 124, sky: 'dream', speed: 0.5, cut: 'a shock: the nose springs back like elastic, and they come with it',
    cam: [[0, 0.5, -0.5, 4.2, 0.3, 36, -0.14, 1.1], [40, 0.4, 0.4, 3.4, 0, 33, 0.1, 1.2], [84, 0.5, -0.1, 4.6, -0.1, 33, 0]],
    a: { m: [[0, '2H~knee-jabs-to-uppercut', 80], [22, '2H~knee-jabs-to-uppercut', 93], [52, '2H~knee-jabs-to-uppercut', 122], [56, '2H~elbow-uppercut-combo', 40], [72, '2H~elbow-uppercut-combo', 67], [84, '2H~elbow-uppercut-combo', 70], [108, '2H~elbow-uppercut-combo', 82]], p: [[0, 0, 0, 0]], face: SMUG },
    v: { p: [[0, 3.0, 1.0, 0], [20, 1.0, 0.2, 0, 20], [46, 1.0, 0.8, 0, 14], [66, 1.0, 0.05, 0, 16], [86, 1.05, 0.5, 0, 12], [104, 0.95, 0.05, 0, 16], handback(123, 14)], spin: [[0, 0, 1], [20, TAU, 19]], face: OUCH },
    hits: [[22, 1.1, false, 'TWANG!'], [72, 1.1, false], [108, 0.9, true]], cues: [[0, 'flash', '#fff0b0', 0.6], [46, 'sound', 'swing']], props: [nose(0, 20, 3, 0.3), ...debris('star', '#ffd978', [1, 1.2, 0], 12, 3.4, 0.2, 108)] },
];

// ====================================================================== Santa: NAUGHTY OR NICE
// He has checked the list twice. You get your presents at speed, and then you go up the chimney with them.
const naughtyOrNice: Beat[] = [
  { len: 128, sky: 'night',
    cam: [[28, 0, -0.6, 3.0, 0.3, 32, -0.1, 1.2], [68, 0.2, 0.5, 2.8, -0.1, 31, 0.1, 1.3], [100, 0.7, 0.1, 4.4, 0.2, 36, -0.05], [127, 1, -0.3, 4, 0.1, 35, 0.04]],
    a: { m: [[0, 'superIntro', 10], [50, 'superIntro', 62], [54, '22S~throwing', 86], [84, '22S~throwing', 118], [92, '22S~throwing', 126], [100, '22S~throwing', 86], [112, '22S~throwing', 122]], face: SURE },
    v: { p: [[112, 1.9, 0, 0, 20], [127, 2.2, 0, 0, 10]], face: WIDE, m: [[0, 'hitHeavy', 6], [92, 'hitHeavy', 2], [117, 'hit', 2]] },
    props: [{ k: 'gift', tint: '#c22a35', at: [0.6, 1.7, 0.1], to: [1.0, 1.2, 0], size: 0.6, turn: [4, 3, 0], from: 82, till: 93, ease: 'lin' }, { k: 'gift', tint: '#2a7a3c', at: [0.6, 1.7, 0.1], to: [1.9, 1.3, 0], size: 0.6, turn: [4, 3, 0], from: 106, till: 118, ease: 'lin' }, ...debris('coal', '', [1.2, 1.2, 0], 9, 3.2, 0.24, 93, 127), ...debris('gift', '#c22a35', [1.2, 1.2, 0], 3, 2.4, 0.16, 93, 127)],
    cues: [...named('#ff4a3d'), [34, 'card', 'CHECKED IT TWICE.', '#b0182a'], [92, 'hit', 1.1, 1.2, true], [92, 'sound', 'big'], [92, 'shake', 0.14], [93, 'word', 'NAUGHTY!', 1.1, 2.1, '#ff4a3d'], [117, 'hit', 2, 1.2, false], [117, 'sound', 'heavy']] },
  // the belly goes first, then the fists, then up the flue
  { len: 132, sky: 'blood', speed: 0.5,
    cam: [[24, 0.6, 0.7, 3.8, 0, 35, 0.12], [58, 0.6, -0.5, 3.5, 0.3, 34, -0.1], [96, 0.9, 0.2, 5, -0.3, 38, 0.06], [131, 1, 0.1, 5.4, -0.7, 40, 0, 1.1]],
    a: { m: [[0, 'run', 0], [22, '5H', 4], [32, '5H', 15], [48, '22H', 5], [60, '22H', 17], [78, '6S', 0], [98, '6S', 16], [124, '6S', 34]], p: [[24, 1.35, 0, 0, 24], [58, 1.7, 0, 0, 10], [96, 1.95, 0, 0, 12]], face: MAD },
    v: { p: [[46, 2.5, 0, 0, 14], [76, 2.8, 0, 0, 14], [92, 2.85, 0.5, 0, 10], [134, 3.0, 5.4, 0, 36]], spin: [[134, TAU * 2, 36]], face: OUCH },
    hits: [[32, 1.1, false, 'HO!'], [60, 1.2, false, 'HO!'], [98, 0.9, true, 'HO!']],
    props: [...grow('chimney', '', [[2.95, 0.05, 2.5]], 68), ...debris('brick', '', [3, 2.4, -0.6], 14, 4, 0.26, 108)], cues: [[70, 'shake', 0.12], [70, 'sound', 'heavy'], [108, 'burst', 3, 2.6, '#ffb070', 40]] },
  { len: 124, sky: 'night', speed: 0.7,
    cam: [[20, 1, -0.4, 4.4, 0.4, 36, -0.1], [60, 0.8, 0.4, 5.2, -0.4, 38, 0.1], [100, 0.5, 0, 5.4, 0.6, 38, 0.02]],
    a: { m: [[0, 'throw~flying-shoulder-throw', 24], [40, 'throw~flying-shoulder-throw', 62], [84, 'throw~flying-shoulder-throw', 118], [98, 'throw~flying-shoulder-throw', 143]], p: [[44, 2.2, 4.4, 0, 42], [66, 2.4, 4.7, 0, 22], [98, 1.4, 0, 0, 30]], face: MAD },
    v: { m: [[0, 'airHit', 20], [98, 'down', 10]], p: [[40, 3.1, 5.8, 0, 40], [66, 3.0, 4.9, 0, 26], [98, 2.0, 0, 0, 30]], spin: [[98, TAU * 4, 98]], face: WIDE },
    props: [{ k: 'sleigh', at: [-7, 6.4, -3.2], to: [12, 8.4, -3.8], size: 1.8, ease: 'lin' }, { k: 'moon', at: [3.6, 7.6, -8], size: 4.6 }, ...debris('coal', '', [2, 0.2, 0], 18, 5, 0.3, 98, 170)],
    cues: [[18, 'card', 'UP THE CHIMNEY!', '#b0182a'], [52, 'sound', 'swing'], [66, 'word', 'GOTCHA.', 2.6, 6.6, '#ff4a3d'], [98, 'hit', 2, 0.5, true], [98, 'shake', 0.28], [98, 'sound', 'big'], [98, 'ring', 2, 0.05, '#ff9a8a', 5], [98, 'dust', 2, 50], [100, 'card', 'AND DOWN AGAIN.', '#b0182a']] },
  { len: 136, sky: 'night', speed: 0.2,
    cam: [[36, 0.2, 0.6, 3.4, 0, 32, 0.1, 1.1], [82, 0.3, -0.4, 3.4, 0.2, 32, -0.08, 1.1], [114, 0.5, 0, 4.8, 0, 32, 0]],
    a: { m: [[0, 'throw~flying-shoulder-throw', 160], [34, 'throw~flying-shoulder-throw', 200], [44, 'win~fist-pump', 40], [76, 'win~fist-pump', 78], [88, '2H~elbow-uppercut-combo', 42], [112, '2H~elbow-uppercut-combo', 70], [120, '2H~elbow-uppercut-combo', 81]], p: [[70, 0, 0, 0, 40]], face: SURE },
    v: { m: [[0, 'down', 34], [34, 'getup', 0], [70, 'getup', 22], [78, 'hitHeavy', 8], [120, 'airHit', 2]], p: [[70, 0.95, 0, 0, 40], handback(135, 14)], face: OUCH },
    hits: [[120, 1.0, true, 'MERRY CHRISTMAS!']], cues: [[46, 'sound', 'super'], [56, 'card', 'HO. HO. HO.', '#b0182a']], props: [...fall('drop', '#ffffff', 0.6, 3.2, 18, 0.09, 1, 135), { k: 'cane', at: [-0.4, 3.4, -0.5], to: [-0.5, 0.5, -0.5], size: 1.1, turn: [0, 0, TAU], from: 40, till: 70, ease: 'in' }, { k: 'cane', at: [-0.5, 0.5, -0.5], size: 1.1, from: 64, till: 130 }] },
];

// ====================================================================== Jack: BEANSTALK
// One bean, planted under you. Whoever is standing on it goes up by the fast way; Jack climbs.
const beanstalk: Beat[] = [
  { len: 130, sky: 'forest',
    cam: [[34, 0, 0.6, 3.2, 0.2, 32, 0.1, 1.05], [74, 0.5, -0.2, 3.6, -0.1, 34, -0.08, 0.7], [100, 1, 0.3, 4.2, -0.5, 37, 0.1], [129, 1, 0, 5.4, -0.6, 40, 0]],
    a: { m: [[0, 'superIntro', 4], [20, '4S~baseball-pitching', 60], [44, '4S~baseball-pitching', 100], [56, '4S~baseball-pitching', 116], [62, '22S~stomp', 24], [86, '22S~stomp', 52], [110, '22S~stomp', 78]], face: SURE },
    v: { p: [[60, 1.5, 0, 0, 14], [129, 1.8, 4.0, 0, 39]], m: [[0, 'hitHeavy', 6], [48, 'hit', 2], [90, 'airHit', 4]], face: WIDE },
    props: [{ k: 'bean', at: [0.5, 1.5, 0.1], to: [1.5, 0.05, 0], arc: 0.5, size: 0.22, turn: [0, 0, -12], from: 44, till: 66, ease: 'lin' }, { k: 'bean', at: [1.6, 0.06, 0.1], size: 0.22, from: 60, till: 90 }, { k: 'stalk', at: [1.75, -1, -0.45], size: 1, size2: 13, from: 88, till: 130 }, ...debris('rock', '#5a4a34', [1.6, 0.1, 0], 14, 4.4, 0.26, 88), ...debris('leaf', '', [1.6, 0.4, 0], 10, 4, 0.3, 90)],
    cues: [...named('#7ed957'), [30, 'card', 'MAGIC BEAN?', '#3f7a2c'], [66, 'shake', 0.05], [86, 'shake', 0.2], [88, 'sound', 'big'], [88, 'dust', 1.6, 40], [104, 'sound', 'super']] },
  // up it, with a stop on every floor
  { len: 140, sky: 'heavens', speed: 0.8,
    cam: [[24, 0.5, -0.7, 4.8, -0.5, 38, -0.12], [58, 0.6, 0.6, 4.4, 0.2, 37, 0.12], [94, 0.6, -0.5, 4.4, -0.3, 37, -0.12], [139, 0.6, 0.2, 5.2, 0.3, 38, 0.04]],
    a: { m: [[0, '63214S~climbing-ladder', 2], [24, '63214S~climbing-ladder', 46], [28, '5H', 4], [38, '5H', 15], [54, '63214S~climbing-ladder', 4], [72, '2H', 12], [84, '2H', 24], [98, 'jH~great-sword-jump-attack', 30], [116, 'jH~great-sword-jump-attack', 50], [139, 'jH~great-sword-jump-attack', 58]], p: [[30, 0.95, 3.9, 0.1, 30], [76, 1.0, 6.2, 0.1, 36], [116, 1.1, 8.8, 0.2, 30], [139, 1.5, 9.4, 0.2, 23]], face: MAD },
    v: { p: [[32, 1.8, 4.2, 0.1, 30], [76, 1.9, 6.5, 0.1, 36], [120, 2.1, 9.0, 0.1, 34], [139, 2.15, 8.9, 0.1, 19]], spin: [[70, TAU, 30], [116, TAU * 2, 30]], face: OUCH },
    hits: [[38, 0.9, false, 'FEE!'], [84, 0.9, false, 'FI!']], props: [{ k: 'stalk', at: [1.75, -1, -0.45], size: 13 }, ...clouds(1.6, 4, 12, 12, 4)], cues: [[104, 'word', 'FO!', 1.6, 10.8, '#7ed957']] },
  // chop, and the whole thing comes down on top of them
  { len: 120, sky: 'heavens', speed: 1,
    cam: [[14, 0.7, 0.4, 4.0, 0.2, 36, 0.12], [50, 0.6, -0.5, 5, 0.8, 40, -0.1], [92, 0.6, 0.1, 6, 0.5, 40, 0.04]],
    a: { m: [[0, 'jH~great-sword-jump-attack', 58], [10, 'jH~great-sword-jump-attack', 72], [80, 'jH~great-sword-jump-attack', 80], [92, '22S~stomping', 40]], p: [[10, 1.4, 8.6, 0.2, 10], [88, 1.2, 0, 0, 74]], face: MAD },
    v: { m: [[0, 'airHit', 20], [10, 'airHit', 2], [78, 'down', 10]], p: [[78, 2.3, 0, 0, 68]], spin: [[78, TAU * 6, 68]], face: WIDE },
    hits: [[10, 1.0, true, 'FUM!']], props: [{ k: 'axe', on: 'aHand', at: [0.1, 0.2, 0], size: 1.5, rot: [0, 0, 0.6], turn: [0, 0, -2.4], till: 20 }, ...Array.from({ length: 9 }, (_, i): Prop => ({ k: 'log', tint: '#5fae3c', at: [1.8, 2 + i, -0.3], to: [1 + i * 0.35, 0.2, 0.5 - i * 0.2], size: 0.8, turn: [3 + i, i, 5], from: 10 + i * 2, till: 78 + i * 3, ease: 'in' })), ...debris('leaf', '', [1.8, 8, 0], 16, 4, 0.36, 10), ...clouds(1.6, 1, 9, 8, 6), ...debris('rock', '#6a8a4a', [2.3, 0.1, 0], 16, 5, 0.3, 78, 160)],
    cues: [[78, 'hit', 2.3, 0.5, true], [78, 'shake', 0.3], [78, 'sound', 'big'], [78, 'dust', 2.3, 50], [78, 'ring', 2.3, 0.05, '#bff0a0', 5], [80, 'card', 'TIMBER!', '#3f7a2c']] },
  { len: 126, sky: 'forest', speed: 0.3,
    cam: [[30, 0.2, 0.5, 3.4, 0.1, 32, 0.08, 1.1], [76, 0.4, -0.5, 3.6, 0, 33, -0.1], [104, 0.5, 0, 4.8, 0, 33, 0]],
    a: { m: [[0, '22S~stomping', 48], [24, 'run', 0], [54, 'super~armada', 40], [76, 'super~armada', 64], [108, 'super~armada', 80], [126, 'super~armada', 96]], p: [[52, 0, 0, 0, 30]], face: SURE },
    v: { m: [[0, 'down', 34], [34, 'getup', 0], [64, 'getup', 22], [72, 'hitHeavy', 8], [109, 'airHit', 2]], p: [[66, 0.95, 0, 0, 40], handback(125, 15)], face: OUCH },
    hits: [[109, 1.2, true, 'MIND THE GAP!']], cues: [[28, 'card', 'ONE MORE GIANT.', '#3f7a2c'], [58, 'sound', 'swing'], [78, 'sound', 'swing']], props: [...fall('leaf', '', 0.8, 3.4, 14, 0.3, 1, 125), { k: 'bean', at: [0.6, 5, 0.6], v: [0.1, -1, 0.1], size: 0.2, turn: [4, 2, 8], from: 10, till: 120 }] },
];

// ====================================================================== the Ugly Duckling: UGLY NO MORE
// Pecked at all his life. He goes into the egg one bird and comes out another, and there is a lot of wing to come out.
const uglyNoMore: Beat[] = [
  { len: 130, sky: 'cold',
    cam: [[40, 0, 0.6, 2.8, 0.4, 31, 0.08, 1.1], [86, 0.1, -0.3, 3.0, 0, 32, -0.1, 1.0], [129, 0.3, 0.2, 4.4, 0.2, 35, 0.04]],
    a: { m: [[0, 'intro~look-around-nervously', 50], [60, 'intro~look-around-nervously', 110], [66, 'taunt~quick-formal-bow', 40], [104, 'taunt~quick-formal-bow', 80]], face: { wide: 1 } },
    v: { m: [[0, 'hitHeavy', 6], [44, 'walkB', 0], [110, 'hitHeavy', 8]], p: [[100, 1.6, 0, 0, 60]], face: WIDE },
    props: [{ k: 'egg', tint: '#f4f0dc', at: [0, 6, 0], to: [0, 1.25, 0.15], size: 3.4, from: 90, till: 130, ease: 'in' }, ...fall('feather', '#b8b0a4', 0.4, 2.8, 12, 0.3, 10, 120)],
    cues: [...named('#fff2a8'), [30, 'card', 'UGLY, THEY SAID.', '#8a7a3c'], [66, 'word', 'sniff', 0.3, 2.1, '#fff2a8'], [94, 'sound', 'swing'], [128, 'shake', 0.16], [128, 'sound', 'big'], [128, 'dust', 0, 30]] },
  // the egg rocks; it cracks; and he is out of it and on them
  { len: 124, sky: 'ink', speed: 0.3,
    cam: [[24, 0.2, -0.4, 5.4, -0.1, 36, -0.1, 1.1], [46, 0.1, 0.1, 4.4, 0.1, 35, 0.04, 1.2], [66, 0.3, 0.5, 5, -0.3, 40, 0.12, 1.2], [98, 0.8, -0.3, 4.6, -0.2, 37, -0.06]],
    a: { m: [[0, 'taunt~quick-formal-bow', 80], [44, '236S~pull-in-blast-out', 84], [56, '236S~pull-in-blast-out', 102], [74, 'jump~mutant-jumping', 70], [90, '6S~spinning-back-kick', 94], [104, '6S~spinning-back-kick', 112]], p: [[88, 0.9, 0.3, 0, 16], [104, 1.35, 0.1, 0, 12]], size: [[60, 1.25, 10]], face: MAD },
    v: { p: [[70, 2.1, 0, 0, 15], [122, 4.4, 0.7, 0, 18]], m: [[0, 'hitHeavy', 10], [54, 'hitHeavy', 2], [104, 'airHit', 2]], spin: [[150, TAU * 2, 46]], face: WIDE },
    hits: [[104, 1.2, true, 'HONK!']],
    props: [{ k: 'egg', tint: '#f4f0dc', at: [0, 1.25, 0.15], size: 3.4, rot: [0, 0, -0.1], turn: [0, 0, 0.2], ease: 'io', till: 22 }, { k: 'egg', tint: '#f4f0dc', at: [0, 1.25, 0.15], size: 3.4, rot: [0, 0, 0.1], turn: [0, 0, -0.24], ease: 'io', from: 13, till: 48 }, ...debris('shell', '#f4f0dc', [0, 1.1, 0], 20, 5, 0.6, 46), ...debris('feather', '#ffffff', [0, 1.2, 0], 18, 4, 0.36, 46)],
    cues: [[10, 'shake', 0.04], [20, 'shake', 0.06], [20, 'word', 'tap', 0.3, 1.7, '#fff2a8'], [32, 'shake', 0.09], [32, 'word', 'TAP', -0.3, 2, '#fff2a8'], [46, 'shake', 0.16], [46, 'flash', '#fff8d0', 1], [46, 'sound', 'super'], [46, 'burst', 0, 1.2, '#fff2a8', 80], [46, 'ring', 0, 1.1, '#fff2a8', 5]] },
  // a swan, in the air, with them in the way of both wings
  { len: 140, sky: 'gold', speed: 0.7,
    cam: [[26, 0.7, 0.7, 4.8, -0.4, 38, 0.12], [64, 0.6, -0.6, 4.4, 0.3, 37, -0.14], [100, 0.6, 0.4, 5, -0.5, 39, 0.1], [139, 0.6, 0, 5.4, 0.8, 39, 0]],
    a: { m: [[0, 'airborne~flying-idle', 20], [26, '5S~great-sword-combo-slash', 44], [36, '5S~great-sword-combo-slash', 58], [54, '5S~great-sword-combo-slash', 100], [64, '5S~great-sword-combo-slash', 117], [80, 'jump~mutant-eagle-jump-blend', 4], [104, 'jump~mutant-eagle-jump-blend', 34], [106, 'jH~great-sword-jump-attack', 46], [122, 'jH~great-sword-jump-attack', 68]], p: [[34, 4.1, 1.0, 0, 34], [62, 4.6, 1.7, 0, 16], [104, 4.5, 3.9, 0, 36], [124, 4.9, 3.3, 0, 18]], face: MAD },
    v: { p: [[30, 5.1, 1.2, 0, 30], [58, 5.5, 2.0, 0, 20], [104, 5.7, 3.3, 0, 38], [139, 5.6, 0, 0, 17]], spin: [[84, TAU * 3, 46], [139, TAU * 4, 17]], face: OUCH },
    hits: [[36, 1.0, false, 'HONK!'], [64, 0.9, true, 'HONK!'], [122, 0.8, true, 'HONK!!']], props: [...debris('feather', '', [5.1, 2, 0], 10, 3, 0.34, 36), ...debris('feather', '', [5.4, 2.8, 0], 12, 3.2, 0.34, 64), ...debris('feather', '', [5.6, 5, 0], 16, 3.4, 0.36, 122)] },
  { len: 136, sky: 'cold', speed: 0.3, cut: 'a shock: from the dive straight to the splash, back on the pond where it began',
    cam: [[0, 0.5, -0.3, 6, 1.6, 40, -0.1, 0.8], [44, 0.2, 0.5, 3.4, -0.1, 32, 0.08, 1.2], [92, 0.3, -0.3, 3.6, 0.1, 32, -0.06, 1.1], [116, 0.5, 0, 5, 0, 32, 0]],
    a: { m: [[0, 'land', 0], [8, 'taunt~battlecry', 12], [60, 'taunt~battlecry', 60], [78, '236S~pull-in-blast-out', 70], [112, '236S~pull-in-blast-out', 92], [122, '236S~pull-in-blast-out', 106]], p: [[0, 0, 0.6, 0], [8, 0, 0, 0, 8]], size: [[0, 1.25, 1], [130, 1, 60]], face: MAD },
    v: { m: [[0, 'down', 10], [40, 'getup', 0], [76, 'getup', 22], [84, 'hitHeavy', 8], [120, 'airHit', 2]], p: [[0, 1.3, 0, 0], [86, 0.95, 0, 0, 30], handback(135, 15)], spin: [[0, 0, 1]], face: OUT },
    hits: [[120, 1.0, true, 'QUAAACK!']],
    props: [...debris('drop', '', [1.3, 0.2, 0], 26, 5.4, 0.22, 1), ...[-1.6, 0.2, 2.2].map((x, i): Prop => ({ k: 'lily', at: [x, 0.05, -1 - i * 0.4], to: [x + (x - 1) * 0.4, 0.05, -1.2 - i * 0.4], size: 0.9, turn: [0, 2, 0] })), ...debris('feather', '', [0.9, 1.1, 0], 14, 3.4, 0.32, 120)],
    cues: [[0, 'hit', 1.3, 0.4, true], [0, 'shake', 0.28], [0, 'sound', 'big'], [0, 'ring', 1.3, 0.05, '#dff4ff', 5], [0, 'flash', '#ffffff', 0.7], [26, 'card', 'UGLY NO MORE.', '#8a7a3c'], [64, 'sound', 'heavy'], [64, 'shake', 0.06], [90, 'sound', 'swing']] },
];

export const SUPERS = { goldilocks: porridgeStorm, snowwhite: poisonedApple, pan: neverGrowUp, redhood: theHunter, star: sweetDreams, wolf: huffAndPuff, pinocchio: liesLiesLies, santa: naughtyOrNice, jack: beanstalk, duckling: uglyNoMore } as const;
