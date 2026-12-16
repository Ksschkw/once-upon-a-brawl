// Inputs are bit masks so a whole frame of one player is a single small integer (rollback friendly).
export const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, L = 16, H = 32, S = 64, M = 128;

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
const NOT_FWD = [5, 2, 8, 4], NOT_DOWN = [4, 5, 6, 7, 8, 9];

/** Down, let go, down again, and still down. */
export const downDown = (history: number[]) => DOWNS.includes(history[history.length - 1] ?? 5) && motion(history, [DOWNS, NOT_DOWN, DOWNS], 18);

/** Which special a press of S means. Every command is taps, which a keyboard does well; no rolling motions. */
export function specialFor(history: number[]): string {
  const now = history[history.length - 1] ?? 5;
  const forward = now === 6 || now === 9;
  if (forward && motion(history, [FWD, NOT_FWD, FWD], 18)) return '236S';       // forward, forward
  if (forward && motion(history, [BACK, FWD], 14)) return '63214S';             // back, forward
  if (downDown(history)) return '22S';
  if (now <= 3) return '2S';
  if (forward) return '6S';
  if (now === 4 || now === 7) return '4S';
  return '5S';
}
