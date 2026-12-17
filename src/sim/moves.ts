// Move data. Units: integers, 1000 = 1 metre. Time: frames at 60 FPS. Boxes: x is forward from the feet.
export interface Box { x: number; y: number; w: number; h: number }

export type Level = 'mid' | 'low' | 'overhead';

export interface Move {
  id: string;
  name: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  push: number;            // defender slide speed
  box: Box;
  level: Level;
  air?: boolean;
  crouch?: boolean;
  launch?: { vx: number; vy: number };
  knockdown?: boolean;
  juggle: number;          // cost against the combo's juggle budget
  drive?: { from: number; to: number; vx: number };   // own movement
  invuln?: [number, number];                          // frames that cannot be hit
  cancels?: string[];      // move ids this can cancel into on hit or block
  special?: boolean;
  isSuper?: boolean;
  cost?: number;           // meter
  chip?: number;
  sweet?: { min: number; max: number; bonus: number; launch: { vx: number; vy: number } };
  throwMove?: boolean;
  armor?: [number, number];    // frames that soak one hit
  counter?: [number, number];  // frames that answer a strike with a riposte
  trap?: boolean;              // drops a hazard when startup ends
  assist?: AssistKind;         // calls a helper when startup ends
  dive?: { vx: number; vy: number };   // leaps along this line when startup ends
  cinema?: number;                      // if it connects, both fighters are played through a scene this long
  ride?: boolean;              // carried by Papa Bear: the view puts him underneath
  rehit?: number[];            // frames at which it may strike again: a flurry of several blows in one move
  finale?: Finale;             // from this frame on, its blows land as the last, big one
  trigger?: number;            // frames after startup its opening blow has to land in, or the rest never comes
}
/** The closing blow of a flurry: everything it changes from the blows before it. */
export interface Finale { at: number; damage: number; hitstop: number; hitstun: number; push: number; launch?: { vx: number; vy: number }; knockdown?: boolean }

/** A combo finisher: light, heavy, special pressed in a chain that hits. Its blows land on the frames in `hits`,
 *  the last of them as `finale`; it travels forward to stay on the victim. */
const combo = (name: string, hits: number[], each: number, last: Omit<Finale, 'at'>, total: number, drive = 30, box: Box = { x: 50, y: 400, w: 900, h: 1100 }): Move =>
  ({ id: 'combo', name, startup: hits[0] - 1, active: hits[hits.length - 1] - hits[0] + 3, recovery: total - hits[hits.length - 1] - 2,
    damage: each, hitstun: 26, blockstun: 14, hitstop: 7, push: 12, box, level: 'mid', juggle: 1, rehit: hits.slice(1),
    finale: { at: hits[hits.length - 1], ...last }, drive: { from: 1, to: hits[hits.length - 1], vx: drive }, cancels: ['super', 'ultra'] });

/** A short ultimate: one bar of meter, no scene and no change of camera. Its opening blow is the trigger, lit in the
 *  fighter's colour; only if that lands do the rest of `hits` follow, the last as `finale`. A trigger that misses or
 *  is blocked ends the move a moment later. */
const SHORT_WHIFF = 22;
const shortUltimate = (name: string, hits: number[], each: number, last: Omit<Finale, 'at'>, total: number, drive = 40, box: Box = { x: 50, y: 400, w: 950, h: 1150 }): Move =>
  ({ id: 'ex', name, startup: hits[0] - 1, active: hits[hits.length - 1] - hits[0] + 3, recovery: total - hits[hits.length - 1] - 2,
    damage: each, hitstun: 30, blockstun: 16, hitstop: 9, push: 10, box, level: 'mid', juggle: 0, rehit: hits.slice(1),
    finale: { at: hits[hits.length - 1], ...last }, drive: { from: 1, to: hits[hits.length - 1], vx: drive },
    special: true, isSuper: true, cost: 1000, chip: 20, trigger: 4, invuln: [1, hits[0] - 1] });
/** Frames a short ultimate whose trigger missed takes to finish. */
export const shortWhiff = (move: Move) => move.startup + (move.trigger ?? 0) + SHORT_WHIFF;

/** What each fighter's combo is called, for the callout and the move lists. */
export const COMBO_NAME: Record<CharId, string> = {
  goldilocks: 'THREE BOWLS', snowwhite: 'HI-HO BARRAGE', pan: "LOST BOYS' RUSH", redhood: 'BETTER TO HIT YOU WITH', star: 'SLEEPWALK',
};

export type AssistKind = 'mama' | 'baby' | 'miner' | 'pixie' | 'hunter' | 'pillow';

/** How each command is shown in the move list. Ids are old motion names; the inputs are all taps. */
export const COMMANDS: Record<string, string> = {
  '5S': 'L', '6S': 'forward + L', '4S': 'back + L', '2S': 'down + L',
  '236S': 'forward, forward, L', '63214S': 'back, forward, L', '22S': 'down, down, L', '22H': 'down, down, K',
  'combo': 'a chain of blows, then L, each as the last one hits', '22L': 'a motion, then J', 'LLLH': 'a chain of blows, then a finisher, each as the last one hits', 'jD': 'in the air: down + K', 'runH': 'while running: K', 'super': 'L + K together or quickly one after the other (2 bars)', 'ultra': 'down + L + K together or quickly one after the other (3 bars)',
};

const SPECIALS = ['5S', '6S', '4S', '2S', '236S', '63214S', '22S', '22H', '22L', 'ex', 'super', 'ultra'];

/**
 * The taps that make each fighter's own specials. Walk, jump, J, K, L, throw, the super and the plain L,
 * forward + L, back + L and down + L are shared; these longer commands differ to suit how each of them fights.
 *  ff forward, forward · bf back, forward · fb forward, back · bb back, back · dd down, down · db down, back ·
 *  charge: hold back a moment, then forward + L
 */
export type Motion = 'ff' | 'bf' | 'fb' | 'bb' | 'dd' | 'db' | 'df' | 'charge';
export interface Inputs {
  /** Checked in this order, before the plain directions. */
  motions: [Motion, string][];
  /** What back + L does, where it isn't the usual 4S. */
  back?: string;
  /** L pressed with no direction waits to see how long it is held: `held` once it has been, `tap` if let go sooner. */
  hold?: { held: string; tap?: string; onRelease: boolean };
  /** Specials in the air: `any` for L, `ff` for forward, forward, L. */
  air?: { any?: string; ff?: string };
  /** down, down, K is a plain down + K for them (their 22H moved to L). */
  noDownDownK?: boolean;
  /** The motion before L + K that makes their short ultimate, for those who have one. */
  ex?: Motion;
}
export const INPUTS: Record<CharId, Inputs> = {
  // all-rounder: the bears come on back, back and down, down
  goldilocks: { motions: [['ff', '236S'], ['bf', '63214S'], ['bb', '22S'], ['dd', '22H']], noDownDownK: true, ex: 'fb' },
  // slow and steady: the crush is a deliberate forward, back; the mirror goes up when L is held
  snowwhite: { motions: [['fb', '63214S'], ['ff', '236S'], ['dd', '22S']], back: '5S', hold: { held: '4S', tap: '5S', onRelease: false } },
  // fights in the air: the swoop and the dash work off the ground too
  pan: { motions: [['ff', '236S'], ['db', '63214S'], ['dd', '22S']], air: { any: 'jS', ff: 'j236S' }, ex: 'bf' },
  // rushes in: the rush is stored by holding back
  redhood: { motions: [['charge', '236S'], ['bf', '63214S'], ['dd', '22S']], ex: 'ff' },
  // sleepy: lie down for the nap, wind up the pillow and let it go
  star: { motions: [['fb', '63214S'], ['dd', '5S']], hold: { held: '236S', onRelease: true } },
};

const MOTION_WAY: Record<Motion, string> = {
  ff: 'forward, forward', bf: 'back, forward', fb: 'forward, back', bb: 'back, back', dd: 'down, down', db: 'down, back', df: 'down, forward',
  charge: 'hold back, then forward +',
};
const motionText = (kind: Motion, button: string) => kind === 'charge' ? `${MOTION_WAY[kind]} ${button}` : `${MOTION_WAY[kind]}, ${button}`;

/** Each fighter's own chains, so no two play the same: `chain` is the normals that must hit, in order (j is J,
 *  d is down + J, k is K), then `finish` is the button that ends it as they land. `light` is the motion, then J,
 *  for their named light move. */
export interface Chains { combo: [chain: string, finish: 'J' | 'K' | 'L']; LLLH: [chain: string, finish: 'J' | 'K' | 'L']; light: Motion }
export const CHAINS: Record<CharId, Chains> = {
  goldilocks: { combo: ['jk', 'L'], LLLH: ['jj', 'K'], light: 'dd' },       // too hot, too cold, just right; a second helping; a tantrum
  snowwhite: { combo: ['jjk', 'L'], LLLH: ['dj', 'K'], light: 'bf' },      // the march of seven; low, high, the elbow; a head-first charge
  pan: { combo: ['jjj', 'L'], LLLH: ['jk', 'J'], light: 'df' },            // a flurry of flicks; the flip off a kick; up and over
  redhood: { combo: ['jdk', 'L'], LLLH: ['jjj', 'K'], light: 'fb' },       // high, low, heavy, then the axe; in, back for the spin
  star: { combo: ['dk', 'L'], LLLH: ['jk', 'K'], light: 'db' },            // a sleepy low kick and a yawn of a swing; roll over and bump
};
const CHAIN_WORD: Record<string, string> = { j: 'J', d: 'down + J', k: 'K' };
const chainText = ([chain, finish]: [string, string]) => `${[...chain].map((c) => CHAIN_WORD[c]).join(', ')}, ${finish}, each as the last one hits`;
/** How one fighter's move is made, for the move lists. */
export function commandOf(char: CharId, id: string): string {
  const own = INPUTS[char];
  if (id === 'combo' || id === 'LLLH') return chainText(CHAINS[char][id]);
  if (id === '22L') return motionText(CHAINS[char].light, 'J');
  if (id === 'ex' && own.ex) return `${motionText(own.ex, 'L + K')} (1 bar)`;
  const motion = own.motions.find(([, m]) => m === id);
  if (motion) return motionText(motion[0], 'L');
  if (own.hold?.held === id) return own.hold.onRelease ? 'hold L, then let go' : 'hold L';
  if (own.air?.any === id) return 'in the air: L';
  if (own.air?.ff === id) return 'in the air: forward, forward, L';
  if (own.back === id && id !== '4S') return id === '5S' ? 'L, or back + L' : 'back + L';
  return COMMANDS[id] ?? id;
}
/** The specials one fighter has, in move-list order. */
export const SPECIAL_LIST = ['combo', 'LLLH', '22L', '5S', '6S', '4S', '2S', '236S', '63214S', '22S', '22H', 'jS', 'j236S', 'ex', 'super', 'ultra'];

const m = (move: Move): Move => move;
const NO_BOX: Box = { x: 0, y: 0, w: 0, h: 0 };

/** Calling a helper: the fighter only gestures, the helper does the hitting. */
const call = (id: string, name: string, assist: AssistKind, startup: number, recovery: number): Move =>
  ({ id, name, assist, startup, active: 1, recovery, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0, box: NO_BOX, level: 'mid', special: true, juggle: 0 });

/** An air dive or a running tackle: it travels along `dive` until it lands. */
const dive = (id: string, name: string, damage: number, vx: number, vy: number, air: boolean, level: Level): Move =>
  ({ id, name, startup: air ? 8 : 6, active: 30, recovery: air ? 8 : 16, damage, hitstun: 22, blockstun: 15, hitstop: 16, push: 40,
    box: { x: 50, y: air ? 0 : 100, w: 650, h: 700 }, level, air, dive: { vx, vy }, juggle: 3, knockdown: !air, ...(air ? {} : { launch: { vx: 30, vy: 126 } }) });

export const GOLDILOCKS: Record<string, Move> = {
  '5L': m({ id: '5L', name: 'Jab', startup: 4, active: 3, recovery: 8, damage: 30, hitstun: 15, blockstun: 11, hitstop: 10, push: 28,
    box: { x: 150, y: 1150, w: 520, h: 220 }, level: 'mid', juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '2L': m({ id: '2L', name: 'Low Poke', startup: 5, active: 3, recovery: 9, damage: 28, hitstun: 14, blockstun: 10, hitstop: 10, push: 28,
    box: { x: 180, y: 0, w: 620, h: 260 }, level: 'low', crouch: true, juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '5H': m({ id: '5H', name: 'Spoon Swing', startup: 11, active: 4, recovery: 18, damage: 85, hitstun: 22, blockstun: 16, hitstop: 16, push: 55,
    box: { x: 200, y: 900, w: 900, h: 420 }, level: 'mid', juggle: 3, cancels: [...SPECIALS] }),
  '2H': m({ id: '2H', name: 'Spoon Launcher', startup: 9, active: 4, recovery: 22, damage: 80, hitstun: 26, blockstun: 15, hitstop: 16, push: 20,
    box: { x: 100, y: 700, w: 620, h: 1200 }, level: 'mid', crouch: true, launch: { vx: 18, vy: 172 }, juggle: 3, cancels: [...SPECIALS] }),
  'jL': m({ id: 'jL', name: 'Air Jab', startup: 5, active: 6, recovery: 6, damage: 35, hitstun: 16, blockstun: 11, hitstop: 10, push: 25,
    box: { x: 100, y: 600, w: 560, h: 420 }, level: 'overhead', air: true, juggle: 2, cancels: ['jH', 'jD'] }),
  'jH': m({ id: 'jH', name: 'Air Spoon', startup: 9, active: 6, recovery: 10, damage: 75, hitstun: 22, blockstun: 16, hitstop: 16, push: 40,
    box: { x: 100, y: 250, w: 850, h: 650 }, level: 'overhead', air: true, juggle: 3 }),
  '5S': m({ id: '5S', name: 'Spoon Poke', startup: 9, active: 4, recovery: 17, damage: 70, hitstun: 20, blockstun: 14, hitstop: 15, push: 48,
    box: { x: 350, y: 950, w: 850, h: 220 }, level: 'mid', special: true, juggle: 3, chip: 6, cancels: ['super', 'ultra'] }),
  '6S': m({ id: '6S', name: 'Porridge Lunge', startup: 14, active: 6, recovery: 18, damage: 95, hitstun: 24, blockstun: 17, hitstop: 17, push: 60,
    box: { x: 250, y: 800, w: 800, h: 450 }, level: 'mid', special: true, juggle: 3, chip: 10, drive: { from: 6, to: 20, vx: 95 }, cancels: ['super', 'ultra'] }),
  '4S': m({ id: '4S', name: 'Too Cold', startup: 13, active: 4, recovery: 16, damage: 60, hitstun: 19, blockstun: 14, hitstop: 15, push: 70,
    box: { x: 700, y: 850, w: 650, h: 300 }, level: 'mid', special: true, juggle: 3, chip: 6, drive: { from: 1, to: 9, vx: -70 }, cancels: ['super', 'ultra'] }),
  '2S': m({ id: '2S', name: 'Spoon Flip', startup: 5, active: 8, recovery: 30, damage: 110, hitstun: 30, blockstun: 16, hitstop: 17, push: 25,
    box: { x: 50, y: 900, w: 700, h: 1300 }, level: 'mid', special: true, launch: { vx: 30, vy: 188 }, knockdown: true, juggle: 3,
    invuln: [1, 9], chip: 11, cancels: ['super', 'ultra'] }),
  '236S': m({ id: '236S', name: 'Just Right Swing', startup: 15, active: 5, recovery: 22, damage: 80, hitstun: 22, blockstun: 16, hitstop: 17, push: 55,
    box: { x: 200, y: 700, w: 1100, h: 600 }, level: 'mid', special: true, juggle: 3, chip: 8,
    sweet: { min: 850, max: 1150, bonus: 60, launch: { vx: 22, vy: 182 } }, drive: { from: 8, to: 15, vx: 30 }, cancels: ['super', 'ultra'] }),
  'ultra': m({ id: 'ultra', name: 'Just Right', startup: 14, active: 22, recovery: 40, damage: 440, hitstun: 44, blockstun: 28, hitstop: 32, push: 40,
    box: { x: 0, y: 0, w: 1600, h: 1700 }, level: 'mid', special: true, isSuper: true, cost: 3000, chip: 60, knockdown: true, cinema: 570,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 16], drive: { from: 14, to: 28, vx: 70 } }),
  'super': m({ id: 'super', name: 'Porridge Storm', startup: 6, active: 30, recovery: 34, damage: 260, hitstun: 40, blockstun: 24, hitstop: 28, push: 30,
    box: { x: 100, y: 500, w: 1200, h: 1100 }, level: 'mid', special: true, isSuper: true, cost: 2000, chip: 40, knockdown: true, cinema: 330,
    launch: { vx: 45, vy: 160 }, juggle: 0, invuln: [1, 12], drive: { from: 4, to: 18, vx: 60 } }),
  '63214S': m({ id: '63214S', name: 'Papa Ride', startup: 16, active: 40, recovery: 24, damage: 135, hitstun: 34, blockstun: 24, hitstop: 22, push: 60,
    box: { x: 100, y: 0, w: 1150, h: 1600 }, level: 'mid', special: true, ride: true, juggle: 3, chip: 16, knockdown: true,
    launch: { vx: 55, vy: 172 }, armor: [1, 56], drive: { from: 14, to: 56, vx: 125 } }),
  '22S': call('22S', 'Mama Bear', 'mama', 14, 24),
  '22H': call('22H', 'Baby Bear', 'baby', 10, 18),
  'jD': dive('jD', 'Spoon Dive', 70, 80, -105, true, 'overhead'),
  'runH': dive('runH', 'Bowl Over', 75, 100, 62, false, 'mid'),
  // too hot (a quick spoon tap), too cold (a frosty swing), just right (a leaping smash)
  'combo': combo('Three Bowls', [7, 22, 41], 26, { damage: 62, hitstop: 20, hitstun: 30, push: 40, launch: { vx: 46, vy: 120 }, knockdown: true }, 62),
  // forward, back, L + K: a spoon stab, and if it lands, a breakfast's worth of blows and a leaping smash
  'ex': shortUltimate('Porridge Panic', [8, 16, 24, 32, 46], 26, { damage: 80, hitstop: 22, hitstun: 34, push: 40, launch: { vx: 50, vy: 130 }, knockdown: true }, 66),
  // down, down, J: a foot stamped in a tantrum, low enough to catch toes
  '22L': m({ id: '22L', name: 'Tantrum Stomp', startup: 14, active: 4, recovery: 20, damage: 70, hitstun: 24, blockstun: 15, hitstop: 16, push: 40,
    box: { x: 150, y: 0, w: 680, h: 320 }, level: 'low', special: true, juggle: 3, chip: 7, launch: { vx: 18, vy: 104 }, cancels: ['super', 'ultra'] }),
  // J, J, J, then K: a full swing of the spoon for the bowl she didn't get
  'LLLH': m({ id: 'LLLH', name: 'Second Helping', startup: 12, active: 4, recovery: 22, damage: 95, hitstun: 30, blockstun: 16, hitstop: 20, push: 60,
    box: { x: 200, y: 650, w: 950, h: 650 }, level: 'mid', special: true, juggle: 3, chip: 9, launch: { vx: 72, vy: 118 }, knockdown: true, cancels: ['super', 'ultra'] }),
  'throw': m({ id: 'throw', name: 'Throw', startup: 4, active: 3, recovery: 22, damage: 120, hitstun: 40, blockstun: 0, hitstop: 18, push: 40,
    box: { x: 100, y: 500, w: 520, h: 900 }, level: 'mid', throwMove: true, knockdown: true, launch: { vx: 55, vy: 138 }, juggle: 0 }),
};

// Snow White: slower and heavier than Goldilocks, hits harder, wins up close.
const SNOW = SPECIALS;

export const SNOW_WHITE: Record<string, Move> = {
  '5L': m({ id: '5L', name: 'Gauntlet Jab', startup: 5, active: 3, recovery: 9, damage: 35, hitstun: 16, blockstun: 12, hitstop: 10, push: 30,
    box: { x: 150, y: 1200, w: 600, h: 250 }, level: 'mid', juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SNOW] }),
  '2L': m({ id: '2L', name: 'Low Tap', startup: 6, active: 3, recovery: 10, damage: 32, hitstun: 15, blockstun: 11, hitstop: 10, push: 30,
    box: { x: 180, y: 0, w: 650, h: 260 }, level: 'low', crouch: true, juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SNOW] }),
  '5H': m({ id: '5H', name: 'Gauntlet Punch', startup: 13, active: 4, recovery: 20, damage: 105, hitstun: 24, blockstun: 17, hitstop: 18, push: 65,
    box: { x: 200, y: 950, w: 850, h: 450 }, level: 'mid', juggle: 3, cancels: [...SNOW] }),
  '2H': m({ id: '2H', name: 'Gauntlet Uppercut', startup: 11, active: 4, recovery: 24, damage: 90, hitstun: 26, blockstun: 16, hitstop: 17, push: 20,
    box: { x: 100, y: 700, w: 650, h: 1300 }, level: 'mid', crouch: true, launch: { vx: 18, vy: 170 }, juggle: 3, cancels: [...SNOW] }),
  'jL': m({ id: 'jL', name: 'Air Kick', startup: 6, active: 6, recovery: 7, damage: 40, hitstun: 16, blockstun: 11, hitstop: 10, push: 25,
    box: { x: 100, y: 500, w: 650, h: 420 }, level: 'overhead', air: true, juggle: 2, cancels: ['jH', 'jD'] }),
  'jH': m({ id: 'jH', name: 'Air Slam', startup: 11, active: 6, recovery: 11, damage: 90, hitstun: 23, blockstun: 17, hitstop: 17, push: 40,
    box: { x: 50, y: 200, w: 800, h: 800 }, level: 'overhead', air: true, juggle: 3 }),
  '5S': m({ id: '5S', name: 'Gauntlet Shove', startup: 12, active: 4, recovery: 20, damage: 75, hitstun: 21, blockstun: 15, hitstop: 16, push: 95,
    box: { x: 200, y: 900, w: 800, h: 500 }, level: 'mid', special: true, juggle: 3, chip: 8, cancels: ['super', 'ultra'] }),
  '6S': m({ id: '6S', name: 'Gauntlet Charge', startup: 18, active: 8, recovery: 20, damage: 115, hitstun: 26, blockstun: 18, hitstop: 19, push: 70,
    box: { x: 200, y: 800, w: 750, h: 600 }, level: 'mid', special: true, juggle: 3, chip: 12, armor: [4, 24], drive: { from: 8, to: 26, vx: 75 }, cancels: ['super', 'ultra'] }),
  '4S': m({ id: '4S', name: 'Mirror Guard', startup: 3, active: 24, recovery: 18, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: NO_BOX, level: 'mid', special: true, juggle: 0, counter: [3, 26] }),
  '2S': m({ id: '2S', name: 'Sky Clap', startup: 6, active: 6, recovery: 30, damage: 115, hitstun: 30, blockstun: 16, hitstop: 19, push: 25,
    box: { x: 0, y: 900, w: 650, h: 1300 }, level: 'mid', special: true, launch: { vx: 22, vy: 194 }, knockdown: true, juggle: 3,
    invuln: [1, 8], chip: 11, cancels: ['super', 'ultra'] }),
  '236S': m({ id: '236S', name: 'Iron Palm', startup: 16, active: 5, recovery: 24, damage: 125, hitstun: 26, blockstun: 18, hitstop: 19, push: 115,
    box: { x: 200, y: 900, w: 900, h: 400 }, level: 'mid', special: true, juggle: 3, chip: 14, drive: { from: 10, to: 17, vx: 45 }, cancels: ['super', 'ultra'] }),
  '63214S': m({ id: '63214S', name: 'Seven Crush', startup: 6, active: 3, recovery: 34, damage: 220, hitstun: 40, blockstun: 0, hitstop: 24, push: 30,
    box: { x: 100, y: 500, w: 640, h: 900 }, level: 'mid', special: true, throwMove: true, knockdown: true, launch: { vx: 30, vy: 198 }, juggle: 0 }),
  '22S': m({ id: '22S', name: 'Drop the Apple', startup: 14, active: 1, recovery: 18, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: NO_BOX, level: 'mid', special: true, juggle: 0, trap: true }),
  'ultra': m({ id: 'ultra', name: 'Glass Coffin', startup: 14, active: 22, recovery: 40, damage: 440, hitstun: 44, blockstun: 28, hitstop: 32, push: 40,
    box: { x: 0, y: 0, w: 1600, h: 1700 }, level: 'mid', special: true, isSuper: true, cost: 3000, chip: 60, knockdown: true, cinema: 570,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 16], drive: { from: 14, to: 28, vx: 70 } }),
  'super': m({ id: 'super', name: 'Poisoned Apple', startup: 8, active: 26, recovery: 38, damage: 320, hitstun: 40, blockstun: 24, hitstop: 30, push: 30,
    box: { x: 100, y: 400, w: 1300, h: 1200 }, level: 'mid', special: true, isSuper: true, cost: 2000, chip: 45, knockdown: true, cinema: 330,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 12], drive: { from: 4, to: 18, vx: 55 } }),
  '22H': call('22H', 'Heigh Ho!', 'miner', 12, 22),
  'jD': dive('jD', 'Heel Drop', 85, 55, -115, true, 'overhead'),
  'runH': dive('runH', 'Shoulder Dive', 90, 85, 55, false, 'mid'),
  // seven quick punches, one for each dwarf, then both palms
  'combo': combo('Hi-Ho Barrage', [6, 10, 14, 18, 22, 26, 30, 43], 7, { damage: 50, hitstop: 20, hitstun: 30, push: 40, launch: { vx: 70, vy: 96 }, knockdown: true }, 64, 22),
  // down, down, J: head down and through, too stubborn to stop for a hit
  '22L': m({ id: '22L', name: 'Stubborn Headbutt', startup: 14, active: 4, recovery: 22, damage: 85, hitstun: 30, blockstun: 16, hitstop: 18, push: 45,
    box: { x: 150, y: 1050, w: 620, h: 500 }, level: 'mid', special: true, juggle: 3, chip: 8, armor: [4, 14], cancels: ['super', 'ultra'] }),
  // J, J, J, then K: an elbow, then the gauntlet swung up like a miner's pick
  'LLLH': m({ id: 'LLLH', name: 'Pickaxe Elbow', startup: 8, active: 9, recovery: 20, damage: 45, hitstun: 24, blockstun: 14, hitstop: 12, push: 20,
    box: { x: 100, y: 700, w: 680, h: 1200 }, level: 'mid', special: true, juggle: 3, chip: 6, rehit: [15], cancels: ['super', 'ultra'], drive: { from: 4, to: 16, vx: 30 },
    finale: { at: 15, damage: 70, hitstop: 20, hitstun: 30, push: 20, launch: { vx: 18, vy: 182 }, knockdown: true } }),
  'throw': m({ id: 'throw', name: 'Throw', startup: 4, active: 3, recovery: 22, damage: 140, hitstun: 40, blockstun: 0, hitstop: 20, push: 40,
    box: { x: 100, y: 500, w: 540, h: 900 }, level: 'mid', throwMove: true, knockdown: true, launch: { vx: 55, vy: 144 }, juggle: 0 }),
};

// Peter Pan: light, quick, hard to pin down; he floats.
const PAN_SPECIALS = SPECIALS;
export const PETER_PAN: Record<string, Move> = {
  '5L': m({ id: '5L', name: 'Flick', startup: 4, active: 3, recovery: 7, damage: 26, hitstun: 14, blockstun: 10, hitstop: 9, push: 24,
    box: { x: 150, y: 1100, w: 500, h: 260 }, level: 'mid', juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...PAN_SPECIALS] }),
  '2L': m({ id: '2L', name: 'Shin Kick', startup: 5, active: 3, recovery: 8, damage: 25, hitstun: 14, blockstun: 10, hitstop: 9, push: 24,
    box: { x: 180, y: 0, w: 600, h: 260 }, level: 'low', crouch: true, juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...PAN_SPECIALS] }),
  '5H': m({ id: '5H', name: 'Somersault Kick', startup: 10, active: 4, recovery: 17, damage: 75, hitstun: 21, blockstun: 15, hitstop: 16, push: 52,
    box: { x: 200, y: 800, w: 800, h: 500 }, level: 'mid', juggle: 3, cancels: [...PAN_SPECIALS] }),
  '2H': m({ id: '2H', name: 'Flip Up', startup: 8, active: 4, recovery: 22, damage: 70, hitstun: 26, blockstun: 14, hitstop: 16, push: 20,
    box: { x: 100, y: 700, w: 620, h: 1200 }, level: 'mid', crouch: true, launch: { vx: 16, vy: 176 }, juggle: 3, cancels: [...PAN_SPECIALS] }),
  'jL': m({ id: 'jL', name: 'Air Flick', startup: 4, active: 7, recovery: 5, damage: 30, hitstun: 16, blockstun: 11, hitstop: 9, push: 22,
    box: { x: 100, y: 500, w: 560, h: 420 }, level: 'overhead', air: true, juggle: 2, cancels: ['jH', 'jD'] }),
  'jH': m({ id: 'jH', name: 'Pinwheel', startup: 8, active: 8, recovery: 9, damage: 65, hitstun: 21, blockstun: 15, hitstop: 16, push: 36,
    box: { x: 50, y: 200, w: 800, h: 750 }, level: 'overhead', air: true, juggle: 3 }),
  '5S': m({ id: '5S', name: 'Dagger Flick', startup: 8, active: 4, recovery: 16, damage: 60, hitstun: 19, blockstun: 13, hitstop: 15, push: 44,
    box: { x: 300, y: 900, w: 800, h: 250 }, level: 'mid', special: true, juggle: 3, chip: 5, cancels: ['super', 'ultra'] }),
  '6S': m({ id: '6S', name: 'Dagger Swoop', startup: 12, active: 8, recovery: 18, damage: 85, hitstun: 23, blockstun: 16, hitstop: 17, push: 55,
    box: { x: 200, y: 700, w: 750, h: 550 }, level: 'mid', special: true, juggle: 3, chip: 9, drive: { from: 6, to: 22, vx: 105 }, cancels: ['super', 'ultra'] }),
  '4S': m({ id: '4S', name: 'Float Back', startup: 3, active: 1, recovery: 20, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: NO_BOX, level: 'mid', special: true, juggle: 0, invuln: [1, 14], drive: { from: 1, to: 18, vx: -85 } }),
  '2S': m({ id: '2S', name: 'Crow Spiral', startup: 5, active: 10, recovery: 26, damage: 100, hitstun: 30, blockstun: 15, hitstop: 17, push: 25,
    box: { x: 0, y: 800, w: 700, h: 1400 }, level: 'mid', special: true, launch: { vx: 20, vy: 196 }, knockdown: true, juggle: 3,
    invuln: [1, 8], chip: 10, cancels: ['super', 'ultra'] }),
  '236S': m({ id: '236S', name: 'Shadow Dash', startup: 10, active: 8, recovery: 20, damage: 70, hitstun: 24, blockstun: 14, hitstop: 16, push: 30,
    box: { x: 50, y: 300, w: 650, h: 900 }, level: 'mid', special: true, juggle: 3, chip: 7, invuln: [6, 16], drive: { from: 8, to: 20, vx: 170 }, cancels: ['super', 'ultra'] }),
  '63214S': call('63214S', 'Pixie Toss', 'pixie', 13, 20),
  '22S': m({ id: '22S', name: 'Crow!', startup: 10, active: 8, recovery: 20, damage: 45, hitstun: 32, blockstun: 14, hitstop: 17, push: 100,
    box: { x: 0, y: 300, w: 1000, h: 1300 }, level: 'mid', special: true, juggle: 2, chip: 6, cancels: ['super', 'ultra'] }),
  '22H': m({ id: '22H', name: 'Rooster Stomp', startup: 18, active: 6, recovery: 18, damage: 80, hitstun: 24, blockstun: 16, hitstop: 17, push: 30,
    box: { x: 150, y: 0, w: 800, h: 600 }, level: 'overhead', special: true, juggle: 3, chip: 8, drive: { from: 6, to: 18, vx: 55 } }),
  'ultra': m({ id: 'ultra', name: 'Second Star to the Right', startup: 14, active: 22, recovery: 40, damage: 440, hitstun: 44, blockstun: 28, hitstop: 32, push: 40,
    box: { x: 0, y: 0, w: 1600, h: 1700 }, level: 'mid', special: true, isSuper: true, cost: 3000, chip: 60, knockdown: true, cinema: 570,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 16], drive: { from: 14, to: 28, vx: 70 } }),
  'super': m({ id: 'super', name: 'Never Grow Up', startup: 7, active: 28, recovery: 32, damage: 250, hitstun: 40, blockstun: 22, hitstop: 28, push: 30,
    box: { x: 50, y: 300, w: 1200, h: 1400 }, level: 'mid', special: true, isSuper: true, cost: 2000, chip: 36, knockdown: true, cinema: 330,
    launch: { vx: 40, vy: 182 }, juggle: 0, invuln: [1, 14], drive: { from: 4, to: 24, vx: 70 } }),
  'jD': dive('jD', 'Swoop Kick', 65, 110, -100, true, 'overhead'),
  // his specials off the ground: the swoop dives down at them, the dash cuts across
  'jS': { ...dive('jS', 'Dagger Swoop', 75, 120, -70, true, 'overhead'), special: true, chip: 8 },
  'j236S': { ...dive('j236S', 'Shadow Dash', 65, 165, -12, true, 'mid'), special: true, chip: 7, invuln: [1, 10] },
  'runH': dive('runH', 'Cannonball', 70, 115, 70, false, 'mid'),
  // four dagger slashes darting round them, then a crowing kick up
  'combo': combo("Lost Boys' Rush", [7, 14, 21, 27, 46], 17, { damage: 52, hitstop: 18, hitstun: 30, push: 20, launch: { vx: 16, vy: 196 }, knockdown: true }, 60, 34),
  // back, forward, L + K: one dagger thrust, and if it lands, a darting cross of cuts and a kick that sends them skyward
  'ex': shortUltimate('Never Grow Up', [8, 14, 20, 26, 36], 26, { damage: 80, hitstop: 20, hitstun: 34, push: 20, launch: { vx: 14, vy: 205 }, knockdown: true }, 64, 36),
  // down, down, J: onto his hands and a heel straight up, for anyone coming down on him
  '22L': m({ id: '22L', name: 'Tick-Tock Kick', startup: 9, active: 8, recovery: 22, damage: 75, hitstun: 28, blockstun: 14, hitstop: 17, push: 20,
    box: { x: 50, y: 1000, w: 780, h: 1000 }, level: 'mid', special: true, juggle: 3, chip: 7, invuln: [3, 9], launch: { vx: 20, vy: 172 }, knockdown: true, cancels: ['super', 'ultra'] }),
  // J, J, J, then K: a crouch, a spring and a flip that kicks them skyward
  'LLLH': m({ id: 'LLLH', name: 'Lost Boy Flip', startup: 10, active: 4, recovery: 24, damage: 80, hitstun: 30, blockstun: 14, hitstop: 18, push: 20,
    box: { x: 100, y: 800, w: 650, h: 1200 }, level: 'mid', special: true, juggle: 3, chip: 7, launch: { vx: 16, vy: 192 }, knockdown: true, cancels: ['super', 'ultra'] }),
  'throw': m({ id: 'throw', name: 'Throw', startup: 4, active: 3, recovery: 22, damage: 110, hitstun: 40, blockstun: 0, hitstop: 18, push: 40,
    box: { x: 100, y: 500, w: 500, h: 900 }, level: 'mid', throwMove: true, knockdown: true, launch: { vx: 50, vy: 154 }, juggle: 0 }),
};

// Crimson Shock: close range, fast hands, hits like a falling tree
export const RED_HOOD: Record<string, Move> = {
  '5L': m({ id: '5L', name: 'Shock Jab', startup: 4, active: 3, recovery: 7, damage: 32, hitstun: 15, blockstun: 11, hitstop: 10, push: 26,
    box: { x: 150, y: 1150, w: 540, h: 240 }, level: 'mid', juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '2L': m({ id: '2L', name: 'Shin Cracker', startup: 5, active: 3, recovery: 9, damage: 30, hitstun: 14, blockstun: 10, hitstop: 10, push: 26,
    box: { x: 180, y: 0, w: 600, h: 260 }, level: 'low', crouch: true, juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '5H': m({ id: '5H', name: 'Red Uppercut', startup: 10, active: 4, recovery: 19, damage: 90, hitstun: 23, blockstun: 16, hitstop: 17, push: 45,
    box: { x: 150, y: 800, w: 700, h: 1000 }, level: 'mid', juggle: 3, cancels: [...SPECIALS] }),
  '2H': m({ id: '2H', name: 'Knee Launcher', startup: 9, active: 4, recovery: 22, damage: 82, hitstun: 26, blockstun: 15, hitstop: 16, push: 20,
    box: { x: 100, y: 700, w: 600, h: 1200 }, level: 'mid', crouch: true, launch: { vx: 16, vy: 174 }, juggle: 3, cancels: [...SPECIALS] }),
  'jL': m({ id: 'jL', name: 'Air Jab', startup: 4, active: 6, recovery: 6, damage: 36, hitstun: 16, blockstun: 11, hitstop: 10, push: 24,
    box: { x: 100, y: 600, w: 560, h: 420 }, level: 'overhead', air: true, juggle: 2, cancels: ['jH', 'jD'] }),
  'jH': m({ id: 'jH', name: 'Falling Elbow', startup: 9, active: 7, recovery: 10, damage: 80, hitstun: 22, blockstun: 16, hitstop: 16, push: 38,
    box: { x: 50, y: 300, w: 700, h: 700 }, level: 'overhead', air: true, juggle: 3 }),
  '5S': m({ id: '5S', name: 'Elbow Crack', startup: 9, active: 4, recovery: 17, damage: 70, hitstun: 20, blockstun: 14, hitstop: 16, push: 46,
    box: { x: 200, y: 900, w: 620, h: 500 }, level: 'mid', special: true, juggle: 3, chip: 6, cancels: ['super', 'ultra'] }),
  '6S': m({ id: '6S', name: 'Granny Butt', startup: 12, active: 6, recovery: 20, damage: 95, hitstun: 26, blockstun: 16, hitstop: 18, push: 60,
    box: { x: 200, y: 1000, w: 700, h: 600 }, level: 'mid', special: true, juggle: 3, cancels: ['super', 'ultra'], chip: 9, drive: { from: 6, to: 18, vx: 100 } }),
  '4S': m({ id: '4S', name: 'Cloak Step', startup: 3, active: 1, recovery: 19, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: { x: 0, y: 0, w: 0, h: 0 }, level: 'mid', special: true, juggle: 0, invuln: [1, 16], drive: { from: 1, to: 16, vx: -90 } }),
  '2S': m({ id: '2S', name: 'Rising Shock', startup: 5, active: 9, recovery: 28, damage: 115, hitstun: 30, blockstun: 15, hitstop: 18, push: 25,
    box: { x: 50, y: 800, w: 650, h: 1500 }, level: 'mid', special: true, juggle: 3, cancels: ['super', 'ultra'], launch: { vx: 22, vy: 200 }, knockdown: true, invuln: [1, 10], chip: 12 }),
  '236S': m({ id: '236S', name: 'Crimson Rush', startup: 12, active: 14, recovery: 20, damage: 100, hitstun: 28, blockstun: 18, hitstop: 17, push: 40,
    box: { x: 100, y: 500, w: 750, h: 900 }, level: 'mid', special: true, juggle: 3, cancels: ['super', 'ultra'], chip: 12, drive: { from: 8, to: 26, vx: 140 }, launch: { vx: 40, vy: 116 }, knockdown: true }),
  '63214S': m({ id: '63214S', name: 'Wolf Suplex', startup: 6, active: 3, recovery: 26, damage: 160, hitstun: 40, blockstun: 0, hitstop: 20, push: 40,
    box: { x: 100, y: 500, w: 620, h: 900 }, level: 'mid', special: true, throwMove: true, knockdown: true, launch: { vx: 40, vy: 182 }, juggle: 0, drive: { from: 1, to: 6, vx: 80 } }),
  '22S': m({ id: '22S', name: 'Thunder Clap', startup: 14, active: 5, recovery: 21, damage: 75, hitstun: 30, blockstun: 18, hitstop: 18, push: 90,
    box: { x: 0, y: 700, w: 1150, h: 800 }, level: 'mid', special: true, juggle: 3, cancels: ['super', 'ultra'], chip: 9 }),
  '22H': m({ id: '22H', name: 'Hood Splitter', startup: 19, active: 5, recovery: 19, damage: 100, hitstun: 26, blockstun: 17, hitstop: 18, push: 30,
    box: { x: 150, y: 0, w: 850, h: 1500 }, level: 'overhead', special: true, juggle: 3, chip: 10, drive: { from: 6, to: 18, vx: 60 } }),
  'ultra': m({ id: 'ultra', name: 'What Big Teeth', startup: 14, active: 22, recovery: 40, damage: 440, hitstun: 44, blockstun: 28, hitstop: 32, push: 40,
    box: { x: 0, y: 0, w: 1600, h: 1700 }, level: 'mid', special: true, isSuper: true, cost: 3000, chip: 60, knockdown: true, cinema: 570,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 16], drive: { from: 14, to: 28, vx: 70 } }),
  'super': m({ id: 'super', name: 'The Hunter', startup: 10, active: 1, recovery: 40, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: { x: 0, y: 0, w: 0, h: 0 }, level: 'mid', assist: 'hunter', special: true, isSuper: true, cost: 2000, juggle: 0, invuln: [1, 30] }),
  'jD': dive('jD', 'Dropkick', 75, 120, -120, true, 'overhead'),
  'runH': dive('runH', 'Shoulder Charge', 80, 120, 60, false, 'mid'),
  // elbow, knee, then a rising uppercut crackling with red lightning
  'combo': combo('Better to Hit You With', [6, 18, 34], 26, { damage: 58, hitstop: 22, hitstun: 30, push: 50, launch: { vx: 75, vy: 104 }, knockdown: true }, 58, 34),
  // forward, forward, L + K: an elbow, and if it lands, knee, two fists and an uppercut that crackles red
  'ex': shortUltimate('Pins and Needles', [6, 12, 18, 22, 32], 26, { damage: 80, hitstop: 22, hitstun: 34, push: 50, launch: { vx: 70, vy: 120 }, knockdown: true }, 60, 40),
  // down, down, J: a turning kick swung round like a woodcutter's axe
  '22L': m({ id: '22L', name: "Woodcutter's Spin", startup: 11, active: 4, recovery: 20, damage: 85, hitstun: 26, blockstun: 16, hitstop: 18, push: 50,
    box: { x: 100, y: 900, w: 820, h: 700 }, level: 'mid', special: true, juggle: 3, chip: 9, launch: { vx: 62, vy: 108 }, knockdown: true, cancels: ['super', 'ultra'] }),
  // J, J, J, then K: two knees on the way, an uppercut at the door
  'LLLH': m({ id: 'LLLH', name: "Up to Grandma's", startup: 6, active: 8, recovery: 20, damage: 40, hitstun: 24, blockstun: 14, hitstop: 12, push: 18,
    box: { x: 100, y: 700, w: 620, h: 1200 }, level: 'mid', special: true, juggle: 3, chip: 6, rehit: [12], cancels: ['super', 'ultra'], drive: { from: 2, to: 13, vx: 30 },
    finale: { at: 12, damage: 72, hitstop: 20, hitstun: 30, push: 20, launch: { vx: 25, vy: 186 }, knockdown: true } }),
  'throw': m({ id: 'throw', name: 'Throw', startup: 4, active: 3, recovery: 22, damage: 130, hitstun: 40, blockstun: 0, hitstop: 18, push: 40,
    box: { x: 100, y: 500, w: 500, h: 900 }, level: 'mid', throwMove: true, knockdown: true, launch: { vx: 50, vy: 154 }, juggle: 0 }),
};

// Sleeping Beauty: fights half asleep. Short reach and odd angles; her pillow is shield, club and missile. (Draft numbers.)
export const STAR: Record<string, Move> = {
  '5L': m({ id: '5L', name: 'Sleepy Swat', startup: 5, active: 3, recovery: 9, damage: 28, hitstun: 15, blockstun: 11, hitstop: 10, push: 26,
    box: { x: 120, y: 1100, w: 480, h: 240 }, level: 'mid', juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '2L': m({ id: '2L', name: 'Toe Poke', startup: 6, active: 3, recovery: 9, damage: 28, hitstun: 14, blockstun: 10, hitstop: 10, push: 26,
    box: { x: 150, y: 0, w: 560, h: 260 }, level: 'low', crouch: true, juggle: 2, cancels: ['5L', '2L', '5H', '2H', ...SPECIALS] }),
  '5H': m({ id: '5H', name: 'Pillow Smash', startup: 14, active: 5, recovery: 20, damage: 90, hitstun: 23, blockstun: 17, hitstop: 17, push: 60,
    box: { x: 100, y: 500, w: 820, h: 1000 }, level: 'mid', juggle: 3, cancels: [...SPECIALS] }),
  '2H': m({ id: '2H', name: 'Big Stretch', startup: 10, active: 5, recovery: 23, damage: 80, hitstun: 26, blockstun: 15, hitstop: 16, push: 20,
    box: { x: 50, y: 700, w: 620, h: 1250 }, level: 'mid', crouch: true, launch: { vx: 16, vy: 174 }, juggle: 3, cancels: [...SPECIALS] }),
  'jL': m({ id: 'jL', name: 'Air Toes', startup: 5, active: 7, recovery: 6, damage: 34, hitstun: 16, blockstun: 11, hitstop: 10, push: 24,
    box: { x: 80, y: 500, w: 560, h: 420 }, level: 'overhead', air: true, juggle: 2, cancels: ['jH', 'jD'] }),
  'jH': m({ id: 'jH', name: 'Pillow Drop', startup: 10, active: 7, recovery: 10, damage: 78, hitstun: 22, blockstun: 16, hitstop: 16, push: 40,
    box: { x: 0, y: 200, w: 750, h: 750 }, level: 'overhead', air: true, juggle: 3 }),
  '5S': m({ id: '5S', name: 'Power Nap', startup: 4, active: 24, recovery: 18, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: NO_BOX, level: 'mid', special: true, juggle: 0, counter: [6, 28] }),
  '6S': m({ id: '6S', name: 'Stumble Headbutt', startup: 15, active: 6, recovery: 20, damage: 100, hitstun: 25, blockstun: 17, hitstop: 18, push: 60,
    box: { x: 150, y: 800, w: 650, h: 700 }, level: 'mid', special: true, juggle: 3, chip: 10, drive: { from: 6, to: 20, vx: 90 }, cancels: ['super', 'ultra'] }),
  '4S': m({ id: '4S', name: 'Lean Away', startup: 3, active: 1, recovery: 18, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, push: 0,
    box: NO_BOX, level: 'mid', special: true, juggle: 0, invuln: [1, 15], drive: { from: 1, to: 14, vx: -60 } }),
  '2S': m({ id: '2S', name: 'Startled Wake', startup: 5, active: 8, recovery: 30, damage: 110, hitstun: 30, blockstun: 16, hitstop: 17, push: 25,
    box: { x: 0, y: 800, w: 700, h: 1400 }, level: 'mid', special: true, launch: { vx: 26, vy: 192 }, knockdown: true, juggle: 3,
    invuln: [1, 9], chip: 11, cancels: ['super', 'ultra'] }),
  '236S': call('236S', 'Pillow Toss', 'pillow', 15, 26),
  '63214S': m({ id: '63214S', name: 'Nightmare Hug', startup: 8, active: 3, recovery: 30, damage: 180, hitstun: 40, blockstun: 0, hitstop: 22, push: 30,
    box: { x: 100, y: 500, w: 620, h: 900 }, level: 'mid', special: true, throwMove: true, knockdown: true, launch: { vx: 30, vy: 172 }, juggle: 0 }),
  'ultra': m({ id: 'ultra', name: 'Hundred-Year Sleep', startup: 14, active: 22, recovery: 40, damage: 440, hitstun: 44, blockstun: 28, hitstop: 32, push: 40,
    box: { x: 0, y: 0, w: 1600, h: 1700 }, level: 'mid', special: true, isSuper: true, cost: 3000, chip: 60, knockdown: true, cinema: 570,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 16], drive: { from: 14, to: 28, vx: 70 } }),
  'super': m({ id: 'super', name: 'Sweet Dreams', startup: 10, active: 30, recovery: 34, damage: 270, hitstun: 40, blockstun: 24, hitstop: 28, push: 30,
    box: { x: 0, y: 200, w: 1400, h: 1400 }, level: 'mid', special: true, isSuper: true, cost: 2000, chip: 40, knockdown: true, cinema: 330,
    launch: { vx: 45, vy: 172 }, juggle: 0, invuln: [1, 14], drive: { from: 4, to: 22, vx: 50 } }),
  'jD': dive('jD', 'Pillow Plunge', 75, 60, -110, true, 'overhead'),
  'runH': dive('runH', 'Sleep Charge', 75, 95, 55, false, 'mid'),
  // three drowsy pillow swats, each quicker, then a yawn that blows them away
  'combo': combo('Sleepwalk', [10, 22, 29, 45], 20, { damage: 56, hitstop: 20, hitstun: 30, push: 30, launch: { vx: 82, vy: 92 }, knockdown: true }, 66, 22),
  // down, down, J: off she stumbles, still asleep, and walks straight through them
  '22L': m({ id: '22L', name: 'Bump in the Night', startup: 8, active: 16, recovery: 18, damage: 70, hitstun: 26, blockstun: 15, hitstop: 16, push: 80,
    box: { x: 50, y: 400, w: 620, h: 1000 }, level: 'mid', special: true, juggle: 3, chip: 7, drive: { from: 4, to: 24, vx: 105 }, launch: { vx: 55, vy: 96 }, knockdown: true, cancels: ['super', 'ultra'] }),
  // J, J, J, then K: the pillow brought down from overhead, a lullaby with a thump in it
  'LLLH': m({ id: 'LLLH', name: 'Lullaby Slam', startup: 12, active: 4, recovery: 22, damage: 95, hitstun: 30, blockstun: 17, hitstop: 20, push: 40,
    box: { x: 100, y: 300, w: 850, h: 1200 }, level: 'overhead', special: true, juggle: 3, chip: 9, launch: { vx: 30, vy: 92 }, knockdown: true, cancels: ['super', 'ultra'], drive: { from: 2, to: 12, vx: 25 } }),
  'throw': m({ id: 'throw', name: 'Throw', startup: 4, active: 3, recovery: 22, damage: 115, hitstun: 40, blockstun: 0, hitstop: 18, push: 40,
    box: { x: 100, y: 500, w: 500, h: 900 }, level: 'mid', throwMove: true, knockdown: true, launch: { vx: 50, vy: 144 }, juggle: 0 }),
};

// what the traps and ripostes hit with
export const APPLE: Move = m({ id: 'apple', name: 'Apple', startup: 0, active: 0, recovery: 0, damage: 80, hitstun: 30, blockstun: 16, hitstop: 16, push: 20,
  box: { x: 0, y: 0, w: 0, h: 0 }, level: 'low', launch: { vx: 12, vy: 172 }, chip: 10, juggle: 2 });
export const RIPOSTE: Move = m({ id: 'riposte', name: 'Mirrored', startup: 0, active: 0, recovery: 0, damage: 110, hitstun: 30, blockstun: 0, hitstop: 24, push: 40,
  box: { x: 0, y: 900, w: 600, h: 300 }, level: 'mid', launch: { vx: 50, vy: 148 }, juggle: 0 });

export type CharId = 'goldilocks' | 'snowwhite' | 'pan' | 'redhood' | 'star';
export interface Character {
  name: string; moves: Record<string, Move>;
  walkF: number; walkB: number; run: number; dash: number; jump: number; hop: number; height: number;
  superName: string;
  ultraName: string;
  float?: number;          // frames he can hang in the air while up is held
}

// walk speeds match the pace of each fighter's walk animation
export const ROSTER: Record<CharId, Character> = {
  goldilocks: { name: 'Goldilocks', moves: GOLDILOCKS, walkF: 36, walkB: 30, run: 88, dash: 150, jump: 176, hop: 127, height: 1620, superName: 'PORRIDGE STORM!', ultraName: 'JUST RIGHT!' },
  snowwhite: { name: 'Snow White', moves: SNOW_WHITE, walkF: 22, walkB: 18, run: 70, dash: 128, jump: 168, hop: 120, height: 1720, superName: 'POISONED APPLE!', ultraName: 'GLASS COFFIN!' },
  pan: { name: 'Peter Pan', moves: PETER_PAN, walkF: 40, walkB: 34, run: 96, dash: 175, jump: 178, hop: 132, height: 1620, superName: 'NEVER GROW UP!', ultraName: 'SECOND STAR TO THE RIGHT!', float: 42 },
  redhood: { name: 'Red Riding Hood', moves: RED_HOOD, walkF: 32, walkB: 26, run: 94, dash: 165, jump: 174, hop: 125, height: 1660, superName: 'THE HUNTER!', ultraName: 'WHAT BIG TEETH!' },
  star: { name: 'Sleeping Beauty', moves: STAR, walkF: 24, walkB: 22, run: 66, dash: 130, jump: 170, hop: 122, height: 1680, superName: 'SWEET DREAMS!', ultraName: 'HUNDRED-YEAR SLEEP!' },
};
