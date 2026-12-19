// A scene as one timeline. The camera, both bodies, their tumbles and their clips are each a run of keys over the whole
// scene, joined so that speed carries through every key: nothing halts where one beat meets the next. A blow is a key too:
// it freezes both bodies, throws the victim, jolts the camera and makes its own sound. Nothing here draws (cinema.ts does),
// so the tests can walk a scene frame by frame.
import type { Face } from './faces';
import type { Sky } from './paint';
import type { PropKind } from './props3d';

export type V3 = [number, number, number];

/** [frame, who, angle, distance, up, lens, roll, height]. The camera always keeps hold of the fighters: `who` is the point
 *  it looks at, 0 the attacker, 1 the victim, anything between a point between them; `height` how far up their body.
 *  `angle` is how far round it stands (0 side on, + toward the victim's side), `up` how far above that point the eye is. */
export type CamKey = [t: number, who: number, az: number, dist: number, up?: number, fov?: number, roll?: number, h?: number];
/** [frame it arrives, x, y, z, frames the trip takes]. Until it sets off it stays where it was. */
export type PathKey = [t: number, x: number, y: number, z?: number, trip?: number];
/** [frame it arrives, value, frames the turn takes] */
export type Turn = [t: number, value: number, trip?: number];
/** [frame, clip, the clip's frame there]. Two keys on the same clip set its pace between them; after the last it runs on. */
export type MoveKey = [t: number, clip: string, f: number];
export interface Act { m?: MoveKey[]; p?: PathKey[]; spin?: Turn[]; yaw?: Turn[]; size?: Turn[]; face?: Face; paint?: string; hide?: boolean }
/** [frame, height up the victim, a heavy one?, a word to go with it] */
export type Blow = [t: number, h: number, big?: boolean, word?: string];

export interface Prop {
  k: PropKind; at: V3; to?: V3; size: number; size2?: number; from?: number; till?: number; arc?: number; tint?: string;
  /** How it stands, and how far it turns by the end: radians about x, y and z. */
  rot?: V3; turn?: V3;
  ease?: 'in' | 'out' | 'io' | 'lin';
  /** Comes and goes at its full size, with no swelling in or out: for what drops in from off the picture. 'in': only
   *  comes so, and shrinks away (the second half of a thing that is already there). */
  solid?: boolean | 'in';
  /** Thrown, and left to fall: metres a second. `to` is then ignored. */
  v?: V3; g?: number;
  /** Carried by a fighter: `at` is then counted from them (their feet, or the named bone). */
  on?: 'a' | 'v' | 'aHand' | 'aLeft' | 'aHead' | 'vHead' | 'aKneeR' | 'aKneeL';
}
export type CameoKind = 'mama' | 'baby' | 'papa' | 'miner' | 'pixie' | 'pillow' | 'hunter' | 'apple';
export interface Cameo { kind: CameoKind; at: V3; to?: V3; key?: string; clip?: string; rate?: number; start?: number; size?: number | [number, number]; rot?: [number, number]; face?: 1 | -1; spin?: [number, number]; from?: number; till?: number; arc?: number; ease?: 'in' | 'out' | 'io' | 'lin' }
export type Cue =
  | [number, 'hit', number, number, boolean?]
  | [number, 'word', string, number, number, string?]
  | [number, 'card', string, string?]
  | [number, 'title']
  | [number, 'flash', string, number?]
  | [number, 'shake', number]
  | [number, 'ring', number, number, string, number?]
  | [number, 'burst', number, number, string, number?]
  | [number, 'dust', number, number?]
  | [number, 'sound', 'swing' | 'hit' | 'block' | 'big' | 'heavy' | 'super'];

export interface Beat {
  len: number; sky: Sky;
  /** Deliberately short. Every other beat runs at least two seconds. */
  quick?: boolean;
  /** A hard cut, for a shock, and why. The camera's first key must then be at 0, and bodies may jump. */
  cut?: string;
  cam: CamKey[]; a: Act; v: Act;
  hits?: Blow[]; cues?: Cue[]; props?: Prop[]; cameos?: Cameo[];
  speed?: number;
}
export interface Pose { clip: string; f: number; pos: V3; spin: number; yaw: number; size: number; face?: Face; paint?: string; hide: boolean }
export interface Shown { i: number; u: number; beat: Beat; eye: V3; look: V3; fov: number; roll: number; a: Pose; v: Pose }

/** The fight's own camera as a scene takes over and as it hands back, and where the sim then picks the victim up (`finish`). */
export const LIVE: CamKey = [0, 0.5, 0, 5.5, 0.29, 30, 0, 0.76];
export const HOME: CamKey = [0, 0.5, 0, 5.9, 0.25, 30, 0, 0.58];
export const HANDBACK: V3 = [0.9, 0.9, 0];

export const EASE = { lin: (t: number) => t, in: (t: number) => t * t * t, out: (t: number) => 1 - (1 - t) ** 3, io: (t: number) => t * t * (3 - 2 * t) };

type Key = { t: number; x: number[]; kick?: boolean };
/** A run of keys joined by cubics that pass through every key at speed, and never overshoot one. */
class Track {
  private m: [number[], number[]][] = [];                // each key's speed in, and out
  constructor(readonly keys: Key[], private rest = true) {
    const n = keys[0]!.x.length, slope = (i: number, k: number) => {
      const a = keys[i], b = keys[i + 1];
      return a && b ? (b.x[k]! - a.x[k]!) / Math.max(1e-6, b.t - a.t) : 0;
    };
    keys.forEach((key, i) => {
      const into: number[] = [], out: number[] = [];
      for (let k = 0; k < n; k++) {
        const s0 = slope(i - 1, k), s1 = slope(i, k);
        let v = s0 * s1 > 0 ? (2 * s0 * s1) / (s0 + s1) : 0;
        if (!this.rest) v = i === 0 ? s1 : i === keys.length - 1 ? s0 : v;
        into.push(key.kick ? s0 : v);
        out.push(key.kick ? s1 * 2.4 : v);               // struck: away at full speed at once, then slowing
      }
      this.m.push([into, out]);
    });
  }
  at(t: number): number[] {
    const ks = this.keys;
    if (t <= ks[0]!.t) return ks[0]!.x;
    if (t >= ks.at(-1)!.t) return ks.at(-1)!.x;
    let i = 0;
    while (ks[i + 1]!.t <= t) i++;
    const a = ks[i]!, b = ks[i + 1]!, d = b.t - a.t, s = (t - a.t) / d, s2 = s * s, s3 = s2 * s;
    return a.x.map((x, k) => (2 * s3 - 3 * s2 + 1) * x + (s3 - 2 * s2 + s) * d * this.m[i]![1][k]! + (3 * s2 - 2 * s3) * b.x[k]! + (s3 - s2) * d * this.m[i + 1]![0][k]!);
  }
}
/** Keys with holds in between: each trip sets off `trip` frames before it arrives, or at once if there is less time than that. */
function trips(keys: [number, number[], number][], start: number[], t0: number, kicks: number[]): Track {
  const out: Key[] = [{ t: t0, x: start }];
  for (const [t, x, trip] of keys) {
    const last = out.at(-1)!;
    if (t <= last.t) { last.x = x; continue; }
    let off = Math.max(last.t, t - trip);
    const struck = kicks.find((k) => k >= off - 3 && k < t && k <= off + 3);
    if (struck !== undefined) off = Math.max(last.t, struck);
    if (off > last.t) out.push({ t: off, x: last.x, kick: struck !== undefined });
    else if (struck !== undefined) last.kick = true;
    out.push({ t, x });
  }
  return new Track(out);
}

interface Body { path: Track[]; spin: Track[]; yaw: Track[]; size: Track[]; moves: [number, string, number][] }

export class Reel {
  readonly starts: number[] = [];
  readonly total: number;
  /** The frames each uncut stretch starts on. */
  private pieces: number[] = [0];
  private blows: { t: number; big: boolean; stop: number }[] = [];
  private cams: Track[] = [];
  private bodies: { a: Body; v: Body };
  readonly cues: Cue[] = [];

  constructor(readonly beats: Beat[]) {
    let n = 0;
    for (const b of beats) { this.starts.push(n); if (b.cut) this.pieces.push(n); n += b.len; }
    this.total = n;
    beats.forEach((b, i) => b.hits?.forEach(([t, , big = false]) => this.blows.push({ t: t + this.starts[i]!, big, stop: big ? 9 : 4 })));
    this.blows.sort((x, y) => x.t - y.t);
    // a hold never runs into the next blow, nor past the end
    this.blows.forEach((b, i) => { b.stop = Math.max(0, Math.min(b.stop, Math.floor(((this.blows[i + 1]?.t ?? n) - b.t - 1) / 4))); });
    this.bodies = { a: this.body('a', [0, 0, 0]), v: this.body('v', [0.95, 0, 0]) };

    this.pieces.forEach((from, k) => {
      const to = this.pieces[k + 1] ?? n, keys: Key[] = [];
      const add = (t: number, c: CamKey) => { const x = [c[1], c[2], c[3], c[4] ?? 0.15, c[5] ?? 32, c[6] ?? 0, c[7] ?? 1]; if (keys.at(-1)?.t === t) keys.at(-1)!.x = x; else keys.push({ t, x }); };
      if (from === 0) add(0, LIVE);
      beats.forEach((b, i) => { const s = this.starts[i]!; if (s >= from && s < to) for (const c of b.cam) add(s + c[0], c); });
      if (to === n) add(n - 1, HOME);
      this.cams.push(new Track(keys, from === 0 && to === n));
    });

    beats.forEach((b, i) => {
      const s = this.starts[i]!;
      for (const c of b.cues ?? []) this.cues.push([c[0] + s, ...c.slice(1)] as unknown as Cue);
      for (const [t, h, big = false, word] of b.hits ?? []) {
        const at = s + t, v = this.bodyAt('v', at), a = this.bodyAt('a', at), x = v[0] + Math.sign(a[0] - v[0] || -1) * 0.18, y = v[1] + h;
        if (t >= 9) this.cues.push([at - 8, 'sound', 'swing']);
        this.cues.push([at, 'hit', x, y, big], [at, 'shake', big ? 0.13 : 0.05], [at, 'sound', big ? 'big' : 'heavy']);
        if (word) this.cues.push([at + 1, 'word', word, x, y + 0.75]);
      }
    });
    this.cues.sort((x, y) => x[0] - y[0]);
  }

  private body(role: 'a' | 'v', home: V3): Body {
    const kicks = role === 'v' ? this.blows.map((b) => b.t) : [];
    const run = (keys: (a: Act) => [number, number[], number][], start: number[]) => {
      let last = start;
      return this.pieces.map((from, k) => {
        const to = this.pieces[k + 1] ?? this.total, all: [number, number[], number][] = [];
        this.beats.forEach((b, i) => { const s = this.starts[i]!; if (s >= from && s < to) for (const [t, x, trip] of keys(b[role])) all.push([s + t, x, trip]); });
        const track = trips(all, last, from, kicks);
        last = track.keys.at(-1)!.x;
        return track;
      });
    };
    const path = run((a) => (a.p ?? []).map(([t, x, y, z = 0, trip = 14]) => [t, [x, y, z], trip]), home);
    const turn = (pick: (a: Act) => Turn[] | undefined, start: number, usual: number) => run((a) => (pick(a) ?? []).map(([t, x, trip = usual]) => [t, [x], trip]), [start]);
    const moves: Body['moves'] = [];
    let odd = 0;
    this.beats.forEach((b, i) => {
      const s = this.starts[i]!;
      if (b[role].m) { for (const [t, clip, f] of b[role].m!) moves.push([s + t, clip, f]); return; }
      if (role === 'v') for (const [t] of b.hits ?? []) {
        // how they take it, where the scene doesn't say: off their feet if it throws them, rocked if not
        const at = s + t, piece = this.pieceOf(at), up = Math.max(...[6, 14, 24].map((d) => path[piece]!.at(at + d)[1]!));
        moves.push([at, up > 0.2 ? 'airHit' : odd++ % 2 ? 'hit' : 'hitHeavy', 2]);
      }
    });
    if (!moves.length || moves[0]![0] > 0) moves.unshift([0, role === 'v' ? 'hitHeavy' : 'superIntro', role === 'v' ? 6 : 0]);
    return { path, spin: turn((a) => a.spin, 0, 30), yaw: turn((a) => a.yaw, 0, 18), size: turn((a) => a.size, 1, 14), moves };
  }
  private pieceOf(f: number) { let k = 0; while (k < this.pieces.length - 1 && f >= this.pieces[k + 1]!) k++; return k; }

  /** The bodies' own clock: stopped dead on a blow, then a little fast until it has caught up. */
  clock(f: number) {
    for (const b of this.blows) {
      if (!b.stop || f < b.t || f > b.t + b.stop * 4) continue;
      const s = f - b.t;
      return s <= b.stop ? b.t : b.t + ((s - b.stop) * 4) / 3;
    }
    return f;
  }
  bodyAt(role: 'a' | 'v', f: number): V3 { return this.bodies[role].path[this.pieceOf(f)]!.at(this.clock(f)) as V3; }

  private pose(role: 'a' | 'v', f: number, act: Act): Pose {
    const b = this.bodies[role], k = this.pieceOf(f), c = this.clock(f);
    let i = 0;
    while (i < b.moves.length - 1 && b.moves[i + 1]![0] <= c + 1e-6) i++;
    const [t, clip, from] = b.moves[i]!, next = b.moves[i + 1];
    const frame = next && next[1] === clip && next[2] > from ? from + ((next[2] - from) * (c - t)) / Math.max(1, next[0] - t) : from + (c - t);
    return { clip, f: Math.max(0, frame), pos: b.path[k]!.at(c) as V3, spin: b.spin[k]!.at(c)[0]!, yaw: b.yaw[k]!.at(c)[0]!, size: b.size[k]!.at(c)[0]!, face: act.face, paint: act.paint, hide: !!act.hide };
  }

  at(frame: number): Shown {
    const f = Math.min(this.total - 1, Math.max(0, frame));
    let i = 0;
    while (i < this.beats.length - 1 && f >= this.starts[i + 1]!) i++;
    const beat = this.beats[i]!, k = this.pieceOf(f), from = this.pieces[k]!, to = (this.pieces[k + 1] ?? this.total) - 1;
    let [who, az, dist, up, fov, roll, h] = this.cams[k]!.at(f) as [number, number, number, number, number, number, number];
    // what it holds on to is the bodies' path with the snatches taken out, so a blow throws them, not the camera
    const focus: V3 = [0, 0, 0];
    let w = 0;
    const reach = Math.min(12, f - from, to - f);
    for (let d = -12; d <= 12; d += 3) {
      const at = f + (d / 12) * reach, g = 1 - Math.abs(d) / 15, a = this.bodyAt('a', at), v = this.bodyAt('v', at);
      for (let n = 0; n < 3; n++) focus[n] += g * (a[n]! + (v[n]! - a[n]!) * who);
      w += g;
    }
    // each heavy blow pulls it in hard and lets it drift back out; gone by the hand-back
    let jolt = 0;
    for (const b of this.blows) {
      const s = f - b.t;
      if (s >= 0 && s < 40) jolt = Math.max(jolt, (b.big ? 1 : 0.35) * (s < 3 ? (s + 1) / 4 : (1 - (s - 3) / 37) ** 2));
    }
    const calm = Math.min(1, (this.total - 1 - f) / 24, f / 24);
    jolt *= calm;
    dist *= 1 - 0.1 * jolt;
    roll += 0.035 * jolt * Math.tanh(az * 5);
    az += Math.sin(f * 0.023) * 0.02 * calm;
    const look: V3 = [focus[0] / w, focus[1] / w + h, focus[2] / w];
    const eye: V3 = [look[0] + Math.sin(az) * dist, Math.max(0.9, look[1] + up), look[2] + Math.cos(az) * dist];      // never up anyone's skirt
    return { i, u: f - this.starts[i]!, beat, eye, look, fov, roll, a: this.pose('a', f, beat.a), v: this.pose('v', f, beat.v) };
  }
}
