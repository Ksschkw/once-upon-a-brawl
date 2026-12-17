// Helpers called in by a special: deterministic little actors that hit once and leave.
import type { AssistKind, Box, Move } from './moves';

export interface Assist { owner: number; kind: AssistKind; x: number; y: number; facing: 1 | -1; age: number; hit: boolean }

export interface AssistData {
  life: number;
  active: [number, number];          // ages at which it can hit
  box: Box;                          // relative to the helper, x forward
  move: Move;
}

const strike = (name: string, damage: number, level: Move['level'], hitstun: number, launch?: Move['launch']): Move =>
  ({ id: name, name, startup: 0, active: 0, recovery: 0, damage, hitstun, blockstun: 18, hitstop: 14, push: 45,
    box: { x: 0, y: 0, w: 600, h: 600 }, level, launch, chip: 8, juggle: 2 });

export const ASSISTS: Record<AssistKind, AssistData> = {
  mama: { life: 80, active: [8, 70], box: { x: -350, y: 0, w: 700, h: 1400 }, move: strike('Mama Bear', 95, 'mid', 30, { vx: 48, vy: 110 }) },
  baby: { life: 74, active: [4, 70], box: { x: -260, y: 0, w: 520, h: 560 }, move: strike('Baby Bear', 55, 'low', 30, { vx: 14, vy: 132 }) },
  miner: { life: 66, active: [28, 36], box: { x: -360, y: 0, w: 720, h: 1100 }, move: strike('Dwarf', 90, 'low', 30, { vx: 16, vy: 165 }) },
  // Red Riding Hood's ultimate: he rides the whole stage and takes everything in the way
  hunter: { life: 96, active: [16, 86], box: { x: -600, y: 0, w: 1800, h: 2400 }, move: { ...strike('The Hunter', 320, 'mid', 52, { vx: 70, vy: 190 }), isSuper: true, cinema: 330, chip: 40, blockstun: 28 } },
  // Sleeping Beauty's pillow: thrown flat, sinking, and it flops off whatever it hits
  pillow: { life: 60, active: [1, 34], box: { x: -260, y: -220, w: 520, h: 440 }, move: strike('Pillow', 70, 'mid', 24) },
  pixie: { life: 100, active: [8, 96], box: { x: -230, y: -230, w: 460, h: 460 }, move: strike('Pixie', 40, 'mid', 46) },
};

export function summon(owner: number, kind: AssistKind, from: { x: number; facing: 1 | -1 }, foe: { x: number }): Assist {
  const a: Assist = { owner, kind, x: from.x, y: 0, facing: from.facing, age: 0, hit: false };
  if (kind === 'mama') a.x = from.x - from.facing * 3400;                  // charges in from off screen
  if (kind === 'hunter') a.x = from.x - from.facing * 4600;               // comes from far behind her
  if (kind === 'baby') a.x = from.x + from.facing * 300;                   // rolls along the floor
  if (kind === 'miner') a.x = foe.x;                                       // tunnels up underfoot
  if (kind === 'pillow') { a.x = from.x + from.facing * 420; a.y = 1100; }
  if (kind === 'pixie') { a.x = from.x + from.facing * 450; a.y = 1100; }
  return a;
}

/** One frame of travel. Integers only. */
export function drift(a: Assist, foe: { x: number; y: number }) {
  a.age++;
  if (a.kind === 'mama') a.x += a.facing * 130;
  if (a.kind === 'hunter') a.x += a.facing * 140;
  if (a.kind === 'baby') a.x += a.facing * 72;
  if (a.kind === 'pillow') {
    a.x += a.facing * (a.hit ? -18 : 105);
    a.y = Math.max(200, a.y - (a.hit ? 34 : Math.trunc(a.age / 3)));
  }
  if (a.kind === 'pixie') {
    a.x += a.facing * (a.hit ? -20 : 48);
    const want = a.hit ? 2600 : foe.y + 1000;
    a.y += Math.max(-14, Math.min(a.hit ? 30 : 14, want - a.y));
  }
}
