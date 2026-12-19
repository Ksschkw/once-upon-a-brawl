// The super and ultra scenes, walked frame by frame without a browser: as long as the sim holds still for, each fighter's
// own, and one unbroken take. What a picture is worth still has to be looked at (dev/moves.html).
import { describe, expect, it } from 'vitest';
import { ROSTER } from '../sim/moves';
import { ASSISTS } from '../sim/assists';
import type { CharId } from '../sim/moves';
import { SCRIPTS } from './scripts';
import { HANDBACK, HOME, LIVE, Reel } from './reel';
import type { Beat, Shown, V3 } from './reel';

const IDS = Object.keys(ROSTER) as CharId[];
const KINDS = ['super', 'ultra'] as const;
const SCENES = IDS.flatMap((id) => KINDS.map((kind) => [id, kind, SCRIPTS[id][kind]] as const));
/** Red's super is the Hunter: the scene is his, and shorter, because the fight carries on round him. */
const hunter = (id: CharId, kind: string) => id === 'redhood' && kind === 'super';
const hold = (id: CharId, kind: 'super' | 'ultra') => (hunter(id, kind) ? ASSISTS.hunter.move.cinema : ROSTER[id].moves[kind]!.cinema);
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** A point as it falls on a 16:9 screen, -1..1 each way. */
function screen(c: Shown, p: V3): [number, number] {
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const f = unit(sub(c.look, c.eye)), r = unit(cross(f, [0, 1, 0])), up = cross(r, f), d = sub(p, c.eye), z = dot(d, f), k = Math.tan((c.fov * Math.PI) / 360);
  return z <= 0.1 ? [9, 9] : [dot(d, r) / (z * k * (16 / 9)), dot(d, up) / (z * k)];
}

describe('the scenes as a set', () => {
  it('no two scenes share a beat or a shape', () => {
    const seen = new Map<string, string>();
    for (const [id, kind, beats] of SCENES) for (const b of beats) {
      const sig = JSON.stringify([b.a.m, b.cam]), other = seen.get(sig);
      expect(other, `${id} ${kind} shares a beat with ${other}`).toBeUndefined();
      seen.set(sig, `${id} ${kind}`);
    }
    const shapes = SCENES.map(([, , beats]) => beats.map((b) => `${b.sky}${b.len}`).join('>'));
    expect(new Set(shapes).size, 'each scene has its own run of places and lengths').toBe(shapes.length);
  });
});

describe.each(SCENES)('%s %s', (id, kind, beats: Beat[]) => {
  const reel = new Reel(beats), all = Array.from({ length: reel.total }, (_, f) => reel.at(f));
  const where = (s: Shown) => `beat ${s.i + 1} (${s.beat.sky}) +${s.u}`;
  const cutAt = new Set(beats.flatMap((b, i) => (b.cut ? [reel.starts[i]!] : [])));

  it('lasts as long as the move holds the fight still for', () => {
    expect(reel.total).toBe(hold(id, kind));
  });

  it('runs to the length of its kind, every beat two seconds unless it is a deliberate quick one', () => {
    for (const b of beats) (b.quick ? expect(b.len, 'quick').toBeLessThan(120) : expect(b.len, b.sky).toBeGreaterThanOrEqual(120));
    if (hunter(id, kind)) return;
    expect(reel.total).toBeGreaterThanOrEqual(kind === 'super' ? 480 : 720);
    expect(reel.total).toBeLessThanOrEqual(kind === 'super' ? 660 : 1080);
    if (kind === 'ultra') expect(beats.length).toBeGreaterThan(SCRIPTS[id].super.length);
  });

  it('is one take: it leaves the live camera, comes back to it, and jumps only where it says why', () => {
    const live = (c: typeof LIVE, v: V3): V3 => [v[0] * 0.5, v[1] * 0.5 + c[7]!, 0], first = all[0]!, last = all.at(-1)!;
    expect(gap(first.look, live(LIVE, [0.95, 0, 0])), 'in').toBeLessThan(0.15);
    expect(gap(last.look, live(HOME, HANDBACK)), 'out').toBeLessThan(0.15);
    expect(Math.abs(last.roll)).toBeLessThan(0.02);
    for (let f = 1; f < all.length; f++) {
      if (cutAt.has(f)) continue;
      const a = all[f - 1]!, b = all[f]!;
      expect(gap(a.eye, b.eye), `${where(b)}: eye jumps`).toBeLessThan(0.5);
      expect(gap(a.look, b.look), `${where(b)}: look jumps`).toBeLessThan(0.4);
      expect(Math.abs(a.roll - b.roll), `${where(b)}: roll jumps`).toBeLessThan(0.035);
    }
    for (const b of beats) if (b.cut) expect(b.cut.length).toBeGreaterThan(20);
    expect(cutAt.size, 'cuts are for shocks').toBeLessThanOrEqual(2);
  });

  it('never parks the camera: every second of it travels, and it stays on its side of the line', () => {
    for (const s of all) expect(s.eye[2], `${where(s)} crosses the line`).toBeGreaterThan(0.6);
    for (let f = 0; f + 60 < all.length; f += 15) {
      let far = 0;
      for (let k = f; k < f + 60; k++) if (!cutAt.has(k + 1)) far += gap(all[k]!.eye, all[k + 1]!.eye);
      expect(far, `${where(all[f]!)}: the camera stands still`).toBeGreaterThan(0.25);
    }
  });

  it('carries both bodies across every join, and hands them back where the fight picks them up', () => {
    for (let f = 1; f < all.length; f++) for (const role of ['a', 'v'] as const) {
      if (cutAt.has(f)) continue;
      expect(gap(all[f - 1]![role].pos, all[f]![role].pos), `${where(all[f]!)}: ${role} jumps`).toBeLessThan(0.65);
    }
    const { a, v } = all.at(-1)!;
    expect(gap(v.pos, HANDBACK), 'the victim ends where finish() puts them').toBeLessThan(0.15);
    expect(gap(a.pos, [0, 0, 0]), 'the attacker ends on the mark').toBeLessThan(0.1);
    expect(v.clip).toBe('airHit');
    for (const p of [a, v]) {
      expect(Math.abs(Math.sin(p.spin / 2)), 'ends the right way up').toBeLessThan(0.1);
      expect(Math.abs(Math.sin(p.yaw / 2)), 'ends facing the right way').toBeLessThan(0.1);
      expect(Math.abs(p.size - 1), 'ends its own size').toBeLessThan(0.05);
    }
  });

  it('never stands about: no idle stance for the attacker, and never two seconds without something happening', () => {
    for (const s of all) if (!s.a.hide) expect(/^(idle$|stand)/.test(s.a.clip), `${where(s)}: attacker idles`).toBe(false);
    const marks = [0, ...reel.cues.map((c) => c[0]), reel.total];
    for (let i = 1; i < marks.length; i++) expect(marks[i]! - marks[i - 1]!, `nothing between ${marks[i - 1]} and ${marks[i]}`).toBeLessThan(75);
  });

  it('lands its blows: the attacker is in reach, and the blow is in the picture', () => {
    beats.forEach((b, i) => b.hits?.forEach(([t]) => {
      const s = reel.at(reel.starts[i]! + t), far = [0, 1].map((k) => Math.abs(s.a.pos[k]! - s.v.pos[k]!));
      const armed = b.props?.some((p) => p.on === 'aHead' && p.k === 'nose');
      expect(far[0]!, `${where(s)}: ${far[0]!.toFixed(2)} m apart`).toBeLessThan(armed ? 2 : 1.45);
      expect(far[1]!, `${where(s)}: ${far[1]!.toFixed(2)} m apart in height`).toBeLessThan(1.3);
    }));
    for (const c of reel.cues) if (c[1] === 'hit') {
      const s = reel.at(c[0]), [x, y] = screen(s, [c[2], c[3], 0]);
      expect(Math.max(Math.abs(x), Math.abs(y)), `${where(s)}: the blow lands off screen (${x.toFixed(2)}, ${y.toFixed(2)})`).toBeLessThan(0.9);
    }
  });

  it('keeps somebody in the picture the whole way through', () => {
    for (let f = 0; f < all.length; f += 5) {
      const s = all[f]!, seen = (['a', 'v'] as const).filter((r) => {
        if (s[r].hide) return false;
        const p = s[r].pos, [x, y] = screen(s, [p[0], p[1] + (s[r].clip === 'airHit' ? 1.1 : 0.95), p[2]]);
        return Math.abs(x) < 0.85 && Math.abs(y) < 0.85;
      });
      expect(seen.length, `${where(s)}: nobody in the picture`).toBeGreaterThan(0);
    }
  });
});
