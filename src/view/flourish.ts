// What a special move brings with it, in the fight itself: the giant's foot, a beanstalk, a gust of breath. Solid things,
// each placed by the move's own frame so it arrives on the frame the sim lands the blow, where the sim's hit box is.
// Pictures only: nothing here is read by the sim. A move that is cut short takes its things away with it.
import * as THREE from 'three';
import { moveOf, type Game } from '../sim/game';
import { GRIP, placeProp } from './cinema';
import type { Fighter } from './fighter';
import { buildProp } from './props3d';
import type { Prop, V3 } from './reel';

/** Metres are counted from where the fighter stood as the move began, forward and up; frames from the move's first. */
const stalk = (x: number, tall: number, hit: number, till: number): Prop[] => [
  { k: 'stalk', solid: true, at: [x, -tall, -0.15], to: [x, 0, -0.15], size: tall, from: hit - 5, till: hit + 1, ease: 'out' },
  { k: 'stalk', solid: true, at: [x, 0, -0.15], size: tall, from: hit + 2, till: till - 12 },
  { k: 'stalk', solid: true, at: [x, 0, -0.15], to: [x, -tall - 0.1, -0.15], size: tall, from: till - 11, till, ease: 'in' },
  ...[0, 1, 2, 3].map((i): Prop => ({ k: 'rock', tint: '#6a4a30', at: [x, 0.1, 0.1], v: [(i - 1.5) * 1.3, 2.6 + (i % 2), 0.5], size: 0.16, turn: [4, 3, 2], from: hit - 3, till: hit + 26 })),
];
/** Breath, rolling away from his mouth: `n` puffs of it, each a little behind the last and swelling as it goes. */
const breath = (n: number, hit: number, last: number, far: number, size: number, y = 1.15): Prop[] => Array.from({ length: n }, (_, i): Prop => {
  const from = hit - 3 + Math.round((i * (last - hit)) / Math.max(1, n));
  return { k: 'cloud', tint: i % 2 ? '#ffffff' : '#d9e6f2', at: [0.6, y + ((i % 3) - 1) * 0.06, 0.15], to: [far - (i % 2) * 0.25, y + ((i % 3) - 1) * size * 0.45, 0.15 - (i % 2) * 0.3], size: size * 0.2, size2: size * 0.75, turn: [0, 0, -1.2], from, till: from + 16, ease: 'out' };
});
const feathers = (n: number, at: V3, spread: V3, from: number, gap: number, flat = false): Prop[] => Array.from({ length: n }, (_, i): Prop => {
  const a = i * 2.4, go: V3 = [spread[0] * (0.7 + 0.3 * Math.cos(a)), spread[1] * Math.sin(a), spread[2] * Math.cos(a * 1.7)];
  return { k: 'feather', tint: i % 3 ? '#ffffff' : '#fff2a8', at, v: go, g: flat ? 0.4 : 3, size: 0.3, rot: flat ? [0, 0, -Math.PI / 2] : [0, 0, a], turn: flat ? [6, 0, 0] : [2, 3, 5], from: from + i * gap, till: from + i * gap + 24 };
});
const jaws = (x: number, y: number, hit: number, size: number): Prop[] => [
  { k: 'jaw_top', tint: '#8a3a30', at: [x, y + size * 0.75, 0.1], to: [x, y + 0.08, 0.1], size, from: hit - 6, till: hit, ease: 'in' },
  { k: 'jaw_top', tint: '#8a3a30', solid: 'in', at: [x, y + 0.08, 0.1], size, from: hit + 1, till: hit + 14 },
  { k: 'jaw_bottom', tint: '#8a3a30', solid: 'in', at: [x, y - 0.08, 0.1], size, from: hit + 1, till: hit + 14 },
  { k: 'jaw_bottom', tint: '#8a3a30', at: [x, y - size * 0.75, 0.1], to: [x, y - 0.08, 0.1], size, from: hit - 6, till: hit, ease: 'in' },
];

export const FLOURISH: Record<string, Prop[]> = {
  // too cold: ice off the end of the spoon
  'goldilocks:4S': [0, 1, 2, 3, 4].map((i): Prop => ({ k: 'shard', tint: '#bfeaff', at: [1.1, 1.3, 0.1], v: [1.6 + i * 0.3, 1.8 - i * 0.7, 0.4 * (i - 2)], size: 0.2, turn: [4, 6, 5], from: 11 + (i % 2), till: 32 })),
  // the mirror, up for as long as it answers back
  'snowwhite:4S': [0, 1, 2, 3, 4, 5].map((i): Prop => { const a = (i / 6) * Math.PI * 2; return { k: 'shard', tint: '#d8f2ff', at: [0.62, 1.1 + Math.sin(a) * 0.55, 0.15 + Math.cos(a) * 0.35], size: 0.34, rot: [0, 0.6, a], turn: [0, 2.4, 0], from: 2, till: 30 }; }),
  'pan:22S': feathers(7, [0.2, 1.5, 0.1], [2.2, 2, 1], 9, 1),
  'star:5S': [0, 1, 2].map((i): Prop => ({ k: 'zzz', at: [0.15, 1.6, 0.1], to: [0.45 + i * 0.12, 2.3, 0.1], size: 0.16, size2: 0.32, turn: [0, 0, 0.3], from: 3 + i * 9, till: 24 + i * 9, ease: 'lin' })),
  'wolf:4S': breath(4, 8, 18, 1.7, 0.7),
  'wolf:236S': breath(7, 16, 34, 2.1, 0.95),
  'wolf:63214S': jaws(0.62, 1.05, 7, 0.85),
  'wolf:22S': [...breath(8, 22, 32, 2.6, 1.5, 1.0), ...[0, 1, 2, 3, 4].map((i): Prop => ({ k: i % 2 ? 'plank' : 'brick', at: [0.9 + i * 0.12, 0.3, -0.2], v: [4 + i * 0.5, 3 + (i % 3), 0.3 * (i - 2)], size: 0.3, turn: [5, 4, 7], from: 22 + i, till: 60 }))],
  // the fist leaves on its string, and is wound back in
  'pinocchio:6S': [
    { k: 'fist', tint: '#c98a50', solid: true, at: [0.55, 1.3, 0.1], to: [1.5, 1.3, 0.1], size: 0.4, from: 10, till: 15, ease: 'out' },
    { k: 'fist', tint: '#c98a50', solid: 'in', at: [1.5, 1.3, 0.1], to: [0.5, 1.2, 0.1], size: 0.4, from: 16, till: 32, ease: 'io' },
  ],
  'pinocchio:63214S': [
    { k: 'cross', at: [0.7, 3.4, 0], to: [0.7, 2.5, 0], size: 0.9, turn: [0, 1.2, 0.3], from: 2, till: 34, ease: 'out' },
    ...[-0.3, 0.3].flatMap((x) => [-0.16, 0.16].map((z): Prop => ({ k: 'string', at: [0.7 + x, 2.4, z], to: [0.7 + x * 0.7, 1.1, z], size: 1.5, from: 3, till: 34, ease: 'out' }))),
  ],
  'santa:2S': [{ k: 'cane', on: 'aLeft', at: [0.12, 0.2, 0.05], size: 1.1, rot: [0, 0, -0.5], from: 1, till: 34 }],
  'santa:236S': [0, 1, 2].map((i): Prop => ({ k: 'gift', tint: ['#d8343c', '#2f8a4a', '#f0b030'][i], at: [0.55, 1.2, 0.1], v: [5.4 - i * 1.1, 1.2 + i * 1.1, 0.2 * (i - 1)], size: 0.34 + 0.06 * (i % 2), turn: [3, 4, 6], from: 13 + i * 2, till: 44 })),
  'santa:63214S': [{ k: 'chimney', solid: true, at: [0.75, -1.5, -0.25], to: [0.75, 0, -0.25], size: 1.3, from: 4, till: 10, ease: 'out' }, { k: 'chimney', solid: 'in', at: [0.75, 0, -0.25], size: 1.3, from: 11, till: 30 }],
  'santa:22S': [{ k: 'gift', tint: '#d8343c', solid: true, at: [0.75, 3.8, 0.1], to: [0.75, 0.5, 0.1], size: 1, from: 2, till: 10, ease: 'in' }, { k: 'gift', tint: '#d8343c', solid: 'in', at: [0.75, 0.5, 0.1], size: 1, size2: 0.9, from: 11, till: 32 }],
  'santa:22H': [{ k: 'log', on: 'aHand', at: [0.25, 0.1, 0.05], size: 1.2, rot: [0, 0, 1.2], from: 2, till: 40 }],
  'jack:22L': [{ k: 'axe', on: 'aHand', at: [0.1, 0.2, 0.05], size: 1, rot: [0, 0, -0.6], turn: [0, 0, -0.9], from: 1, till: 30 }],
  'jack:4S': [{ k: 'bean', at: [0.6, 1.3, 0.1], to: [1.7, 1.2, 0.1], arc: 0.12, size: 0.2, turn: [0, 0, -9], from: 10, till: 22, ease: 'lin' }],
  'jack:2S': stalk(0.53, 2.3, 6, 42),
  'jack:236S': [{ k: 'bean', at: [0.5, 0.5, 0.1], to: [0.93, 0.05, 0.1], arc: 0.3, size: 0.16, turn: [0, 0, -6], from: 5, till: 18, ease: 'in' }, ...stalk(0.93, 1.8, 22, 56)],
  'jack:63214S': [
    { k: 'foot', solid: true, at: [1, 7, -0.4], to: [1, 0, -0.4], size: 1.9, from: 14, till: 26, ease: 'in' },
    { k: 'foot', solid: true, at: [1, 0, -0.4], size: 1.9, from: 27, till: 38 },
    { k: 'foot', solid: true, at: [1, 0, -0.4], to: [1, 8, -0.4], size: 1.9, from: 39, till: 59, ease: 'in' },
  ],
  'jack:22S': [
    { k: 'fist', solid: true, at: [-4, 1, -0.5], to: [0.95, 0.85, -0.1], size: 1.25, from: 15, till: 24, ease: 'in' },
    { k: 'fist', solid: true, at: [0.95, 0.85, -0.1], to: [1.15, 0.85, -0.1], size: 1.25, from: 25, till: 34 },
    { k: 'fist', solid: true, at: [1.15, 0.85, -0.1], to: [-5, 1.6, -0.9], size: 1.25, from: 35, till: 58, ease: 'in' },
  ],
  'jack:22H': [{ k: 'bean', on: 'aHand', at: [0.08, 0, 0.06], size: 0.2, turn: [0, 0, 4], from: 0, till: 14 }],
  'duckling:4S': feathers(6, [0.35, 1.2, 0.15], [1.2, 1.6, 0.6], 2, 2),
  'duckling:2S': feathers(6, [0.45, 1.3, 0.1], [1, 3, 0.7], 5, 1),
  'duckling:236S': feathers(12, [0.45, 1.15, 0.1], [5, 0.7, 0.3], 13, 1, true),
  'duckling:22S': feathers(9, [0.2, 1.1, 0.1], [2.2, 1.4, 1.6], 14, 1),
};

export class Flourishes {
  readonly group = new THREE.Group();
  private made = new Map<string, THREE.Group>();
  private began = [{ key: '', x: 0, frame: 0 }, { key: '', x: 0, frame: 0 }];

  hide() { for (const o of this.made.values()) o.visible = false; }

  /** Puts everything where this frame of the fight wants it. */
  update(g: Game, views: { view: Fighter; holder: THREE.Group }[]) {
    this.hide();
    g.f.forEach((p, i) => {
      const was = this.began[i], key = `${p.char}:${p.move}`, list = p.state === 'attack' && moveOf(p) ? FLOURISH[key] : undefined;
      if (!list) { was.key = ''; return; }
      if (was.key !== key || p.frame < was.frame) { was.key = key; was.x = p.x / 1000; }
      was.frame = p.frame;
      list.forEach((prop, n) => {
        if (p.frame < (prop.from ?? 0) || p.frame > (prop.till ?? Infinity)) return;
        const id = `${i}:${key}:${n}`;
        let o = this.made.get(id);
        if (!o) { this.made.set(id, (o = new THREE.Group())); o.add(buildProp(prop.k, prop.tint)); this.group.add(o); }
        if (p.guardedAt && (prop.from ?? 0) > p.guardedAt + 1) return;                     // guarded before this came out: it never does
        placeProp(o, prop, p.frame, prop.till ?? 60, this.hold(prop, p.facing, was.x, views[i]), was.x, p.facing);
        if (p.guardedAt) o.scale.multiplyScalar(Math.max(0.001, 1 - Math.max(0, p.frame - p.guardedAt - 2) / 8));
      });
    });
  }

  private hold(p: Prop, facing: number, x: number, s: { view: Fighter; holder: THREE.Group }): V3 {
    const grip = p.on && GRIP[p.on], bone = grip ? s.view.bone(grip) ?? s.view.bone(`mixamorig${grip}`) : null;
    if (!bone) return [0, p.on ? 1.2 : 0, 0];
    s.holder.updateWorldMatrix(true, true);
    const at = bone.getWorldPosition(new THREE.Vector3());
    return [(at.x - x) * facing, at.y, at.z];
  }
}
