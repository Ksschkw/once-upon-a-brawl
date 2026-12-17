// Keyboard and gamepad -> one input bit mask per player per frame.
import { DOWN, H, L, LEFT, M, RIGHT, S, UP } from '../sim/input';
import { pads } from './pads';

type Map_ = Record<string, number>;
const PLAYER1: Map_ = { KeyW: UP, KeyS: DOWN, KeyA: LEFT, KeyD: RIGHT, Space: UP, KeyJ: L, KeyK: H, KeyL: S, KeyI: M, KeyU: L | H };
const PLAYER2: Map_ = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Numpad1: L, Numpad2: H, Numpad3: S, Numpad5: M };

const held = new Set<string>();
const tapped = new Set<string>();          // a tap shorter than a frame still counts once

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code in PLAYER1 || e.code in PLAYER2) e.preventDefault();
  if (!e.repeat) tapped.add(e.code);
  held.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());

/** Standard layout: X/square light, Y/triangle heavy, B/circle special, A/cross MAX, RB/R1 throw, the d-pad or the
 *  left stick to move. Player one has the first pad plugged in, player two the second. */
const PAD_BUTTONS: [number, number][] = [[2, L], [3, H], [1, S], [0, M], [5, L | H], [12, UP], [13, DOWN], [14, LEFT], [15, RIGHT]];

function pad(index: number): number {
  const p = pads()[index];
  if (!p) return 0;
  let mask = 0;
  for (const [button, bit] of PAD_BUTTONS) if (p.buttons[button]?.pressed) mask |= bit;
  if (p.axes[0] < -0.45) mask |= LEFT;
  if (p.axes[0] > 0.45) mask |= RIGHT;
  if (p.axes[1] < -0.55) mask |= UP;
  if (p.axes[1] > 0.55) mask |= DOWN;
  return mask;
}

export function read(player: 0 | 1): number {
  const map = player === 0 ? PLAYER1 : PLAYER2;
  let mask = pad(player);
  for (const [code, bit] of Object.entries(map)) if (held.has(code) || tapped.has(code)) mask |= bit;
  if (mask & UP && mask & DOWN) mask &= ~DOWN;
  return mask;
}

export const endFrame = () => tapped.clear();
