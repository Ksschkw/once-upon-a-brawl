// The super and ultra scenes, traced frame by frame without a browser: as long as the sim holds still for, each fighter's
// own, and filmed as one take. What a picture is worth still has to be looked at (dev/moves.html).
import { describe, expect, it } from 'vitest';
import { ROSTER } from '../sim/moves';
import type { CharId } from '../sim/moves';
import { SCRIPTS } from './scripts';
import { HANDBACK, HOME, LIVE } from './supers';
import type { Take } from './supers';
import type { Actor, Shot, Span, V3 } from './cinema';

const IDS = Object.keys(ROSTER) as CharId[];
const KINDS = ['super', 'ultra'] as const;
const SCENES = IDS.flatMap((id) => KINDS.map((kind) => [id, kind, SCRIPTS[id][kind]] as const));
/** The fighters whose scenes have been directed again as one take. The rest still play their old ones, which these rules were
 *  not written for: add each as it is redone, until this is everybody. */
const DIRECTED = new Set<CharId>(['goldilocks', 'snowwhite', 'pan']);
const frames = (shots: Shot[]) => shots.reduce((n, s) => n + s.len, 0);
/** What a shot is, as the eye takes it in: its sky, how long it runs, who does what and how the camera moves. */
const signature = (s: Shot) => JSON.stringify([s.sky, s.len, s.a.clip, s.v.clip, s.orbit ?? [s.eye, s.eye2], s.roll, s.fov, (s.cameos ?? []).map((c) => c.kind), (s.cuts ?? []).map((c) => c.kind)]);

// the director's own arithmetic (cinema.ts)
const EASE = { lin: (t: number) => t, in: (t: number) => t * t * t, out: (t: number) => 1 - (1 - t) ** 3, io: (t: number) => t * t * (3 - 2 * t) };
const span = (s: Span | undefined, t: number, or: number) => (s === undefined ? or : typeof s === 'number' ? s : s[0] + (s[1] - s[0]) * t);
const mix = (a: V3, b: V3 | undefined, t: number): V3 => (b ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] : a);
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function camera(s: Shot, u: number) {
  const t = EASE[s.ease ?? 'out'](s.len > 1 ? u / (s.len - 1) : 1), o = s.orbit;
  let eye = mix(s.eye, s.eye2, t);
  if (o) { const a = span(o.a, t, 0), r = span(o.r, t, 4); eye = [o.c[0] + Math.sin(a) * r, span(o.y, t, 1.4), o.c[2] + Math.cos(a) * r]; }
  return { eye: [eye[0], Math.max(0.9, eye[1]), eye[2]] as V3, look: mix(s.look, s.look2, t), roll: span(s.roll, t, 0), fov: span(s.fov, t, 30) };
}
/** Where a fighter stands at shot frame `u` (hit stop left out: it only ever delays). */
function body(s: Shot, a: Actor, u: number): V3 {
  const from = a.from ?? 0, t = EASE[a.ease ?? s.ease ?? 'out'](Math.min(1, Math.max(0, u - from) / Math.max(1, s.len - 1 - from)));
  const [x, y, z] = mix(a.at, a.to, t);
  return [x, y + (a.arc ?? 0) * Math.sin(Math.PI * t), z];
}
/** A point as it falls on a 16:9 screen, -1..1 each way. */
function screen(c: ReturnType<typeof camera>, p: V3): [number, number] {
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const f = unit(sub(c.look, c.eye)), r = unit(cross(f, [0, 1, 0])), up = cross(r, f), d = sub(p, c.eye), z = dot(d, f), k = Math.tan((c.fov * Math.PI) / 360);
  return z <= 0.1 ? [9, 9] : [dot(d, r) / (z * k * (16 / 9)), dot(d, up) / (z * k)];
}

describe('the scenes as a set', () => {
  it('no two fighters share a shot, or the same run of them, across supers and ultras', () => {
    const done = SCENES.filter(([id]) => DIRECTED.has(id)), seen = new Map<string, string>();
    for (const [id, kind, shots] of done) for (const s of shots) {
      const sig = signature(s), other = seen.get(sig);
      expect(other, `${id} ${kind} shares a shot with ${other}`).toBeUndefined();
      seen.set(sig, `${id} ${kind}`);
    }
    const runs = done.map(([, , shots]) => shots.map((s) => s.sky).join('>'));
    expect(new Set(runs).size, 'each scene has its own run of skies').toBe(done.length);
    const acts = done.map(([, , shots]) => shots.map((s) => s.len).join());
    expect(new Set(acts).size, 'each scene has its own beat structure').toBe(done.length);
  });
});

describe.each(SCENES.filter(([id]) => DIRECTED.has(id)))('%s %s', (id, kind, shots) => {
  const where = (s: Take) => `shot ${shots.indexOf(s) + 1} (${s.sky})`;

  it('lasts as long as the move holds the fight still for', () => {
    // Red's super is the Hunter riding through the live fight, not a scene: it has no hold to match
    const hold = ROSTER[id].moves[kind]!.cinema;
    if (id === 'redhood' && kind === 'super') expect(hold).toBeUndefined();
    else expect(frames(shots)).toBe(hold);
  });

  it('runs to the length of its kind, every shot two seconds unless it is a deliberate quick one', () => {
    for (const s of shots) if (!s.quick) expect(s.len, where(s)).toBeGreaterThanOrEqual(120);
    for (const s of shots) if (s.quick) expect(s.len, `${where(s)} is quick`).toBeLessThan(120);
    const n = frames(shots);
    expect(n).toBeGreaterThanOrEqual(kind === 'super' ? 480 : 720);
    expect(n).toBeLessThanOrEqual(kind === 'super' ? 660 : 1080);
    if (kind === 'ultra') expect(shots.length).toBeGreaterThan(SCRIPTS[id].super.length);
  });

  it('is one take: it leaves the live camera and comes back to it, and only a cut with a reason jumps', () => {
    const first = camera(shots[0]!, 0), lastShot = shots.at(-1)!, last = camera(lastShot, lastShot.len - 1);
    expect(gap(first.eye, LIVE[0]), 'in: eye').toBeLessThan(0.3);
    expect(gap(first.look, LIVE[1]), 'in: look').toBeLessThan(0.3);
    expect(gap(last.eye, HOME[0]), 'out: eye').toBeLessThan(0.3);
    expect(gap(last.look, HOME[1]), 'out: look').toBeLessThan(0.3);
    expect(Math.abs(last.fov - 30)).toBeLessThan(2);
    expect(Math.abs(last.roll)).toBeLessThan(0.02);
    for (let i = 1; i < shots.length; i++) {
      const s = shots[i]!, a = camera(shots[i - 1]!, shots[i - 1]!.len - 1), b = camera(s, 0);
      if (s.cut) { expect(s.cut.length, `${where(s)}: say why it cuts`).toBeGreaterThan(12); continue; }
      expect(gap(a.eye, b.eye), `${where(s)}: eye jumps`).toBeLessThan(0.3);
      expect(gap(a.look, b.look), `${where(s)}: look jumps`).toBeLessThan(0.3);
      expect(Math.abs(a.fov - b.fov), `${where(s)}: lens jumps`).toBeLessThan(3);
      expect(Math.abs(a.roll - b.roll), `${where(s)}: roll jumps`).toBeLessThan(0.04);
    }
    expect(shots.filter((s) => s.cut).length, 'cuts are for shocks').toBeLessThanOrEqual(2);
  });

  it('the camera stays on its side of the line, and neither stands still nor drifts at one even speed', () => {
    for (const s of shots) {
      const speed: number[] = [];
      for (let u = 0; u < s.len; u++) {
        const c = camera(s, u);
        expect(c.eye[2], `${where(s)} crosses the line`).toBeGreaterThan(0.8);
        if (u) { const b = camera(s, u - 1); speed.push(gap(b.eye, c.eye) + gap(b.look, c.look)); }
      }
      if (s.quick) continue;
      const far = speed.reduce((a, b) => a + b, 0);
      expect(far, `${where(s)}: the camera hardly moves`).toBeGreaterThan(0.5);
      expect(Math.max(...speed) / (far / speed.length), `${where(s)}: one even speed`).toBeGreaterThan(1.3);
    }
  });

  it('carries both bodies from shot to shot, and hands them back where the fight picks them up', () => {
    for (let i = 1; i < shots.length; i++) for (const role of ['a', 'v'] as const) {
      const s = shots[i]!, was = shots[i - 1]!;
      if (s.cut || s[role].hide || was[role].hide) continue;
      expect(gap(body(was, was[role], was.len - 1), body(s, s[role], 0)), `${where(s)}: ${role} jumps`).toBeLessThan(0.3);
    }
    const s = shots.at(-1)!;
    expect(gap(body(s, s.v, s.len - 1), HANDBACK), 'the victim ends where finish() puts them').toBeLessThan(0.15);
    expect(gap(body(s, s.a, s.len - 1), [0, 0, 0]), 'the attacker ends on the mark').toBeLessThan(0.15);
    expect(s.v.clip).toBe('airHit');
  });

  it('never drops to the idle stance, and something happens at least every 45 frames', () => {
    for (const s of shots) {
      if (!s.a.hide) expect(/^(idle|stand)/.test(s.a.clip), `${where(s)}: attacker idles`).toBe(false);
      const marks = [0, ...(s.cues ?? []).map((c) => c[0]), ...(s.cuts ?? []).map((c) => c.from ?? 0), ...(s.cameos ?? []).flatMap((c) => [c.from ?? 0, c.till ?? 0]), s.len].sort((a, b) => a - b);
      for (let i = 1; i < marks.length; i++) {
        const a = marks[i - 1]!, b = marks[i]!;
        if (b - a <= 45) continue;
        // no cue: then a fighter must be travelling, turning or well into a clip
        const going = (['a', 'v'] as const).some((r) => !s[r].hide && (gap(body(s, s[r], a), body(s, s[r], Math.min(b, s.len - 1))) > 0.4 || Math.abs(span(s[r].spin, 1, 0) - span(s[r].spin, 0, 0)) > 2 || (Array.isArray(s[r].f) && Math.abs(s[r].f[1] - s[r].f[0]) / s.len > 0.3)));
        const flying = (s.cameos ?? []).some((c) => c.to && gap(c.at, c.to) > 0.8);
        expect(going || flying, `${where(s)}: nothing between ${a} and ${b}`).toBe(true);
      }
    }
  });

  it('lands its blows: the attacker is in reach when one connects, unless something else is thrown', () => {
    for (const s of shots) {
      const blow = (s.cues ?? []).find((c) => c[1] === 'hit');
      if (!blow || s.cameos?.length || s.a.hide || s.v.hide) continue;
      const a = body(s, s.a, blow[0]), v = body(s, s.v, blow[0]);
      expect(Math.abs(a[0] - v[0]), `${where(s)}: ${Math.abs(a[0] - v[0]).toFixed(2)} m apart at the blow`).toBeLessThan(1.6);
      expect(Math.abs(a[1] - v[1]), `${where(s)}: ${Math.abs(a[1] - v[1]).toFixed(2)} m apart in height at the blow`).toBeLessThan(1.1);
    }
  });

  it('keeps its blows, and at least one whole fighter, in the picture', () => {
    for (const s of shots) {
      for (const c of s.cues ?? []) if (c[1] === 'hit') {
        const [x, y] = screen(camera(s, c[0]), [c[2], c[3], 0]);
        expect(Math.max(Math.abs(x), Math.abs(y)), `${where(s)}: the blow at ${c[0]} lands off screen (${x.toFixed(2)}, ${y.toFixed(2)})`).toBeLessThan(0.85);
      }
      for (let u = 0; u < s.len; u += 10) {
        const c = camera(s, u);
        const seen = (['a', 'v'] as const).filter((r) => {
          if (s[r].hide) return false;
          const at = body(s, s[r], u), [x, y] = screen(c, [at[0], at[1] + (s[r].clip === 'airHit' ? 1.2 : 0.9), at[2]]);
          return Math.abs(x) < 0.85 && Math.abs(y) < 0.85;
        });
        expect(seen.length, `${where(s)}: nobody in the picture at ${u}`).toBeGreaterThan(0);
      }
    }
  });
});
