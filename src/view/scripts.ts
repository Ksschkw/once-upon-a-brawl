// The three-bar ultimates of the second five, and every fighter's two scenes put together. The storybook five are in ultras.ts,
// the one-bar supers in supers.ts. Times are frames from the start of the beat, places are metres from where the attacker stood.
import type { CharId } from '../sim/moves';
import type { Beat, Prop } from './reel';
import { clouds, debris, fall, flung, grow, halo, handback, MAD, named, OUCH, OUT, SMUG, SURE, TAU, WIDE } from './scenekit';
import { SUPERS } from './supers';
import { TALES } from './ultras';

// ====================================================================== the Big Bad Wolf: THREE LITTLE PIGS
// Straw and sticks were the one-bar version. This is the house that would not blow down, so he goes in by the chimney, and
// there is a pot on.
const threeLittlePigs: Beat[] = [
  { len: 130, sky: 'night', speed: 0.2,
    cam: [[34, 0, -0.5, 3.6, -0.3, 34, -0.1, 1.3], [72, 0.5, 0.4, 4.0, 0.1, 35, 0.1, 1.2], [104, 0.8, -0.2, 4.8, 0.1, 37, -0.05, 1.1]],
    a: { m: [[0, 'superIntro', 10], [44, 'superIntro', 56], [56, 'superIntro', 64], [60, '5H', 0], [84, '5H', 16], [108, '5H', 30], [112, 'run', 0]], p: [[84, 0.4, 0, 0, 14], [129, 1.0, 0, 0, 16]], face: MAD },
    v: { p: flung(84, 42, 0.95, 3.0, 1.3), face: WIDE }, hits: [[84, 1.1, true, 'OINK.']],
    props: [{ k: 'moon', at: [1, 6, -9], size: 3.6 }, { k: 'pigsign', at: [1.5, 5, -0.7], to: [1.5, 0, -0.7], size: 1.6, from: 30, till: 46, ease: 'in' }, { k: 'pigsign', at: [1.5, 0, -0.7], size: 1.6, from: 40, till: 128 }],
    cues: [...named('#e8a24a'), [46, 'shake', 0.1], [46, 'sound', 'heavy'], [50, 'card', 'ONE LITTLE PIG.', '#a8641c']] },
  // run down on all fours and opened up, left, right, left
  { len: 136, sky: 'forest', speed: 1,
    cam: [[22, 0.5, 0.7, 4.8, -0.3, 39, 0.14, 1.1], [56, 0.7, -0.5, 4.0, 0.3, 36, -0.14, 1.1], [88, 0.7, 0.5, 4.2, 0, 36, 0.12, 1.1], [135, 0.7, -0.2, 5, 0.1, 37, -0.02, 1.1]],
    a: { m: [[0, 'run', 16], [26, '5H~zombie-punching', 16], [44, '5H~zombie-punching', 42], [62, '5H~zombie-punching', 63], [80, '5H~zombie-punching', 84], [96, '5H~zombie-punching', 104], [100, '6S', 0], [114, '6S', 12], [135, '6S', 28]], p: [[40, 2.1, 0, 0, 40], [80, 2.7, 0, 0, 30], [114, 3.2, 0, 0, 14]], face: MAD },
    v: { p: [[58, 3.25, 0, 0, 12], [76, 3.6, 0, 0, 12], [94, 3.9, 0, 0, 12], [137, 6.2, 1.2, 0, 23]], face: OUCH },
    hits: [[44, 1.2, false, 'HUFF'], [62, 1.4, false, 'PUFF'], [80, 1.1, false, 'HUFF'], [114, 1.0, true, 'PUFF!']],
    props: [...[44, 62, 80].map((t, i): Prop => ({ k: 'claw', at: [3.2 + i * 0.3, 1.2, 0.5], size: 1.1, size2: 1.8, rot: [0, 0, i % 2 ? -1 : 0.7], from: t, till: t + 18 })), ...debris('leaf', '#8a5a2c', [2, 0.2, 0], 12, 3.4, 0.24, 6)], cues: [[6, 'dust', 1, 20], [20, 'sound', 'swing']] },
  // the third house is brick. They find this out first
  { len: 132, sky: 'blood', speed: 0.5,
    cam: [[18, 0.9, -0.3, 5.4, 0, 39, -0.1, 1.2], [56, 0.6, 0.5, 4.6, 0.2, 36, 0.1, 1.2], [96, 0.6, -0.5, 4.2, 0.1, 35, -0.1, 1.2], [131, 0.6, 0, 5.4, -0.5, 39, 0, 1.5]],
    a: { m: [[0, '6S', 30], [8, 'run', 0], [34, 'taunt~roar', 20], [74, 'taunt~roar', 60], [80, '5S', 0], [96, '5S', 14], [120, '5S', 30]], p: [[34, 5.2, 0, 0, 30]], face: MAD },
    v: { m: [[0, 'airHit', 14], [16, 'airHit', 2], [44, 'down', 6], [58, 'getup', 4], [78, 'hitHeavy', 6], [96, 'airHit', 2]], p: [[14, 6.9, 1.4, 0, 14], [42, 6.4, 0, 0, 26], [132, 6.4, 4.4, 0, 36]], spin: [[14, TAU, 14]], face: OUCH },
    props: [{ k: 'bricks', at: [8.2, 0, -0.4], size: 3 }, ...debris('brick', '', [7.0, 1.6, 0], 6, 2.6, 0.24, 14)], hits: [[96, 1.0, true, 'FINE. UP!']],
    cues: [[14, 'hit', 6.9, 1.6, true], [14, 'sound', 'big'], [14, 'shake', 0.22], [15, 'word', 'BONK', 6.8, 3, '#ffd978'], [44, 'card', 'BRICKS.', '#a8641c'], [60, 'shake', 0.08]] },
  // over the roof, under the moon, and down the chimney with them
  { len: 136, sky: 'night', speed: 0.6,
    cam: [[30, 0.7, 0.5, 4.8, -0.3, 38, 0.12, 1.1], [70, 0.4, -0.4, 4.4, 0.1, 36, -0.1, 1.2], [104, 0.8, 0.3, 5.4, 0.8, 39, 0.1, 0.9], [135, 0.9, 0, 5, 1.1, 37, 0, 0.8]],
    a: { m: [[0, 'jump~mutant-jumping', 40], [34, 'jump~mutant-jumping', 90], [40, 'throw~grab-and-slam', 20], [60, 'throw~grab-and-slam', 60], [86, 'throw~grab-and-slam', 190], [100, 'throw~grab-and-slam', 211], [135, 'throw~grab-and-slam', 240]], p: [[36, 5.6, 4.6, 0, 36], [84, 6.3, 5.4, 0, 40], [100, 6.4, 3.4, 0, 14]], face: MAD },
    v: { m: [[0, 'airHit', 20], [100, 'airHit', 2]], p: [[36, 6.5, 5.0, 0, 36], [84, 6.9, 6.4, 0, 40], [100, 7.5, 3.6, 0, 14], [124, 7.5, 0.6, 0, 22]], spin: [[40, TAU * 1.5, 40], [84, TAU * 2.5, 30]], face: WIDE },
    props: [{ k: 'bricks', at: [6.6, 0, -0.9], size: 3.6 }, { k: 'chimney', at: [7.5, 0, 0.1], size: 3.6 }, { k: 'moon', at: [6, 8, -8], size: 5, turn: [0, 0.6, 0] }, ...debris('coal', '', [7.5, 3.6, 0.1], 14, 3.6, 0.2, 101)],
    cues: [[20, 'sound', 'swing'], [48, 'card', 'THERE IS ALWAYS A CHIMNEY.', '#a8641c'], [100, 'hit', 7.4, 4, true], [100, 'sound', 'big'], [100, 'shake', 0.2], [124, 'sound', 'heavy'], [124, 'shake', 0.1]] },
  // supper. He gives it a stir, and a taste, and it wants more pepper
  { len: 134, sky: 'ink', cut: 'a shock: from the top of the chimney to the bottom of the pot',
    cam: [[0, 0.7, 0.3, 4.6, 0.8, 35, 0.08, 1], [48, 0.6, -0.5, 3.8, 0.4, 33, -0.1, 1.1], [94, 0.5, 0.4, 3.4, 0.2, 32, 0.1, 1.2], [133, 0.6, 0, 4.4, 0, 35, 0, 1.1]],
    a: { m: [[0, '4S~being-cocky', 10], [60, '4S~being-cocky', 80], [66, 'taunt~taunt', 20], [112, 'taunt~taunt', 70], [118, '2L~stabbing', 10]], p: [[0, 0, 0, 0.1]], face: SMUG }, v: { m: [[0, 'airHit', 16], [133, 'airHit', 50]], p: [[0, 1.5, 2.4, 0], [16, 1.5, 0.65, 0, 16]], spin: [[0, 0, 1]], yaw: [[130, TAU * 2, 110]], face: WIDE },
    props: [{ k: 'bowl', tint: '#3a3440', at: [1.5, 0.6, 0], size: 2.1 }, { k: 'porridge', tint: '#d8602c', at: [1.5, 0.7, 0], size: 2.05, turn: [0, 7, 0], ease: 'lin' }, ...grow('log', '', [[0.9, 0.5, 0.6, 1.4], [1.6, 0.7, 0.7, 1.6], [2.2, 0.4, 0.6, 1.5]], 0), ...debris('drop', '#d8602c', [1.5, 0.9, 0], 14, 3.8, 0.18, 16), ...debris('leaf', '#f08a3c', [1.5, 3, 0.2], 8, 1, 0.22, 50),
      ...Array.from({ length: 8 }, (_, i): Prop => ({ k: 'cloud', tint: '#8a8090', at: [1.2 + (i % 3) * 0.3, 1.1, -0.3], to: [1 + (i % 4) * 0.4, 3.4, -0.6], size: 0.16, size2: 0.8, from: 18 + i * 13, till: 62 + i * 13, ease: 'lin' }))],
    cues: [[16, 'hit', 1.5, 1, true], [16, 'sound', 'big'], [16, 'shake', 0.2], [17, 'word', 'SPLOSH', 1.6, 2.5, '#ff9a5a'], [40, 'card', 'PIG SOUP.', '#a8641c'], [74, 'sound', 'hit'], [84, 'word', 'sniff sniff', 0.3, 2.6, '#f2ead8'], [104, 'card', 'NEEDS TEETH.', '#c22a35'], [126, 'sound', 'swing']] },
  { len: 32, quick: true, sky: 'white', cam: [[8, 0.7, -0.15, 4.2, 0, 37, 0.12, 1.1], [31, 0.7, 0.1, 5, -0.1, 37, -0.02]],
    a: { m: [[0, '6S', 6], [5, '6S', 12], [31, '6S', 24]], p: [[5, 0.4, 0, 0, 5]], paint: '#14070b' }, v: { p: [[31, 2.2, 2.0, 0, 26]], paint: '#d8602c' },
    props: [{ k: 'jaw_top', tint: '#14070b', at: [1.5, 3.8, 0.3], to: [1.5, 1.9, 0.3], size: 3, from: 0, till: 14, ease: 'in' }, { k: 'jaw_bottom', tint: '#14070b', at: [1.5, -0.6, 0.3], to: [1.5, 0.5, 0.3], size: 3, from: 0, till: 14, ease: 'in' }], hits: [[5, 1.0, true]], cues: [[5, 'shake', 0.28], [5, 'ring', 1.5, 1.4, '#14070b', 4]] },
  { len: 130, sky: 'forest', speed: 0.4,
    cam: [[30, 0.7, 0.5, 4.2, -0.2, 36, 0.1, 1.2], [72, 0.3, -0.4, 3.4, -0.2, 34, -0.1, 1.3], [106, 0.5, 0, 5, 0, 34, 0, 0.9]],
    a: { m: [[0, '2H', 14], [14, 'taunt~roar', 70], [66, 'taunt~roar', 140], [80, '2H', 0], [104, '2H', 6], [114, '2H', 11]], p: [[60, 0, 0, 0, 40]], face: MAD }, v: { m: [[0, 'airHit', 14], [34, 'down', 6], [56, 'getup', 4], [84, 'hitHeavy', 6], [114, 'airHit', 2]], p: [[34, 2.0, 0, 0, 22], [90, 0.98, 0, 0, 40], handback(129, 15)], spin: [[34, TAU, 32]], face: OUT },
    props: [...debris('bean', '#fbf4e2', [2, 0.4, 0], 8, 2.6, 0.2, 34), ...fall('leaf', '#8a5a2c', 0.6, 3, 12, 0.26, 1, 129)], hits: [[114, 0.9, true, 'BURP!']], cues: [[34, 'dust', 2, 30], [34, 'sound', 'heavy'], [40, 'card', 'STRINGY.', '#a8641c'], [66, 'shake', 0.1], [90, 'sound', 'swing']] },
];

// ====================================================================== Pinocchio: REAL BOY
// He was promised he would be one if he was good. He has decided not to wait.
const string = (on: 'aHand' | 'aLeft' | 'aKneeR' | 'aKneeL', x: number, till: number): Prop => ({ k: 'string', on, at: [0, 0, 0], to: [x, 4.2, 0], size: 1, till });
const STRINGS = [['aLeft', -0.6], ['aKneeL', -0.25], ['aKneeR', 0.25], ['aHand', 0.6]] as const;
const realBoy: Beat[] = [
  { len: 130, sky: 'stars',
    cam: [[38, 0, 0.5, 3.4, -0.4, 35, 0.1, 1.5], [80, 0.1, -0.4, 3.0, 0, 33, -0.1, 1.3], [112, 0.4, 0.2, 3.8, 0.2, 35, 0.04, 1.2]],
    a: { m: [[0, 'taunt~robot-hip-hop-dance', 60], [70, 'taunt~robot-hip-hop-dance', 200], [76, 'superIntro', 8], [129, 'superIntro', 60]], p: [[40, 0, 0.35, 0, 36], [100, 0, 0.1, 0, 40]], face: { wide: 0.6 } }, v: { m: [[0, 'hitHeavy', 6], [70, 'hitHeavy', 30], [80, 'walkB', 0], [120, 'hitHeavy', 8]], p: [[110, 1.5, 0, 0, 40]], face: WIDE },
    props: [{ k: 'cross', on: 'a', at: [0, 4.2, 0], size: 1.6, turn: [0, 0.8, 0.2], ease: 'io', till: 128 }, ...STRINGS.map(([on, x]) => string(on, x, 130)), { k: 'star', tint: '#9ad8ff', at: [2.6, 5.4, -3], size: 0.2, size2: 1.6, turn: [0, 0, 1], from: 60 }],
    cues: [...named('#e0b070'), [34, 'card', 'WHEN YOU WISH...', '#2a4a9a'], [84, 'sound', 'super'], [84, 'word', '...please?', 0.4, 2.4, '#9ad8ff']] },
  // the strings go one at a time, and every one that goes is a fist let loose
  { len: 138, sky: 'night', speed: 0.6,
    cam: [[22, 0.5, -0.6, 3.8, -0.2, 35, -0.12, 1.2], [54, 0.6, 0.5, 3.6, 0.2, 34, 0.12, 1.2], [86, 0.6, -0.4, 3.8, 0, 35, -0.12, 1.1], [137, 0.9, 0.2, 5, -0.5, 38, 0.04, 1.1]],
    a: { m: [[0, '2H~knee-jabs-to-uppercut', 34], [24, '2H~knee-jabs-to-uppercut', 62], [48, '2H~knee-jabs-to-uppercut', 93], [64, '2H~knee-jabs-to-uppercut', 150], [84, '2H~knee-jabs-to-uppercut', 187], [112, '2H~knee-jabs-to-uppercut', 218], [137, '2H~knee-jabs-to-uppercut', 250]], p: [[24, 0.7, 0, 0, 22], [84, 1.4, 0, 0, 40], [110, 1.8, 0, 0, 16]], face: MAD },
    v: { p: [[44, 1.8, 0, 0, 14], [66, 2.1, 0, 0, 14], [102, 2.6, 0, 0, 14], [139, 2.9, 2.9, 0, 27]], spin: [[139, TAU, 27]], face: OUCH },
    hits: [[24, 1.1, false, 'SNAP'], [48, 1.2, false, 'SNAP'], [84, 1.3, false, 'SNAP'], [112, 1.2, true, 'SNAP!']], props: [...STRINGS.map(([on, x], i) => string(on, x, [24, 48, 84, 112][i]!)), { k: 'cross', at: [0.6, 4.2, 0], to: [0.2, 0.2, 0.8], size: 1.6, turn: [2, 1, 5], from: 100, till: 137, ease: 'in' }], cues: [[8, 'card', 'NO MORE STRINGS.', '#8a5a2c'], [134, 'sound', 'heavy']] },
  // so this is what it is like to be real. There turns out to be a lot of it
  { len: 136, sky: 'gold', speed: 0.5,
    cam: [[26, 0.2, 0.5, 4.2, -0.5, 36, 0.1, 1.5], [60, 0.4, -0.4, 5, -0.2, 38, -0.1, 1.5], [96, 0.6, 0.3, 4.8, 0.1, 37, 0.1, 1.2], [135, 0.7, -0.1, 5.6, 0, 39, 0, 1.0]],
    a: { m: [[0, 'taunt~mutant-flexing-muscles', 30], [50, 'taunt~mutant-flexing-muscles', 100], [56, '63214S~zombie-punching', 24], [72, '63214S~zombie-punching', 42], [88, '63214S~zombie-punching', 63], [100, 'jL~flying-knee-punch-combo', 20], [116, 'jL~flying-knee-punch-combo', 44], [135, 'jL~flying-knee-punch-combo', 62]], p: [[70, 2.1, 0, 0, 14], [116, 2.9, 0.1, 0, 14]], size: [[50, 1.5, 44]], face: { open: 1, smirk: 1 } },
    v: { p: [[44, 3.0, 0.1, 0, 44], [84, 3.5, 0, 0, 12], [102, 3.9, 0.2, 0, 14], [137, 6.4, 1.4, 0, 21]], m: [[0, 'airHit', 16], [44, 'land', 0], [52, 'hitHeavy', 8], [72, 'hit', 2], [88, 'hitHeavy', 2], [116, 'airHit', 2]], spin: [[40, TAU, 2], [137, TAU * 3, 21]], face: WIDE },
    hits: [[72, 1.4, false, 'REAL FISTS!'], [88, 1.3, false, 'REAL KNEES!'], [116, 1.2, true, 'REAL BOY!']], props: [...halo('star', '#9ad8ff', 'a', 1.2, 9, 1, 0.2, 2, 60), ...fall('star', '#fff0a8', 2, 3.6, 14, 0.18, 10, 130)], cues: [[10, 'sound', 'super'], [14, 'card', 'A REAL BOY!', '#e8a00c'], [30, 'shake', 0.08], [48, 'shake', 0.12]] },
  // the sea, which remembers him, and what lives in it
  { len: 146, sky: 'cold', speed: 0.8,
    cam: [[30, 0.7, -0.5, 5.2, 0.4, 38, -0.14, 1.0], [72, 0.8, 0.4, 5.6, 0, 39, 0.12, 1.2], [108, 0.7, -0.2, 6, 0.3, 39, -0.06, 1.2], [137, 0.6, 0.2, 5, 0.1, 37, 0, 1.1]],
    a: { m: [[0, 'run', 0], [30, '6S~great-sword-slide-attack', 10], [84, '6S~great-sword-slide-attack', 70], [90, '22S', 4], [106, '22S', 16], [130, '22S', 34]], p: [[34, 3.6, 0.7, 0, 34], [84, 5.4, 1.0, 0, 50], [106, 6.0, 0.4, 0, 18], [130, 6.0, 0, 0, 14]], face: SURE },
    v: { m: [[0, 'airHit', 22], [60, 'airHit', 4], [106, 'airHit', 2]], p: [[30, 6.8, 0.4, 0, 30], [84, 7.0, 1.4, 0, 50], [137, 8.2, 0.2, 0, 31]], spin: [[90, TAU * 5, 80]], face: WIDE },
    props: [...[0, 1, 2].map((i): Prop => ({ k: 'wave', at: [-3 + i * 1.6, 0.2, -0.7 - i * 0.5], to: [6.2 + i * 1.6, 0.5, -0.7 - i * 0.5], size: 1.6, size2: 3, from: i * 5, till: 112 + i * 8, ease: 'lin' })), { k: 'jaw_bottom', tint: '#3a5a78', at: [7.1, -3, -0.4], to: [7.1, 0, -0.4], size: 4.6, from: 52, till: 106, ease: 'out' }, { k: 'jaw_top', tint: '#3a5a78', at: [7.1, 7, -0.4], to: [7.1, 2.7, -0.4], size: 4.6, from: 60, till: 106, ease: 'in' }, ...debris('drop', '', [7, 1.4, 0], 26, 5.6, 0.26, 106)],
    hits: [[106, 1.1, true, 'SPIT IT OUT!']], cues: [[6, 'sound', 'super'], [24, 'card', 'MIND THE WHALE.', '#1e5fae'], [60, 'shake', 0.12], [60, 'sound', 'heavy'], [92, 'hit', 7, 1.8, false], [92, 'sound', 'heavy'], [106, 'ring', 7, 1.2, '#dff4ff', 5]] },
  { len: 32, quick: true, sky: 'white', cut: 'a shock: from the surf to black and white, the last promise being broken',
    cam: [[0, 0.5, 0.3, 4, 0.1, 35, 0.1, 1.2], [31, 0.6, -0.1, 5, 0, 36, -0.04, 1.1]],
    a: { m: [[0, '236S', 8], [5, '236S', 14], [31, '236S', 30]], p: [[0, 0.1, 0, 0]], size: [[0, 1.5, 1]], paint: '#14070b' }, v: { p: [[0, 1.2, 0, 0], [31, 2.6, 1.6, 0, 26]], spin: [[0, 0, 1]], paint: '#e0a040' },
    hits: [[5, 1.4, true]], cues: [[0, 'sound', 'big'], [5, 'shake', 0.28], [5, 'ring', 1.3, 1.4, '#14070b', 4]] },
  // it wears off. It always does. He is a puppet with a nose, and you are the nearest thing to blame
  { len: 138, sky: 'dream',
    cam: [[32, 0.3, -0.4, 3.6, 0.1, 33, -0.08, 1.2], [78, 0.1, 0.4, 2.5, 0, 31, 0.1, 1.4], [116, 0.5, 0, 4.6, 0.1, 33, 0.02, 0.9]],
    a: { m: [[0, '236S', 32], [8, '5S~arm-stretching', 40], [62, '5S~arm-stretching', 94], [68, 'taunt~taunt-2', 10], [96, 'taunt~taunt-2', 50], [102, '2H~elbow-uppercut-combo', 56], [112, '2H~elbow-uppercut-combo', 67], [122, '2H~elbow-uppercut-combo', 82]], p: [[60, 0, 0, 0, 40]], size: [[60, 1, 50]], face: SMUG },
    v: { m: [[0, 'airHit', 16], [30, 'down', 8], [54, 'getup', 2], [84, 'hitHeavy', 6], [122, 'airHit', 2]], p: [[30, 2.6, 0, 0, 22], [92, 0.98, 0, 0, 44], handback(137, 14)], spin: [[30, TAU, 28]], face: OUCH },
    props: [{ k: 'nose', on: 'aHead', at: [0, 0, 0], size: 0.05, size2: 0.85, from: 66, till: 124 }, ...debris('star', '#9ad8ff', [0, 1.6, 0], 12, 2.4, 0.16, 10), ...debris('leaf', '', [1, 1.2, 0], 12, 3.2, 0.18, 122)], hits: [[122, 1.0, true, 'HONEST!']],
    cues: [[30, 'dust', 2.6, 24], [44, 'card', 'I AM NOT EVEN UPSET.', '#8a5a2c'], [66, 'word', 'sproing', 0.6, 2.2, '#ffd978'], [94, 'sound', 'swing']] },
];

// ====================================================================== Santa: SILENT NIGHT
// All is calm. Then it is not: the sleigh, the sack, the bell, and a chorus line.
const silentNight: Beat[] = [
  { len: 128, sky: 'night',
    cam: [[40, 0, 0.4, 3.0, 0.1, 31, 0.08, 1.3], [78, 0.3, -0.4, 3.2, 0, 32, -0.08, 1.3], [106, 0.5, 0.2, 4.2, 0.1, 35, 0.06, 1.1]],
    a: { m: [[0, 'superIntro', 8], [54, 'superIntro', 60], [62, 'throw~grab-and-slam', 14], [94, 'throw~grab-and-slam', 47], [110, 'throw~grab-and-slam', 94], [127, 'throw~grab-and-slam', 104]], p: [[94, 0.25, 0, 0, 22]], face: SURE }, v: { m: [[0, 'hitHeavy', 6], [60, 'hitHeavy', 30], [94, 'hit', 2], [110, 'airHit', 2]], p: [[106, 1.2, 0.2, 0, 10], [127, 2.5, 0.9, 0, 17]], face: WIDE },
    props: [...fall('drop', '#ffffff', 0.8, 3.2, 26, 0.09, 1, 127), { k: 'bell', at: [0.9, 4.4, -0.6], size: 0.7, turn: [0, 0, 0.5], ease: 'io', till: 90 }], hits: [[94, 1.1, false], [110, 1.2, true]],
    cues: [...named('#ff4a3d'), [32, 'card', 'SILENT NIGHT...', '#2740a0'], [72, 'word', 'shh.', 0.4, 2.6, '#ffffff'], [112, 'word', 'HO!', 1.6, 2.2, '#ff4a3d']] },
  // dashing through them, in a one-man open sleigh
  { len: 138, sky: 'stars', speed: 1,
    cam: [[28, 0.3, -0.6, 5.4, 0.2, 38, -0.14, 1.1], [66, 0.5, 0.4, 5.2, 0, 38, 0.14, 1.1], [100, 0.6, -0.3, 5.4, 0.3, 39, -0.1, 1.1], [137, 0.8, 0.1, 5.4, 0.3, 38, 0, 1.1]],
    a: { m: [[0, 'jump~joyful-jump', 20], [28, '2H~boxing', 10], [66, '2H~boxing', 60], [74, '5H', 2], [88, '5H', 15], [118, '5H', 32]], p: [[30, -0.6, 1.1, 0, 30], [88, 2.9, 1.5, 0, 52], [137, 5.0, 2.4, 0, 44]], spin: [[60, -0.15, 20], [120, 0, 30]], face: MAD },
    v: { p: [[30, 3.2, 0, 0, 30], [80, 4.1, 0.9, 0, 40], [137, 6.0, 3.0, 0, 49]], m: [[0, 'airHit', 20], [34, 'hitHeavy', 6], [60, 'walkB', 0], [88, 'airHit', 2]], spin: [[137, TAU * 2, 49]], face: WIDE },
    props: [{ k: 'sleigh', on: 'a', at: [0.1, -0.45, 0], size: 1.55, from: 8, till: 137 }, ...halo('star', '#ffe9a0', 'a', 0.2, 8, 1.6, 0.14, 12, 130), ...clouds(2, 0, 4, 5, 3).map((c) => ({ ...c, at: [c.at[0], c.at[1], c.at[2] - 2.5] as [number, number, number] }))], hits: [[88, 1.0, true, 'ON, DASHER!']], cues: [[14, 'sound', 'super'], [22, 'card', 'DASHING THROUGH THE FOE', '#b0182a'], [56, 'sound', 'swing'], [120, 'sound', 'swing']] },
  // everything on the list, in order, from a height
  { len: 134, sky: 'heavens', speed: 0.6,
    cam: [[28, 0.7, 0.5, 5, 0.6, 37, 0.12, 1.0], [64, 0.8, -0.4, 4.8, 0.2, 36, -0.12, 1.0], [100, 0.8, 0.2, 5.2, 0.5, 37, 0.08, 1.0], [133, 0.6, -0.2, 5, 0.1, 36, 0, 1.1]],
    a: { m: [[0, '22S~throwing', 84], [30, '22S~throwing', 122], [40, '22S~throwing', 90], [60, '22S~throwing', 122], [70, '22S~throwing', 90], [92, '22S~throwing', 122], [133, '22S~throwing', 170]], p: [[60, 4.8, 2.0, 0, 60], [128, 4.4, 0, 0, 36]], face: SURE },
    v: { m: [[0, 'airHit', 14], [36, 'airHit', 2], [66, 'airHit', 2], [98, 'airHit', 2], [124, 'down', 6]], p: [[34, 6.4, 2.2, 0, 34], [64, 6.6, 1.7, 0, 20], [96, 6.8, 1.2, 0, 20], [124, 7.0, 0, 0, 22]], spin: [[124, TAU * 4, 120]], face: OUCH },
    props: [...[['#c22a35', 24, 36], ['#2a7a3c', 54, 66], ['#e8a00c', 86, 98]].map(([tint, from, till], i): Prop => ({ k: 'gift', tint: tint as string, at: [5.2, 3.5 - i * 0.4, 0.1], to: [6.4 + i * 0.2, 3.0 - i * 0.5, 0], size: 0.5, size2: 0.9 + i * 0.4, turn: [4, 5, 2], from: from as number, till: till as number, ease: 'in' })), ...debris('coal', '', [6.5, 3, 0], 10, 3.4, 0.22, 36), ...debris('gift', '#2a7a3c', [6.6, 2.6, 0], 8, 3.4, 0.2, 66), ...debris('gift', '#e8a00c', [6.8, 2, 0], 12, 4, 0.24, 98), ...clouds(6, 0.5, 6, 8, 5)],
    cues: [[4, 'card', 'ONE FOR YOU.', '#b0182a'], ...[36, 66, 98].flatMap((t, i): Beat['cues'] & object => [[t, 'hit', 6.4 + i * 0.2, 3 - i * 0.5, i === 2], [t, 'sound', i === 2 ? 'big' : 'heavy'], [t, 'shake', 0.08 + i * 0.05]]), [72, 'card', 'AND ONE FOR YOU.', '#1f7a42'], [124, 'dust', 7, 30], [124, 'sound', 'heavy']] },
  // the bell comes down over them, and he plays it
  { len: 134, sky: 'cold', speed: 0.2,
    cam: [[24, 0.9, -0.4, 4.8, -0.3, 37, -0.1, 1.5], [54, 0.8, 0.4, 4.2, 0.1, 35, 0.1, 1.2], [90, 0.7, -0.4, 4.0, 0.1, 34, -0.12, 1.2], [133, 0.7, 0.1, 5, 0, 36, 0, 1.1]],
    a: { m: [[0, 'walkF', 0], [36, '2H~elbow-uppercut-combo', 42], [58, '2H~elbow-uppercut-combo', 67], [72, '22H', 5], [84, '22H', 17], [96, '6S', 0], [114, '6S', 16], [133, '6S', 30]], p: [[52, 5.8, 0, 0, 50]], face: MAD },
    v: { m: [[0, 'down', 14], [20, 'getup', 10], [40, 'hitHeavy', 8], [133, 'hitHeavy', 20]], p: [[40, 7.0, 0, 0, 10]], face: WIDE },
    props: [{ k: 'bell', at: [7.0, 10, 0], to: [7.0, 0.95, 0], size: 2.9, from: 4, till: 41, ease: 'in' }, { k: 'bell', at: [7.0, 0.95, 0], size: 2.9, rot: [0, 0, 0], turn: [0, 0, 0.2], from: 34, till: 59 }, { k: 'bell', at: [7.0, 0.95, 0], size: 2.9, rot: [0, 0, 0.2], turn: [0, 0, -0.45], from: 51, till: 86 }, { k: 'bell', at: [7.0, 0.95, 0], size: 2.9, rot: [0, 0, -0.25], turn: [0, 0, 0.6], from: 78, till: 123 }],
    hits: [[58, 1.3, false, 'DING'], [84, 1.3, false, 'DONG'], [114, 1.2, true, 'BONG!!']], cues: [[41, 'sound', 'big'], [41, 'shake', 0.24], [41, 'dust', 7, 40], [44, 'card', 'HOLY NIGHT.', '#2740a0'], ...[58, 84, 114].map((t, i) => [t, 'ring', 7, 1.2, '#ffe9a0', 2.5 + i] as [number, 'ring', number, number, string, number])] },
  // and the big finish: a chorus line of one
  { len: 134, sky: 'gold', speed: 0.4, cut: 'a shock: the curtain goes up, and he is already kicking',
    cam: [[0, 0.4, 0.5, 4.4, 0.2, 35, 0.1, 1.1], [44, 0.5, -0.4, 3.8, -0.1, 34, -0.1, 1.1], [92, 0.5, 0.4, 4.0, 0.1, 34, 0.1, 1.1], [133, 0.5, -0.1, 4.6, 0, 35, 0, 1.1]],
    a: { m: [[0, 'taunt~can-can', 40], [36, 'taunt~can-can', 81], [84, 'taunt~can-can', 182], [106, 'taunt~can-can', 200], [110, '5H', 2], [133, '5H', 11]], p: [[0, 0, 0, 0]], face: SMUG }, v: { p: [[0, 0.95, 0, 0], [58, 1.25, 0.5, 0, 22], [80, 0.95, 0, 0, 20], [108, 1.3, 0.4, 0, 22], [130, 1.0, 0, 0, 20]], spin: [[0, 0, 1], [80, TAU, 40]], face: OUCH },
    props: [...[-2.4, -1.2, 2.4, 3.6].map((x, i): Prop => ({ k: 'cane', at: [x, 0.9, -1.4 - (i % 2) * 0.4], size: 1.9, rot: [0, 0, -0.2], turn: [0, 0, 0.4], ease: 'io' })), ...fall('gift', '#c22a35', 0.6, 3.4, 8, 0.22, 4, 130), ...fall('star', '#ffffff', 0.6, 3.2, 12, 0.16, 1, 130)],
    hits: [[36, 1.2, true, 'JINGLE!'], [84, 1.2, true, 'JANGLE!']], cues: [[0, 'flash', '#fff0c0', 0.9], [0, 'sound', 'super'], [10, 'card', 'ALTOGETHER NOW!', '#b0182a'], [118, 'sound', 'swing']] },
  { len: 34, quick: true, sky: 'white', cam: [[8, 0.6, 0.2, 4.4, -0.1, 37, 0.1, 1.1], [33, 0.6, -0.1, 5, 0.1, 36, -0.03, 1.0]],
    a: { m: [[0, '5H', 11], [4, '5H', 15], [33, '5H', 28]], paint: '#14070b' }, v: { p: [[33, 2.2, 1.6, 0, 28]], paint: '#c8202f' }, hits: [[4, 1.2, true]], cues: [[4, 'shake', 0.28], [4, 'ring', 1, 1.2, '#14070b', 4]] },
  { len: 128, sky: 'night',
    cam: [[34, 0.4, 0.4, 3.8, 0, 33, 0.08, 1.2], [78, 0.3, -0.3, 3.0, 0, 31, -0.08, 1.2], [104, 0.5, 0, 4.8, 0.1, 33, 0, 0.8]],
    a: { m: [[0, 'taunt~threatening', 20], [66, 'taunt~threatening', 90], [74, '2H', 0], [100, '2H', 5], [112, '2H', 10]], p: [[50, 0, 0, 0, 40]], face: SURE }, v: { m: [[0, 'airHit', 18], [26, 'down', 6], [50, 'getup', 4], [78, 'hitHeavy', 6], [112, 'airHit', 2]], p: [[26, 2.4, 0, 0, 20], [88, 0.98, 0, 0, 44], handback(127, 15)], spin: [[26, TAU * 2, 24]], face: OUT },
    props: [...fall('drop', '#ffffff', 0.6, 3.2, 26, 0.09, 1, 127), ...debris('star', '#ffe9a0', [1, 1, 0], 14, 3.6, 0.2, 112)], hits: [[112, 1.0, true, 'GOODNIGHT!']], cues: [[26, 'dust', 2.4, 24], [44, 'card', 'ALL IS CALM.', '#2740a0'], [88, 'sound', 'swing']] },
];

// ====================================================================== Jack: FEE FI FO FUM
// The giant never did find out who was stealing from him. Jack is about to point.
const stamp = (x: number, from: number, land: number, till: number, size = 4.2): Prop[] => [{ k: 'foot', solid: true, at: [x, 15, -0.1], to: [x, 0.15, -0.1], size, from, till: land, ease: 'in' }, { k: 'foot', solid: true, at: [x, 0.15, -0.1], to: [x, 9, -0.1], size, from: land, till, ease: 'in' }];
const feeFiFoFum: Beat[] = [
  { len: 128, sky: 'forest',
    cam: [[36, 0, -0.5, 3.0, 0.1, 32, -0.1, 1.15], [72, 0.4, 0.4, 3.4, 0.2, 33, 0.1, 1.1], [104, 0.8, -0.1, 4.6, 0, 36, -0.04]],
    a: { m: [[0, 'taunt~threatening', 20], [52, 'taunt~threatening', 76], [58, '5S~heavy-weapon-swing', 130], [88, '5S~heavy-weapon-swing', 171], [120, '5S~heavy-weapon-swing', 206]], p: [[88, 0.4, 0, 0, 16]], face: SURE }, v: { p: flung(88, 42, 0.95, 2.6, 1.2), face: OUCH },
    props: [{ k: 'axe', on: 'aHand', at: [0.1, 0.25, 0], size: 1.5, rot: [0, 0, 0.6], from: 50, till: 120 }, { k: 'egg', tint: '#ffd23a', at: [0.4, 1.5, 0.3], to: [0.4, 1.6, 0.3], arc: 0.6, size: 0.3, turn: [0, 6, 0], from: 10, till: 54 }, ...fall('leaf', '', 0.8, 3, 10, 0.26, 4, 126)], hits: [[88, 1.2, true, 'FEE!']],
    cues: [...named('#7ed957'), [26, 'card', 'HE IS LOOKING FOR THIS.', '#3f7a2c'], [58, 'shake', 0.08], [58, 'sound', 'heavy'], [118, 'shake', 0.12], [118, 'sound', 'heavy']] },
  // something at the top of the beanstalk has noticed
  { len: 138, sky: 'heavens', speed: 0.4,
    cam: [[26, 0.8, 0.5, 5, -0.4, 38, 0.1, 1.5], [54, 0.9, -0.2, 6, 0.1, 40, -0.06, 1.3], [94, 0.7, 0.4, 4.8, 0.1, 37, 0.1, 1.1], [137, 0.7, -0.2, 5.6, 0, 39, 0, 1.2]],
    a: { m: [[0, '4S~goalie-throw', 20], [40, '4S~goalie-throw', 70], [52, 'taunt~standing-yell', 30], [94, 'taunt~standing-yell', 90], [98, '22H', 2], [112, '22H', 11], [134, '22H', 28]], p: [[40, 0.6, 0, 0.2, 30], [110, 2.3, 0, 0, 22]], face: WIDE },
    v: { m: [[0, 'airHit', 30], [10, 'down', 8], [34, 'getup', 6], [52, 'down', 2], [84, 'getup', 4], [104, 'hitHeavy', 6], [112, 'airHit', 2]], p: [[40, 3.2, 0, 0, 20], [138, 4.4, 2.2, 0, 26]], spin: [[138, TAU, 26]], face: WIDE },
    props: [...stamp(3.2, 8, 52, 100), ...debris('rock', '#6a8a4a', [3.2, 0.1, 0], 20, 5, 0.34, 52), ...grow('stalk', '', [[-2.4, -2.4, 9], [6.4, -3, 11]], 0)], hits: [[112, 1.1, true, 'FI!']],
    cues: [[8, 'sound', 'swing'], [20, 'card', 'UP HERE!', '#3f7a2c'], [52, 'hit', 3.2, 0.5, true], [52, 'sound', 'big'], [52, 'shake', 0.34], [52, 'dust', 3.2, 60], [52, 'ring', 3.2, 0.05, '#bff0a0', 6], [54, 'word', 'WRONG ONE!', 0.8, 2.6, '#7ed957']] },
  // he puts the treasure in their arms, where it can be seen from a long way up
  { len: 134, sky: 'gold', speed: 0.3,
    cam: [[30, 0.7, -0.5, 4.8, 0.2, 36, -0.12, 1.1], [66, 0.8, 0.4, 4.0, 0, 34, 0.1, 1.1], [100, 0.7, -0.3, 4.4, 0.3, 35, -0.1, 1.1], [133, 0.8, 0.1, 5, -0.2, 37, 0, 1.2]],
    a: { m: [[0, 'run', 0], [26, '236S~pull-plant', 150], [60, '236S~pull-plant', 205], [76, '236S~pull-plant', 231], [92, '6S', 2], [108, '6S', 20], [130, '6S', 34]], p: [[28, 4.2, 0, 0, 28], [106, 4.7, 0, 0, 14]], face: SURE },
    v: { m: [[0, 'airHit', 14], [60, 'airHit', 30], [84, 'land', 0], [92, 'hitHeavy', 8], [108, 'airHit', 2]], p: [[24, 5.1, -1.0, 0, 24], [60, 5.1, -1.0, 0], [76, 5.2, 1.4, 0, 16], [92, 5.6, 0, 0, 14], [135, 7.2, 0.9, 0, 27]], spin: [[24, 0, 20], [76, TAU * 2, 16], [135, TAU * 3, 27]], face: OUCH },
    props: [...debris('rock', '#c4862c', [5.1, 0.1, 0], 12, 3.4, 0.24, 24), ...debris('rock', '#c4862c', [5.1, 0.1, 0], 14, 4, 0.26, 62), ...[0, 1, 2, 3, 4, 5].map((i): Prop => ({ k: i % 2 ? 'crown' : 'egg', tint: '#ffd23a', at: [5.2 + (i % 3) * 0.5 - 0.5, 6 + i, 0.3 - (i % 3) * 0.4], v: [0.2 * (i - 2), -1, 0], size: 0.45, turn: [4, 3, 2], from: 60 + i * 6, till: 133 }))], hits: [[108, 1.2, true, 'FO!']],
    cues: [[24, 'sound', 'heavy'], [24, 'shake', 0.1], [34, 'card', 'PLANTED YOU.', '#3f7a2c'], [62, 'sound', 'super'], [64, 'word', 'POP!', 5.2, 2.6, '#ffd23a'], [92, 'card', 'CATCH!', '#e8a00c']] },
  // three good swings to keep them where they are
  { len: 136, sky: 'forest', speed: 0.6,
    cam: [[24, 0.7, 0.6, 4.4, 0, 36, 0.12, 1.1], [58, 0.7, -0.4, 4.0, 0.3, 35, -0.12, 1.1], [94, 0.7, 0.4, 4.2, 0, 36, 0.1, 1.1], [135, 0.6, -0.2, 5, -0.3, 38, -0.02, 1.2]],
    a: { m: [[0, 'run', 10], [26, '5H', 4], [36, '5H', 15], [54, '2H', 4], [62, '2H', 10], [76, '2H', 24], [94, '22S~stomp', 30], [112, '22S~stomp', 52], [135, '22S~stomp', 76]], p: [[34, 6.8, 0, 0, 32], [74, 7.3, 0, 0, 14], [110, 7.8, 0, 0, 16]], face: MAD },
    v: { p: [[28, 7.8, 0, 0, 26], [50, 8.1, 0, 0, 14], [90, 8.5, 0.6, 0, 14], [108, 8.6, 0, 0, 14]], m: [[0, 'airHit', 20], [28, 'hitHeavy', 6], [36, 'hit', 2], [62, 'hitHeavy', 2], [76, 'airHit', 2], [108, 'down', 6]], spin: [[28, TAU * 1, 20]], face: OUCH },
    props: [{ k: 'axe', on: 'aHand', at: [0.1, 0.25, 0], size: 1.5, rot: [0, 0, 0.8], turn: [0, 0, -2], from: 20, till: 80 }, ...debris('log', '', [8, 0.6, 0], 8, 3.2, 0.34, 36), ...debris('log', '', [8.3, 0.8, 0], 10, 3.6, 0.34, 76), ...debris('rock', '#5a4a34', [8.6, 0.1, 0], 12, 3.8, 0.28, 112)],
    hits: [[36, 1.1, false, 'CHOP'], [62, 0.9, false, 'CHOP'], [76, 1.0, true, 'CHOP!'], [112, 0.4, true, 'STAY.']], cues: [[10, 'sound', 'swing']] },
  // the light goes. He steps back, politely
  { len: 124, sky: 'ink',
    cam: [[36, 0.8, 0.3, 4.2, 0.6, 35, 0.08, 0.9], [80, 0.6, -0.3, 5.4, 0.2, 38, -0.08, 1.4], [116, 0.7, 0.1, 6.2, 0, 40, 0, 1.4]],
    a: { m: [[0, 'walkB', 0], [40, 'taunt~taunt-4', 10], [123, 'taunt~taunt-4', 94]], p: [[50, 6.2, 0, 0.2, 48]], face: SMUG }, v: { m: [[0, 'down', 20], [40, 'getup', 2], [80, 'getup', 22], [86, 'hitHeavy', 8]], face: WIDE },
    props: [{ k: 'egg', tint: '#ffd23a', at: [6.5, 1.6, 0.2], to: [8.5, 1.2, 0.3], arc: 1.2, size: 0.36, turn: [0, 4, 6], from: 44, till: 84, ease: 'lin' }, { k: 'foot', solid: true, at: [8.6, 14, -0.1], to: [8.6, 6.5, -0.1], size: 5.6, from: 70, till: 160, ease: 'lin' }],
    cues: [[14, 'shake', 0.1], [14, 'sound', 'heavy'], [38, 'shake', 0.14], [38, 'sound', 'heavy'], [52, 'card', 'HE HAS IT, SIR.', '#3f7a2c'], [84, 'word', '...oh', 8.7, 2.5, '#ffd23a'], [108, 'sound', 'super']] },
  { len: 34, quick: true, sky: 'white', cam: [[10, 0.6, -0.1, 6, 0, 40, 0.08, 1.3], [33, 0.6, 0.2, 5.6, 0.1, 38, -0.03, 1.2]],
    a: { m: [[0, 'taunt~taunt-4', 94], [8, '2L~stabbing', 20]], paint: '#14070b' }, v: { m: [[0, 'hitHeavy', 4], [6, 'down', 2]], paint: '#3f9a1c' }, props: [{ k: 'foot', solid: true, at: [8.6, 8, -0.1], to: [8.6, 0.1, -0.1], size: 5.6, from: 0, till: 6, ease: 'lin' }, { k: 'foot', solid: true, at: [8.6, 0.1, -0.1], size: 5.6, from: 5, till: 70 }],
    cues: [[6, 'hit', 8.5, 0.9, true], [6, 'sound', 'big'], [6, 'shake', 0.36], [6, 'ring', 8.6, 0.05, '#14070b', 7]] },
  // what is left of them peels off the sole
  { len: 132, sky: 'forest', cut: 'a shock: from under the foot to the foot of the beanstalk, where this started',
    cam: [[0, 0.5, -0.4, 4.6, 0.5, 35, -0.08, 0.9], [44, 0.6, 0.4, 3.4, 0.1, 32, 0.1, 1.0], [86, 0.2, -0.3, 3.2, 0, 32, -0.08, 1.2], [112, 0.5, 0, 4.8, 0, 33, 0, 0.8]],
    a: { m: [[0, 'walkF', 0], [30, 'taunt~threatening', 40], [72, 'taunt~threatening', 84], [80, '5H~hook-punch', 4], [98, '2H', 2], [116, '2H', 10]], p: [[0, -0.4, 0, 0], [40, 0, 0, 0, 36]], face: SURE }, v: { m: [[0, 'down', 12], [40, 'getup', 0], [78, 'getup', 22], [84, 'hitHeavy', 8], [116, 'airHit', 2]], p: [[0, 1.5, 0, 0], [84, 0.98, 0, 0, 40], handback(131, 15)], spin: [[0, 0, 1]], face: OUT },
    props: [...grow('stalk', '', [[2.6, -1.6, 10]], 0), ...debris('rock', '#5a4a34', [1.5, 0.2, 0], 12, 3, 0.26, 0), ...fall('leaf', '', 0.8, 3.2, 14, 0.28, 1, 131), ...debris('egg', '#ffd23a', [1, 1, 0], 6, 3.2, 0.24, 116)], hits: [[116, 1.0, true, 'FUM!']], cues: [[0, 'dust', 1.5, 50], [0, 'flash', '#fff8d0', 0.6], [34, 'card', 'FINDERS KEEPERS.', '#3f7a2c'], [86, 'sound', 'swing']] },
];

// ====================================================================== the Ugly Duckling: SWAN SONG
// A ballet in five movements for one very large bird. The programme says nobody is hurt. The programme is wrong.
const swanSong: Beat[] = [
  { len: 130, sky: 'dream',
    cam: [[40, 0, -0.5, 3.4, 0.3, 33, -0.08, 1.2], [80, 0.4, 0.4, 3.6, 0, 33, 0.1, 1.2], [108, 0.7, -0.1, 4.6, 0.1, 36, -0.04, 1.1]],
    a: { m: [[0, 'taunt~quick-formal-bow', 20], [66, 'taunt~quick-formal-bow', 90], [72, '5S~great-sword-combo-slash', 24], [96, '5S~great-sword-combo-slash', 58], [129, '5S~great-sword-combo-slash', 84]], p: [[94, 0.3, 0, 0, 18]], face: SMUG }, v: { p: [[116, 1.9, 0, 0, 20]], m: [[0, 'hitHeavy', 6], [66, 'hitHeavy', 30], [96, 'hit', 2]], face: WIDE },
    props: [...fall('feather', '', 0.7, 3, 14, 0.3, 4, 128), ...[-1.8, 3.2].map((x): Prop => ({ k: 'lantern', at: [x, 0.3, 0.2], size: 0.5 }))], hits: [[96, 1.2, true, 'HONK.']], cues: [...named('#fff2a8'), [40, 'card', 'THE FIRST MOVEMENT.', '#6a4aa8'], [72, 'sound', 'swing']] },
  // the pirouette: it starts with them watching and ends with them in it
  { len: 138, sky: 'stars', speed: 0.8,
    cam: [[30, 0.5, 0.6, 4.4, 0.3, 36, 0.12, 1.1], [66, 0.5, -0.5, 4.6, -0.2, 37, -0.12, 1.2], [104, 0.6, 0.5, 5, 0.5, 38, 0.12, 1.1], [137, 0.6, -0.1, 5.2, 0, 38, 0, 1.1]],
    a: { m: [[0, '22S~spin-in-place', 10], [120, '22S~spin-in-place', 200], [124, '6S~spinning-back-kick', 94], [130, '6S~spinning-back-kick', 104]], p: [[50, 1.0, 0.2, 0, 46], [120, 1.8, 1.6, 0, 60]], yaw: [[118, TAU * 4, 110]], face: MAD },
    v: { m: [[0, 'hitHeavy', 10], [40, 'airHit', 4], [66, 'airHit', 4], [92, 'airHit', 4]], p: [[34, 2.0, 0.2, 0, 20], [62, 2.35, 1.0, 0.4, 22], [90, 2.5, 1.6, -0.4, 22], [124, 2.9, 2.0, 0, 28]], spin: [[124, TAU * 4, 90]], face: WIDE },
    hits: [[38, 1.0, false, 'ONE'], [66, 0.9, false, 'TWO'], [92, 0.8, false, 'THREE']], props: [...halo('feather', '', 'a', 0.4, 12, 1.0, 0.5, 6, 130), ...halo('feather', '#fff2a8', 'a', 1.3, 12, 1.4, 0.5, 26, 136)], cues: [[4, 'sound', 'super'], [12, 'card', 'PIROUETTE!', '#6a4aa8'], [116, 'sound', 'swing']] },
  // every feather he has, all at once, in their direction
  { len: 136, sky: 'gold', speed: 0.7,
    cam: [[20, 0.6, -0.4, 4.8, 0.1, 37, -0.1, 1.1], [58, 0.8, 0.5, 4.6, 0.3, 36, 0.12, 1.1], [96, 0.7, -0.4, 5.2, -0.2, 38, -0.1, 1.1], [135, 0.6, 0.1, 5.4, -0.4, 39, 0, 1.2]],
    a: { m: [[0, '6S~spinning-back-kick', 106], [6, '6S~spinning-back-kick', 112], [24, '6S~spinning-back-kick', 140], [28, '236S~wide-arm-spell-casting', 40], [96, '236S~wide-arm-spell-casting', 130], [104, 'jump~mutant-jumping', 60], [135, 'jump~mutant-jumping', 92]], p: [[30, 1.8, 0, 0, 22], [135, 4.4, 2.2, 0, 32]], face: MAD },
    v: { m: [[0, 'airHit', 12], [6, 'airHit', 2], [34, 'land', 0], [44, 'hitHeavy', 4], [62, 'hit', 2], [80, 'hitHeavy', 2], [98, 'airHit', 2]], p: [[34, 4.6, 0, 0, 28], [90, 5.0, 0, 0, 40], [135, 5.4, 2.8, 0, 37]], spin: [[34, TAU * 5, 28], [135, TAU * 6, 37]], face: OUCH },
    hits: [[6, 0.8, true, 'FOUR!']],
    props: Array.from({ length: 24 }, (_, i): Prop => ({ k: 'feather', tint: i % 3 ? '#ffffff' : '#fff2a8', at: [2.3, 1.2 + (i % 5) * 0.2, 0.3 - (i % 4) * 0.2], to: [5.4, 0.6 + (i % 6) * 0.28, 0.4 - (i % 4) * 0.25], size: 0.75, rot: [0.5, 0, -1.57], from: 38 + i * 2.4, till: 50 + i * 2.4, ease: 'lin' })).concat(debris('feather', '', [4.8, 1.2, 0], 18, 3.2, 0.3, 98)),
    cues: [[34, 'card', 'WITH FEELING!', '#e8a00c'], ...[50, 62, 80, 98].flatMap((t, i): Beat['cues'] & object => [[t, 'hit', 4.6 + i * 0.1, 1.1 + (i % 2) * 0.3, i === 3], [t, 'sound', i === 3 ? 'big' : 'heavy'], [t, 'shake', 0.05 + i * 0.03]])] },
  // the pas de deux. He leads
  { len: 140, sky: 'heavens', speed: 0.8,
    cam: [[30, 0.5, 0.6, 5, -0.4, 38, 0.14, 1.1], [68, 0.5, -0.5, 4.8, 0.3, 37, -0.14, 1.1], [104, 0.5, 0.3, 5.2, 0.5, 38, 0.1, 1.1], [139, 0.4, -0.3, 4.4, -0.1, 35, -0.04, 1.2]],
    a: { m: [[0, 'airborne~flying-idle', 20], [28, '5S~two-hand-club-combo', 66], [44, '5S~two-hand-club-combo', 89], [62, '5S~two-hand-club-combo', 128], [78, '5S~two-hand-club-combo', 149], [94, 'super~big-front-flip', 30], [112, 'super~big-front-flip', 64], [139, 'super~big-front-flip', 94]], p: [[42, 4.9, 4.2, 0, 42], [78, 5.2, 5.8, 0, 32], [110, 5.4, 7.0, 0, 28]], face: SMUG },
    v: { p: [[42, 5.9, 4.4, 0, 42], [76, 6.2, 6.0, 0, 30], [108, 6.4, 7.0, 0, 28], [139, 6.4, 4.6, 0, 27]], spin: [[76, TAU * 7, 30], [139, TAU * 9, 60]], face: WIDE },
    hits: [[44, 1.0, false, 'AND LIFT'], [78, 0.9, false, 'AND LIFT'], [112, 0.9, true, 'AND DROP!']], props: [...clouds(5.6, 2, 9, 14, 2), ...debris('feather', '', [6, 5.4, 0], 10, 3, 0.3, 44), ...debris('feather', '', [6.2, 7, 0], 12, 3, 0.3, 78)], cues: [[8, 'sound', 'super'], [10, 'card', 'PAS DE DEUX.', '#1e5fae']] },
  // a spotlight, one feather, not a sound in the house
  { len: 126, sky: 'ink', cut: 'a shock: the lights go out in the middle of the fall',
    cam: [[0, 0, 0.3, 3.0, -0.3, 32, 0.06, 1.4], [50, 0, -0.3, 2.5, -0.1, 31, -0.06, 1.5], [104, 0.3, 0.3, 3.8, 0.1, 34, 0.08, 1.2]],
    a: { m: [[0, 'taunt~waving-both-hands', 20], [66, 'taunt~waving-both-hands', 90], [72, '236S~pull-in-blast-out', 40], [125, '236S~pull-in-blast-out', 82]], p: [[0, 0, 0, 0]], face: { blink: 1 } }, v: { m: [[0, 'airHit', 20], [60, 'airHit', 52], [70, 'down', 6], [100, 'getup', 4]], p: [[0, 2.0, 2.4, 0], [66, 1.2, 0, 0, 60]], spin: [[0, 0, 1], [66, TAU, 60]], face: WIDE },
    props: [{ k: 'feather', at: [0.4, 4, 0.6], to: [0.5, 0.6, 0.6], size: 0.5, turn: [1, 4, 3], ease: 'lin', till: 110 }, ...fall('star', '#fff2a8', 0.4, 2.6, 10, 0.08, 10, 120)],
    cues: [[0, 'flash', '#14070b', 0.8], [24, 'card', '...AND THE FINALE.', '#6a4aa8'], [66, 'dust', 1.2, 20], [66, 'sound', 'hit'], [84, 'word', 'quack.', 0.2, 2.5, '#fff2a8'], [112, 'shake', 0.06]] },
  { len: 34, quick: true, sky: 'white', cam: [[8, 0.6, -0.1, 4.4, -0.1, 37, 0.1, 1.2], [33, 0.7, 0.2, 5.2, 0.2, 37, -0.04, 1.1]],
    a: { m: [[0, '236S~pull-in-blast-out', 84], [5, '236S~pull-in-blast-out', 102], [33, '236S~pull-in-blast-out', 130]], size: [[6, 1.4, 6]], paint: '#14070b' }, v: { m: [[0, 'hitHeavy', 2], [5, 'airHit', 2]], p: [[33, 2.6, 2.2, 0, 27]], paint: '#e8a00c' },
    hits: [[5, 1.0, true]], props: debris('feather', '#14070b', [0.6, 1.2, 0], 30, 6, 0.4, 5, 120), cues: [[5, 'shake', 0.34], [5, 'ring', 0.6, 1.2, '#14070b', 5]] },
  { len: 134, sky: 'cold', speed: 0.2,
    cam: [[30, 0.6, 0.5, 4.6, 0.4, 36, 0.1, 1.0], [74, 0.2, -0.4, 3.4, 0, 33, -0.08, 1.2], [108, 0.5, 0, 5, 0, 33, 0, 0.8]],
    a: { m: [[0, 'taunt~battlecry', 10], [60, 'taunt~battlecry', 76], [68, 'win~victory-idle', 4], [84, '2H~uppercut', 4], [108, '2H', 4], [118, '2H', 10]], size: [[70, 1, 50]], face: SURE }, v: { m: [[0, 'airHit', 20], [34, 'down', 6], [56, 'getup', 2], [86, 'hitHeavy', 6], [118, 'airHit', 2]], p: [[34, 2.4, 0, 0, 26], [96, 0.98, 0, 0, 50], handback(133, 15)], spin: [[34, TAU * 3, 32]], face: OUT },
    props: [...debris('drop', '', [2.4, 0.2, 0], 24, 5, 0.22, 34), ...[-1.4, 0.4, 2.6].map((x, i): Prop => ({ k: 'lily', at: [x, 0.05, -0.9 - i * 0.4], size: 0.9, turn: [0, 2, 0] })), ...[0, 1, 2, 3, 4].map((i): Prop => ({ k: 'heart', tint: '#ff7a9a', at: [-1 + i * 0.8, 4, 0.4], v: [0.1, -1, 0], g: 0.6, size: 0.24, turn: [0, 5, 1], from: 44 + i * 7, till: 133 })), ...debris('feather', '', [1, 1, 0], 16, 3.6, 0.32, 118)],
    hits: [[118, 1.0, true, 'ENCORE!']], cues: [[34, 'hit', 2.4, 0.4, true], [34, 'sound', 'big'], [34, 'shake', 0.2], [34, 'ring', 2.4, 0.05, '#dff4ff', 4], [48, 'card', 'BRAVO.', '#6a4aa8'], [90, 'sound', 'swing']] },
];

const SECOND = { wolf: threeLittlePigs, pinocchio: realBoy, santa: silentNight, jack: feeFiFoFum, duckling: swanSong } as const;
const ULTIMATES: Record<CharId, Beat[]> = { ...TALES, ...SECOND };
export const SCRIPTS = Object.fromEntries((Object.keys(ULTIMATES) as CharId[]).map((id) => [id, { super: SUPERS[id], ultra: ULTIMATES[id] }])) as Record<CharId, { super: Beat[]; ultra: Beat[] }>;
