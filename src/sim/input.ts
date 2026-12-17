// Inputs are bit masks so a whole frame of one player is a single small integer (rollback friendly).
import { CHAINS, CharId, INPUTS, Motion } from './moves';

export const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, L = 16, H = 32, S = 64, M = 128;
/** Not keys: put in the buffer by the sim when L has been held long enough, or let go before that. */
export const HELD = 256, TAP = 512;
/** Marks a press that waited in the queue: the directions it was made with ride along in its low bits. */
export const QDIR = 1024;
/** Frames L must be held for a held special; frames back must be held to store a charge, and how long it keeps. */
export const HOLD = 18, CHARGE = 30, CHARGE_KEEP = 12;

export const HISTORY = 24;

/** Numpad direction relative to facing: 6 is forward, 4 is back, 2 is down. */
export function numpad(input: number, facing: 1 | -1): number {
  const x = (input & RIGHT ? 1 : 0) - (input & LEFT ? 1 : 0);
  const y = (input & UP ? 1 : 0) - (input & DOWN ? 1 : 0);
  return 5 + x * facing + 3 * y;
}

/**
 * Did the directions pass through each step in order, recently? `history` is oldest first.
 * Each step is a set of accepted numpad digits, so missed diagonals are forgiven.
 */
export function motion(history: number[], steps: number[][], window: number): boolean {
  let step = steps.length - 1;
  for (let i = history.length - 1; i >= 0 && i >= history.length - window; i--) {
    if (steps[step].includes(history[i])) {
      step--;
      if (step < 0) return true;
    }
  }
  return false;
}

const FWD = [6, 9, 3], BACK = [4, 7, 1], DOWNS = [1, 2, 3];
const NOT_FWD = [5, 2, 8, 4], NOT_BACK = [5, 2, 8, 6], NOT_DOWN = [4, 5, 6, 7, 8, 9];

/** Down, let go, down again, and still down. */
export const downDown = (history: number[]) => DOWNS.includes(history[history.length - 1] ?? 5) && motion(history, [DOWNS, NOT_DOWN, DOWNS], 18);

/** Whether the directions just made this motion (the button comes with the last of them). */
export function madeMotion(kind: Motion, history: number[], charged = false): boolean {
  const now = history[history.length - 1] ?? 5;
  const forward = now === 6 || now === 9;
  const back = now === 4 || now === 7;
  return kind === 'ff' ? forward && motion(history, [FWD, NOT_FWD, FWD], 18)
    : kind === 'bf' ? forward && motion(history, [BACK, FWD], 14)
    : kind === 'fb' ? back && motion(history, [FWD, BACK], 14)
    : kind === 'bb' ? back && motion(history, [BACK, NOT_BACK, BACK], 18)
    : kind === 'dd' ? downDown(history)
    : kind === 'db' ? back && motion(history, [DOWNS, [4, 7]], 14)
    : kind === 'df' ? forward && motion(history, [DOWNS, [6, 9]], 14)
    : forward && charged;
}

/** Which special a press of S means for this fighter. '' where a plain L waits to see whether it is held. */
export function specialFor(history: number[], char: CharId = 'goldilocks', charged = false): string {
  const own = INPUTS[char];
  const now = history[history.length - 1] ?? 5;
  const forward = now === 6 || now === 9;
  const back = now === 4 || now === 7;
  for (const [kind, id] of own.motions) if (madeMotion(kind, history, charged)) return id;
  if (now <= 3) return '2S';
  if (forward) return '6S';
  if (back || now === 1) return own.back ?? '4S';
  return own.hold ? '' : '5S';
}

/** A special in the air, or '' where they have none. */
export function airSpecialFor(history: number[], char: CharId): string {
  const air = INPUTS[char].air;
  if (!air) return '';
  const now = history[history.length - 1] ?? 5;
  if (air.ff && (now === 6 || now === 9) && motion(history, [FWD, NOT_FWD, FWD], 18)) return air.ff;
  return air.any ?? '';
}

/**
 * The presses, a frame each, that make one fighter's move while facing `fwd`: for the computer and the dev rooms.
 * Null for a move made in some other way.
 */
function motionPresses(kind: Motion, fwd: number, back: number, button: number): number[] {
  if (kind === 'ff') return [fwd, 0, 0, fwd | button];
  if (kind === 'bf') return [back, back, fwd | button];
  if (kind === 'fb') return [fwd, fwd, back | button];
  if (kind === 'bb') return [back, 0, 0, back | button];
  if (kind === 'dd') return [DOWN, 0, 0, DOWN | button];
  if (kind === 'db') return [DOWN, DOWN, back, back | button];
  if (kind === 'df') return [DOWN, DOWN, fwd, fwd | button];
  return [...Array<number>(CHARGE + 4).fill(back), fwd | button];
}

export function pressesFor(char: CharId, id: string, fwd: number, back: number): number[] | null {
  const own = INPUTS[char];
  const motion = own.motions.find(([, m]) => m === id)?.[0];
  const jump = [...Array<number>(6).fill(UP), ...Array<number>(10).fill(0)];
  if (motion) return motionPresses(motion, fwd, back, S);
  if (id === '22L') return motionPresses(CHAINS[char].light, fwd, back, L);
  if (id === 'ex') return own.ex ? motionPresses(own.ex, fwd, back, S | H) : null;
  if (own.hold?.held === id) return [...Array<number>(HOLD + 2).fill(S), 0];
  if (own.hold?.tap === id && id === '5S') return [S, 0];
  if (own.air?.any === id) return [...jump, S];
  if (own.air?.ff === id) return [...jump, fwd, 0, 0, fwd | S];
  if (id === '5S') return own.hold ? null : [S];
  if (id === '6S') return [fwd, fwd | S];
  if (id === '4S') return own.back || own.hold?.held === '4S' ? null : [back, back | S];
  if (id === '2S') return [DOWN, DOWN, DOWN | S];
  return null;
}
