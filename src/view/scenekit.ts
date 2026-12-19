// What the super scenes are written with: the looks on their faces, the opening title, and the arithmetic for things that fly
// apart, drift down, grow or circle. No choreography lives here: every scene's own is written out in supers.ts and scripts.ts.
import type { PropKind } from './props3d';
import { HANDBACK } from './reel';
import type { Cue, PathKey, Prop, V3 } from './reel';

export const TAU = Math.PI * 2;
export const SURE = { smirk: 1, angry: 0.3 }, MAD = { angry: 1, open: 1 }, SMUG = { smirk: 1 }, OUCH = { hurt: 1, open: 0.6 }, WIDE = { wide: 1, open: 1 }, DOZY = { blink: 1, smile: 1 }, OUT = { blink: 1, open: 0.4 };

/** The name of the move, as the stage falls away. */
export const named = (colour: string): Cue[] => [[0, 'flash', colour, 0.8], [0, 'sound', 'super'], [10, 'title'], [10, 'shake', 0.05]];
/** The last key of a scene: the victim in the air where the fight picks them up. */
export const handback = (t: number, trip: number): PathKey => [t, HANDBACK[0], HANDBACK[1], 0, trip];
/** Thrown up to a height and over, and down again `air` frames after `t`. */
export const flung = (t: number, air: number, x0: number, x1: number, up: number, land = 0): PathKey[] => {
  const rise = Math.round(air * 0.46);
  return [[t + rise, (x0 + x1) / 2, up, 0, rise], [t + air, x1, land, 0, air - rise]];
};

// scatters that don't keep step with each other, or the pieces fall in strings
const scatter = (i: number): V3 => [(i * 0.618) % 1, (i * 0.414 + 0.3) % 1, (i * 0.732 + 0.6) % 1];
const many = (n: number, make: (i: number, a: number, b: number, c: number) => Prop) => Array.from({ length: n }, (_, i) => make(i, ...scatter(i)));

/** Pieces thrown out of a point, each its own way, and left to fall. */
export const debris = (k: PropKind, tint: string, at: V3, n: number, power: number, size: number, from: number, till = from + 80): Prop[] => many(n, (_, a, b, c) =>
  ({ k, tint, at, v: [(a - 0.45) * power * 1.7, power * (0.35 + b * 0.75), (c - 0.6) * power * 0.9], size: size * (0.55 + c * 0.9), rot: [a * 6, b * 6, c * 6], turn: [8 * (b - 0.5) + 4, 6 * (a - 0.5), 9 * (c - 0.5)], from, till }));
/** Things that come up out of the ground one after the next. */
export const grow = (k: PropKind, tint: string, places: [x: number, z: number, size: number, lean?: number][], from: number, till?: number, gap = 4): Prop[] =>
  places.map(([x, z, size, lean = 0], i): Prop => ({ k, tint, at: [x, -size * 1.05, z], to: [x, 0, z], size, rot: [0, i * 1.3, lean], from: from + i * gap, ...(till ? { till } : {}) }));
/** Things going round somebody. */
export const halo = (k: PropKind, tint: string, on: 'a' | 'v', h: number, n: number, r: number, size: number, from: number, till: number): Prop[] => many(n, (i) => {
  const a = (i / n) * TAU;
  return { k, tint, on, at: [Math.cos(a) * r, h, Math.sin(a) * r], to: [Math.cos(a + 2.6) * r, h + 0.1, Math.sin(a + 2.6) * r], size, turn: [0, 9, 0], ease: 'lin', from: from + i * 2, till };
});
/** Things drifting down through the picture. */
export const fall = (k: PropKind, tint: string, x: number, top: number, n: number, size: number, from: number, till: number): Prop[] => many(n, (i, a, b) =>
  ({ k, tint, at: [x + (a - 0.5) * 5, top + b * 1.6, (b - 0.65) * 2.6], v: [(b - 0.5) * 0.8, -0.5 - a * 0.5, 0], g: 0.5, size: size * (0.6 + b * 0.8), rot: [a * 3, b * 5, a * 5], turn: [3, 5 * (a - 0.5), 6 * (b - 0.5)], from: from + i * 2, till }));
/** Cloud to go up or down through, either side of the way. */
export const clouds = (x: number, low: number, high: number, n: number, seed = 1): Prop[] => many(n, (i) => {
  const [a, b] = scatter(i + seed * 3);
  return { k: 'cloud', at: [x + (a < 0.5 ? -1 : 1) * (1.5 + b * 3.4), low + ((high - low) * i) / Math.max(1, n - 1), -0.8 - b * 3], size: 1.3 + a * 1.6, rot: [0, (a - 0.5) * 0.9, 0] };
});
