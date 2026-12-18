// The ten supers, each directed on its own idea: its own sky, its own camera move (orbit, whip-pan, crane, side-scroll,
// dolly-zoom, spiral, climb), its own props and cards. Four shots each, none under two seconds, the camera always
// moving inside the shot; a super is eight to ten seconds in all. x is metres toward the victim from where the attacker
// stood, y is up, z is toward the camera. The three-bar ultimates are in scripts.ts.
import type { Actor, Cue, Cut, Shot, V3 } from './cinema';

type Extra = Partial<Actor>;
const p = (at: V3, clip: string, f?: Actor['f'], extra: Extra = {}): Actor => ({ at, clip, f, ...extra });
const SURE = { smirk: 1, angry: 0.3 }, MAD = { angry: 1, open: 1 }, SMUG = { smirk: 1 }, OUCH = { hurt: 1, open: 0.6 }, WIDE = { wide: 1, open: 1 }, OUT_FACE = { blink: 1, open: 0.4 };

/** The shot frame a clip that starts on `from` lands its blow on (about a third of the way through what is left). */
const contact = (from: number, len: number, k = 0.34) => from + Math.round(k * (len - 1 - from));

const ring = (kind: Cut['kind'], n: number, c: V3, r: number, size: number, extra: Partial<Cut> = {}): Cut[] =>
  Array.from({ length: n }, (_, i): Cut => {
    const a = (i / n) * Math.PI * 2 + 0.4;
    return { kind, at: c, to: [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.75, c[2]], size: [size * 0.4, size], rot: [0, i % 2 ? 2 : -2], from: i, ...extra };
  });

export const clouds = (x: number, low: number, high: number, n: number, seed = 1): Cut[] => Array.from({ length: n }, (_, i): Cut => {
  const k = (i * 0.618 + seed * 0.37) % 1, near = i % 3 === 0;
  return { kind: 'cloud', at: [x + (k - 0.5) * (near ? 3 : 6), low + ((high - low) * i) / Math.max(1, n - 1), near ? 1.6 : -3 - k * 3], size: near ? 1.6 : 2.6 + k * 2, soft: true, front: near };
});

/** What every one of them opens with, to the same beat: the name, a flash, the title, a shake. */
const OPEN: Cue[] = [[0, 'sound', 'super'], [4, 'flash', '#ffffff', 0.7], [8, 'title'], [8, 'shake', 0.05]];

/** A blow: the cues for contact at `at` (hit spark, shake, sound), and the hold that goes with it. */
const blow = (at: number, x: number, y: number, big = true, shake = 0.12): Cue[] => [[at, 'hit', x, y, big], [at, 'shake', shake], [at, 'sound', big ? 'big' : 'heavy']];

// ---------- the reel: camera and timing arithmetic only; every scene's choreography is written out by hand ----------
/** A shot, and why it is cut to rather than travelled to, where it is. */
export type Take = Shot & { cut?: string };
type Act = Partial<Actor> & { clip: string };
type Cam = [eye: V3, look: V3, fov?: number, roll?: number];
export interface Beat extends Omit<Shot, 'eye' | 'eye2' | 'look' | 'look2' | 'fov' | 'roll' | 'orbit' | 'a' | 'v'> {
  /** Where the camera ends up. It starts wherever the last shot left it. */
  cam: Cam;
  /** Travel there round this point instead of straight. The end is the given angle, distance and height; `cam` gives the rest. */
  swing?: { c: V3; a: number; r: number; y: number };
  /** A hard cut, for a shock: why, and where the camera starts instead. */
  cut?: [why: string, from: Cam];
  a: Act; v: Act;
  /** Blows, by the frame of the attacker's clip they land on: the shot frame is worked out from that. */
  hits?: [clipFrame: number, x: number, y: number, big?: boolean][];
  /** Cues counted from the first blow. */
  on?: Cue[];
}
/** The fight's own camera as a scene takes over, and as it hands back (the victim then 0.9 m up, 0.9 m away: `finish` in game.ts). */
export const LIVE: Cam = [[0.5, 1.05, 5.5], [0.5, 0.76, 0], 30, 0];
export const HOME: Cam = [[0.45, 1.28, 5.9], [0.45, 1.03, 0], 30, 0];
export const HANDBACK: V3 = [0.9, 0.9, 0];

const EASE = { lin: (t: number) => t, in: (t: number) => t * t * t, out: (t: number) => 1 - (1 - t) ** 3, io: (t: number) => t * t * (3 - 2 * t) };
/** The fighters' clock at shot frame `u`, held on a blow at `hit` (as the director holds it). */
const held = (u: number, len: number, hit: number | undefined, stop = 0) => {
  if (hit === undefined || !stop || u < hit) return u;
  const rest = len - 1 - hit, over = Math.max(1, rest - stop), s = u - hit - stop;
  if (s <= 0) return hit;
  const x = Math.min(1, s / over);
  return hit + Math.min(rest, Math.max(0, (x ** 3 - 2 * x ** 2 + x) * over * 0.3 + (-2 * x ** 3 + 3 * x ** 2) * rest + (x ** 3 - x ** 2) * over));
};
/** The shot frame on which the attacker's clip reaches `frame`. */
function reaches(frame: number, s: Beat, hit?: number) {
  const f = s.a.f, from = s.a.from ?? 0;
  if (!Array.isArray(f)) return from;
  for (let u = from; u < s.len; u++) {
    const raw = Math.min(1, Math.max(0, held(u, s.len, hit, s.stop) - from) / Math.max(1, s.len - 1 - from));
    const at = f[0] + (f[1] - f[0]) * (s.a.ease ? EASE[s.a.ease](raw) : raw);
    if (f[1] >= f[0] ? at >= frame - 0.01 : at <= frame + 0.01) return u;
  }
  throw new Error(`${s.a.clip} never reaches ${frame}`);
}
/** Joins beats into one take: each starts with the camera and both bodies where the last one left them. */
export function reel(beats: Beat[]): Take[] {
  let [eye, look, fov = 30, roll = 0]: Cam = LIVE, a: V3 = [0, 0, 0], v: V3 = [0.95, 0, 0];
  return beats.map((b): Take => {
    const { cam, swing, cut, hits, on, ...rest } = b;
    if (cut) [eye, look, fov = 30, roll = 0] = cut[1];
    const s: Beat = { ...b, ease: b.ease ?? 'io' }, cues: Cue[] = [...(b.cues ?? [])];
    let first: number | undefined;
    for (const [frame, x, y, big = true] of hits ?? []) {
      const at = reaches(frame, s, first);
      if (first === undefined) { first = at; cues.push(...(on ?? []).map((c) => [c[0] + at, ...c.slice(1)] as unknown as Cue)); }
      cues.push(...blow(at, x, y, big, big ? 0.12 : 0.06));
    }
    const from = { eye, look, fov, roll }, A: Actor = { ...b.a, at: b.a.at ?? a }, V: Actor = { ...b.v, at: b.v.at ?? v };
    if (first !== undefined && V.from === undefined) V.from = Math.max(0, first - 2);
    a = A.to ?? A.at; v = V.to ?? V.at;
    [eye, look, fov = 30, roll = 0] = cam;
    let orbit: Shot['orbit'];
    if (swing) {
      const dx = from.eye[0] - swing.c[0], dz = from.eye[2] - swing.c[2];
      orbit = { c: swing.c, r: [Math.hypot(dx, dz), swing.r], a: [Math.atan2(dx, dz), swing.a], y: [from.eye[1], swing.y] };
      eye = [swing.c[0] + Math.sin(swing.a) * swing.r, swing.y, swing.c[2] + Math.cos(swing.a) * swing.r];
    }
    return { ...rest, ease: s.ease, eye: from.eye, eye2: eye, look: from.look, look2: look, fov: [from.fov, fov], roll: [from.roll, roll], ...(orbit ? { orbit } : {}), ...(cut ? { cut: cut[0] } : {}), a: A, v: V, cues };
  });
}
/** The name of the move, as the picture leaves the stage. */
export const named = (colour: string): Cue[] => [[0, 'flash', colour, 0.8], [0, 'sound', 'super'], [10, 'title'], [10, 'shake', 0.05]];
/** Cut-outs from a list of places: [x, y, z, size, turn]. */
export const set = (kind: Cut['kind'], tint: string, places: [number, number, number, number, number?][], extra: Partial<Cut> = {}): Cut[] =>
  places.map(([x, y, z, size, rot = 0], i): Cut => ({ kind, tint, at: [x, y, z], size, rot, soft: true, front: z > 0.3, ...extra, ...(extra.from !== undefined ? { from: extra.from + i } : {}) }));
/** Things that come up out of the ground, one after the next: ice, coffins, stalks. `deep` is how far down they start. */
export const grow = (kind: Cut['kind'], tint: string, places: [number, number, number, number, number?][], deep: number, from: number): Cut[] =>
  places.map(([x, y, z, size, rot = 0], i): Cut => ({ kind, tint, at: [x, y - deep, z], to: [x, y, z], size, rot, soft: true, front: z > 0.3, from: from + i * 4 }));
/** Pieces thrown out from a point and left to fall: rock, ice, feathers. */
export const debris = (kind: Cut['kind'], tint: string, c: V3, n: number, reach: number, size: number, from: number, till?: number): Cut[] =>
  Array.from({ length: n }, (_, i): Cut => {
    // three scatters that don't keep step with each other, or the pieces fall in strings
    const k = (i * 0.618) % 1, h = (i * 0.414 + 0.3) % 1, q = (i * 0.732 + 0.6) % 1, side = i % 2 ? 1 : -1;
    return { kind, tint, at: c, to: [c[0] + side * reach * (0.15 + k), c[1] * 0.6 * q, c[2] + (h - 0.5)], arc: reach * (0.15 + h * 0.85), size: size * (0.5 + q * 0.9), rot: [k * 6, k * 6 + side * (2 + h * 5)], from, till, soft: true, front: i % 3 === 0 };
  });

// ====================================================================== Goldilocks: PORRIDGE STORM
// She grades you like breakfast, and you are the breakfast: tapped, tossed into a giant bowl, stirred, and served.
// Starter: the spoon rush. Exit: the bowl shatters and they pop out of it, into the live juggle.
const porridgeStorm: Take[] = reel([
  // the order: spoon swung up and levelled at them, camera sliding in past her shoulder
  { len: 124, sky: 'porridge', speed: 0.25, cam: [[1.25, 1.35, 3.5], [0.45, 1.25, 0], 34, -0.09],
    a: { clip: 'superIntro', f: [2, 60], yaw: [0, -0.35], face: SURE }, v: { clip: 'hitHeavy', f: [4, 30], to: [1.15, 0, 0], face: OUCH },
    cuts: set('bowl', '#ffffff', [[-1.5, 1.9, -1.6, 0.9, 0.2], [0.6, 2.4, -2, 0.7, -0.2], [2.2, 1.8, -1.6, 0.9, 0.1]]), cues: named('#ffb524') },
  // a tap on the forehead
  { len: 30, quick: true, sky: 'porridge', speed: 0.8, stop: 7, ease: 'out', cam: [[1.1, 1.15, 4.6], [0.75, 1.0, 0], 34, 0.05],
    a: { clip: '5S', f: [4, 15], ease: 'lin', face: SURE }, v: { clip: 'hitHeavy', f: [1, 16], to: [1.5, 0, 0], face: OUCH },
    hits: [[9, 1.1, 1.3]], on: [[0, 'card', 'TOO HOT!', '#c4560f']] },
  // she slides in low under them as they reel, the scoop trailing behind her
  { len: 120, sky: 'cold', speed: 0.5, cam: [[0.6, 0.95, 3.5], [1.2, 0.9, 0], 30, -0.1],
    a: { clip: '2H', f: [0, 7], to: [0.65, 0, 0], yaw: [0, -0.3], face: MAD }, v: { clip: 'hitHeavy', f: [16, 30], to: [1.55, 0, 0], face: WIDE },
    cuts: debris('shard', '#d8f0ff', [0.3, 0.1, 0.2], 8, 0.9, 0.3, 20), cues: [[4, 'card', 'TOO COLD!', '#1e5fae'], [30, 'dust', 0.2, 14], [70, 'dust', 0.6, 16], [104, 'sound', 'swing']] },
  { len: 34, quick: true, sky: 'cold', speed: 0.9, stop: 8, ease: 'in', cam: [[1.0, 1.5, 6.6], [1.2, 1.5, 0], 36, 0.08],
    a: { clip: '2H', f: [7, 16], ease: 'lin', face: MAD }, v: { clip: 'airHit', f: [2, 16], to: [1.7, 1.2, 0], ease: 'out', face: OUCH },
    hits: [[9, 1.5, 1.2]], on: [[0, 'flash', '#bfe4ff', 0.6]] },
  // the bowl slides under, they drop into it, and she stirs: the camera rides the spoon round
  { len: 156, sky: 'porridge', speed: 0.35, swing: { c: [1.4, 1, 0], a: 0.5, r: 5.2, y: 1.9 }, cam: [[0, 0, 0], [1.3, 1.15, 0], 34, -0.06],
    a: { clip: 'super', f: [0, 47], to: [0.35, 0, -0.1], face: SURE }, v: { clip: 'airHit', f: [16, 50], to: [1.75, -0.1, 0], ease: 'out', yaw: [0, 18.85], face: WIDE },
    cuts: [{ kind: 'bowl', at: [5.2, 0.85, 0.5], to: [1.75, 0.85, 0.5], size: 3, till: 150, soft: true, front: true }, ...set('cloud', '#ffe9c0', [[0.9, 1.5, 0.4, 0.5], [2.6, 1.6, 0.4, 0.55], [1.5, 2.2, -0.5, 0.7], [2.2, 2.0, -0.4, 0.5]], { from: 46 })],
    cues: [[34, 'sound', 'big'], [34, 'shake', 0.12], [34, 'burst', 1.75, 0.9, '#ffe9c0', 40], [64, 'sound', 'swing'], [92, 'sound', 'swing'], [118, 'sound', 'swing'], [120, 'word', 'STIR...', 0.8, 2.1, '#ffb524']] },
  // served: the bowl goes to pieces and they go up out of it
  { len: 132, sky: 'gold', speed: 0.6, stop: 12, cam: HOME,
    a: { clip: '5H', f: [2, 33], to: [0, 0, 0], face: SURE }, v: { clip: 'airHit', f: [0, 22], to: HANDBACK, arc: 0.3, ease: 'io', face: OUCH },
    cuts: [{ kind: 'bowl', at: [1.75, 0.85, 0.5], size: 3, till: 40, soft: true, front: true }, ...debris('shard', '#e0a060', [1.7, 0.8, 0.4], 14, 1.8, 0.55, 38)],
    hits: [[11, 1.5, 0.9]], on: [[0, 'card', 'JUST RIGHT!', '#e8a00c'], [0, 'burst', 1.6, 0.9, '#fff0b0', 60], [0, 'ring', 1.6, 0.05, '#ffd978', 3], [84, 'flash', '#ffffff', 0.7]] },
]);

// ====================================================================== Snow White: POISONED APPLE
// Perfect manners: she offers the apple, feeds it to you with her fist, and when one is not enough drops one the size of a
// carriage and bowls it through you. Starter: the open hand. Exit: an uppercut out of the pulp.
const poisonedApple: Take[] = reel([
  // the offer: tossed up, turning, caught again, while the camera drifts in to look at it
  { len: 126, sky: 'poison', cam: [[1.1, 1.3, 3.4], [0.6, 1.15, 0], 32, -0.08],
    a: { clip: 'super~blow-a-kiss', f: [2, 30], yaw: [0, -0.5], face: SMUG }, v: { clip: 'hitHeavy', f: [4, 30], to: [1.35, 0, 0], face: OUCH },
    cameos: [{ kind: 'apple', at: [0.5, 1.1, 0.25], to: [0.55, 1.25, 0.25], arc: 0.75, size: 1.1, spin: [0, -12.57] }],
    cues: [...named('#9dff4a'), [46, 'word', 'FRESH PICKED.', 0.5, 2.6, '#9dff4a'], [86, 'card', 'GO ON. ONE BITE.', '#3f8a1c']] },
  // and straight down the throat
  { len: 34, quick: true, sky: 'poison', speed: 0.9, stop: 7, ease: 'out', cam: [[1.2, 1.25, 4.6], [1.15, 1.15, 0], 34, 0.07],
    a: { clip: '5S', f: [6, 20], ease: 'lin', to: [0.3, 0, 0], face: MAD }, v: { clip: 'hitHeavy', f: [1, 14], to: [1.75, 0, 0], face: OUCH },
    cameos: [{ kind: 'apple', at: [0.55, 1.25, 0.25], to: [1.35, 1.5, 0.2], size: 1.1, till: 17 }],
    hits: [[12, 1.35, 1.45]], on: [[0, 'card', 'CRUNCH!', '#b0182a'], [0, 'burst', 1.35, 1.45, '#9dff4a', 40]] },
  // the poison takes: stars round the head, the light gone, and she strolls up as something large comes down
  { len: 132, sky: 'ink', cam: [[1.6, 1.35, 6.0], [1.6, 1.25, 0], 33, 0.04],
    a: { clip: 'walkF', f: [0, 90], to: [0.6, 0, -0.1], face: SMUG }, v: { clip: 'hitHeavy', f: [14, 30], to: [2.7, 0, 0], face: WIDE },
    cameos: [{ kind: 'apple', key: 'big', at: [1.5, 5.2, 0], to: [1.5, 0.85, 0], size: 5, from: 82, spin: [0, -0.5] }],
    cuts: set('star', '#9dff4a', [[1.7, 2.0, 0.4, 0.28], [2.2, 2.3, -0.2, 0.22, 1], [2.7, 2.1, 0.4, 0.25, 2], [2.4, 1.8, 0.5, 0.18, 3]], { from: 18 }),
    cues: [[18, 'burst', 2.2, 1.6, '#9dff4a', 24], [50, 'word', 'DIZZY?', 2.3, 2.5, '#9dff4a'], [82, 'sound', 'swing'], [129, 'shake', 0.22], [129, 'sound', 'big'], [129, 'dust', 1.5, 40]] },
  // low and tight behind the thing: she sinks, both fists drawn back, sliding away from it to find her room
  { len: 122, sky: 'poison', ease: 'in', cam: [[0.75, 1.0, 3.7], [0.75, 0.95, 0], 32, -0.12],
    a: { clip: '6S', f: [0, 13], to: [0.2, 0, 0], ease: 'out', yaw: [0, -0.25], face: MAD }, v: { clip: 'hitHeavy', f: [30, 20], to: [2.8, 0, 0], face: WIDE },
    cameos: [{ kind: 'apple', key: 'big', at: [1.5, 0.85, 0], size: 5, spin: [-0.5, -0.35] }], cuts: debris('shard', '#c8ffb0', [1.5, 0.1, 0.3], 8, 1.0, 0.3, 1),
    cues: [[30, 'dust', 0.2, 14], [44, 'card', 'OR THE WHOLE THING.', '#3f8a1c'], [80, 'shake', 0.04], [104, 'shake', 0.07], [108, 'sound', 'swing']] },
  // the punch, and the apple goes through them
  { len: 42, quick: true, sky: 'white', speed: 0.8, stop: 5, ease: 'out', cam: [[2.2, 1.25, 6.6], [2.1, 1.05, 0], 36, 0.1],
    a: { clip: '6S', f: [14, 28], ease: 'lin', to: [1.9, 0, 0], paint: '#14070b' }, v: { clip: 'hitHeavy', f: [2, 20], from: 18, to: [2.9, 0, 0], paint: '#3f9a1c' },
    cameos: [{ kind: 'apple', key: 'big', at: [1.5, 0.85, 0], to: [5.2, 0.85, 0], size: 5, spin: [-0.35, -5] }],
    hits: [[18, 1.5, 1.05]], on: [[0, 'ring', 1.5, 1.0, '#14070b', 2.4]], cues: [[24, 'hit', 2.8, 1.1, true], [24, 'shake', 0.2], [24, 'sound', 'big']] },
  // it goes to pulp, and she comes up out of the middle of it
  { len: 130, sky: 'poison', speed: 0.4, stop: 11, cam: HOME,
    a: { clip: '22H', f: [0, 34], to: [0, 0, 0], face: SMUG }, v: { clip: 'airHit', f: [0, 24], to: HANDBACK, arc: 0.3, face: OUCH },
    cuts: [...debris('shard', '#ff5a5a', [2.7, 0.9, 0.2], 14, 1.9, 0.5, 1), ...debris('shard', '#fff3c8', [2.4, 0.8, 0.2], 8, 1.4, 0.4, 24)],
    hits: [[10, 2.4, 1.5]], on: [[0, 'card', 'FAIREST OF THEM ALL', '#b0182a'], [0, 'burst', 2.5, 1.4, '#ff9a8a', 60], [76, 'flash', '#e8ffd0', 0.7]], cues: [[0, 'burst', 3.0, 1.0, '#ff6a5a', 70]] },
]);

// ====================================================================== Peter Pan: NEVER GROW UP
// You are the ball. He flicks you up and plays keepie-uppie with you all the way through the clouds, stops for a laugh at the
// top, and surfs you back down. Starter: the flying kick. Exit: he hops off the board at the mark.
const neverGrowUp: Take[] = reel([
  // a crouch, a wink, and the fairy dust going round him
  { len: 120, sky: 'heavens', rise: [0, 0.03], swing: { c: [0.4, 1, 0], a: -0.5, r: 4.4, y: 1.1 }, cam: [[0, 0, 0], [0.5, 1.15, 0], 32, 0.08],
    a: { clip: 'taunt~cocky-head-turn', f: [6, 84], yaw: [0, 0.2], face: SMUG }, v: { clip: 'hitHeavy', f: [4, 30], to: [1.2, 0, 0], face: OUCH },
    cameos: [{ kind: 'pixie', at: [-1.6, 0.5, 0.6], to: [1.9, 1.7, -0.3], arc: 0.5, clip: 'mage_soell_cast', rate: 1 }],
    cuts: set('star', '#fff6a0', [[-0.8, 1.2, 0.4, 0.14], [-0.2, 1.7, 0.4, 0.18, 1], [0.3, 2.1, 0.4, 0.14, 2], [0.9, 2.2, 0.2, 0.18, 1], [1.4, 1.9, -0.2, 0.14]], { from: 30, rot: [0, 5] }),
    cues: [...named('#4fe06a'), [60, 'word', 'KEEPIE-UPPIE!', 0.5, 2.5, '#4fe06a'], [104, 'sound', 'swing']] },
  // toe under the ball
  { len: 36, quick: true, sky: 'heavens', rise: [0.03, 0.08], speed: 0.8, stop: 7, ease: 'out', cam: [[0.9, 1.5, 5.8], [0.9, 1.55, 0], 35, -0.08],
    a: { clip: '22S', f: [3, 20], ease: 'lin', to: [0.35, 0.3, 0], face: MAD }, v: { clip: 'airHit', f: [0, 14], to: [1.25, 1.0, 0], ease: 'out', spin: [0, 3.14], face: OUCH },
    hits: [[10, 1.0, 1.2]], on: [[0, 'dust', 0.8, 24]] },
  // up through the clouds: a hurricane of shins, three touches, the camera climbing with them
  { len: 132, sky: 'heavens', rise: [0.08, 0.5], speed: 0.9, ease: 'in', stop: 4, cam: [[1.3, 4.3, 6.2], [1.0, 4.35, 0], 36, 0.08],
    a: { clip: '236S', f: [4, 30], to: [0.6, 3.3, 0], face: MAD }, v: { clip: 'airHit', f: [14, 40], from: 0, to: [1.35, 3.4, 0], spin: [3.14, 21.99], face: WIDE },
    cuts: clouds(1, 2.2, 6.6, 12), hits: [[10, 1.05, 1.5, false], [17, 1.1, 2.1, false], [24, 1.2, 3.7]],
    on: [[0, 'word', 'ONE!', 1.2, 2.7, '#4fe06a'], [36, 'word', 'TWO!', 1.2, 3.4, '#4fe06a'], [70, 'word', 'THREE!', 1.2, 5.4, '#4fe06a']] },
  // the top: gravity forgets them both. He sits down on nothing and laughs; they turn over slowly, looking at the drop
  { len: 124, sky: 'stars', cam: [[0.9, 4.35, 4.2], [1.0, 4.35, 0], 32, -0.1],
    a: { clip: 'win~sitting-laughing', f: [8, 100], to: [0.35, 3.5, 0.2], yaw: [0, -0.35], face: SMUG }, v: { clip: 'airHit', f: [40, 52], to: [1.75, 3.1, -0.2], spin: [21.99, 24.2], face: WIDE },
    cuts: set('star', '#ffffff', [[0.1, 5.2, -1.2, 0.5, 0.2], [1.9, 5.1, -1.5, 0.35, 1], [2.6, 4.2, -1.2, 0.45, 0.4], [-0.6, 4.1, -1.4, 0.3, 2]], { rot: [0, 1.5] }),
    cues: [[26, 'card', 'GROW UP?', '#1f9d42'], [78, 'card', 'NEVER.', '#1f9d42'], [112, 'sound', 'swing']] },
  // both heels
  { len: 34, quick: true, sky: 'white', stop: 10, ease: 'out', cam: [[1.4, 4.1, 5.6], [1.4, 4.0, 0], 36, 0.12],
    a: { clip: '22H', f: [13, 26], ease: 'lin', to: [1.35, 3.6, 0.1], paint: '#14070b' }, v: { clip: 'airHit', f: [10, 20], to: [1.6, 2.7, 0], spin: [24.2, 25.13], paint: '#1f9d42' },
    hits: [[18, 1.55, 3.9]], on: [[0, 'ring', 1.55, 3.9, '#14070b', 3]] },
  // and he rides them down like a board, arms out, back through every cloud
  { len: 132, sky: 'heavens', rise: [0.5, 0], speed: 1, ease: 'io', cam: HOME,
    a: { clip: 'jD', f: [4, 45], to: [0, 0, 0], face: SMUG }, v: { clip: 'airHit', f: [26, 44], from: 0, to: HANDBACK, face: WIDE },
    cuts: clouds(1, 1.6, 5.2, 11, 2),
    cues: [[8, 'word', 'WHEEEE!', 1, 4.6, '#4fe06a'], [50, 'sound', 'swing'], [92, 'sound', 'swing'], [112, 'hit', 0.8, 0.9, true], [112, 'shake', 0.2], [112, 'sound', 'big'], [112, 'dust', 0.8, 40], [112, 'ring', 0.8, 0.05, '#bff7c8', 3], [124, 'flash', '#ffffff', 0.6]] },
]);

// ====================================================================== Red Riding Hood: the hunter rides, a tracking shot
// (her super is the Hunter riding through the live fight, so this cut is her scene for the dev viewers; the fight does not hold still for it)
// Her idea: low, handheld, always sideways on, keeping pace with the horse as it comes through the trees.
const theHunter: Shot[] = [
  { len: 120, sky: 'forest', speed: 0.5, ease: 'io', eye: [1.3, 0.8, 2.6], eye2: [0.8, 1.2, 2.0], look: [0.1, 1.3, 0], roll: [-0.2, -0.1], fov: [32, 26], track: true,
    a: p([0, 0, 0], 'superIntro', [20, 62], { yaw: -0.85, face: MAD }), v: p([2.4, 0, -0.4], 'idle', 0, { face: WIDE }), cuts: ring('thorn', 5, [0, 1.4, -0.5], 1.0, 0.34), cues: OPEN },
  { len: 150, sky: 'blood', speed: 1, ease: 'lin', eye: [-3.0, 0.8, 5.2], eye2: [3.0, 0.9, 5.2], look: [-1.8, 1.2, 0], look2: [4.2, 1.2, 0], roll: [0.04, -0.04], stop: 0,
    a: p([0, 0, 0.2], 'taunt', [20, 60], { ease: 'lin', face: MAD }), v: p([2.6, 0, 0], 'idle', 0, { face: WIDE }),
    cameos: [{ kind: 'hunter', at: [-4.2, 0, 0.2], to: [3.0, 0, 0.2], size: 1, rate: 1.4 }], cuts: ring('slash', 6, [1.2, 1.2, -0.4], 3, 0.5, { from: 40 }),
    cues: [[4, 'card', 'THE HUNTER!', '#e8323c'], [80, 'sound', 'big'], [96, 'shake', 0.12]] },
  { len: 130, sky: 'blood', speed: 0.6, ease: 'io', stop: 9, eye: [2.2, 1.0, 3.2], eye2: [2.0, 1.4, 2.6], look: [1.7, 1.2, 0], roll: [0.15, 0.1], fov: [30, 24],
    a: p([0.3, 0, 0], '5H', [0, 33], { from: 44, ease: 'lin', face: MAD }), v: p([1.4, 0, 0], 'hitHeavy', [2, 20], { from: contact(44, 130), to: [2.2, 0, 0], face: OUCH }),
    cuts: ring('slash', 5, [1.4, 1.2, 0.3], 0.8, 0.6, { from: contact(44, 130) }), cues: [...blow(contact(44, 130), 1.4, 1.2), [contact(44, 130), 'flash', '#ff9a8a', 0.6], [contact(44, 130) + 2, 'word', 'GOT YOU!', 1.4, 2.0, '#e8323c']] },
  { len: 160, sky: 'forest', speed: 0.3, ease: 'io', eye: [0.4, 0.7, 5.6], eye2: [0.9, 1.5, 4.2], look: [1.4, 0.9, 0], look2: [1.2, 1.3, 0], roll: [0, 0.06],
    a: p([0.4, 0, 0], 'win', [0, 60], { face: SMUG }), v: p([1.6, 0, 0], 'down', [0, 34], { face: OUT_FACE }), cuts: ring('thorn', 6, [1.2, 1.0, -0.5], 1.6, 0.4, { from: 20 }),
    cues: [[6, 'dust', 1.6, 24], [6, 'sound', 'big'], [60, 'card', 'WHAT BIG GUNS!', '#e8323c']] },
];

// ====================================================================== Sleeping Beauty: a slow pull-back, falling asleep
// Her idea: nothing hurries. The camera drifts back and down, the moon-blue dream closes in, and a pillow comes to rest.
const sweetDreams: Shot[] = [
  { len: 130, sky: 'dream', speed: 0.15, ease: 'io', eye: [0.5, 1.5, 1.6], eye2: [0.5, 1.4, 3.4], look: [0.1, 1.45, 0], look2: [0.4, 1.3, 0], roll: [0.05, -0.05], fov: [24, 32], track: true,
    a: p([0, 0, 0], 'superIntro', [20, 60], { yaw: -0.7, face: { blink: 1, smile: 1 } }), v: p([2.1, 0, -0.3], 'idle', 0, { face: WIDE }),
    cuts: [{ kind: 'zzz', at: [0.4, 1.7, 0.5], to: [0.8, 2.6, 0.5], size: [0.2, 0.9] }, { kind: 'zzz', at: [-0.3, 1.5, 0.5], to: [-0.6, 2.4, 0.5], size: [0.2, 0.8], from: 30 }], cues: OPEN },
  { len: 150, sky: 'night', speed: 0.2, ease: 'in', eye: [1.2, 3.6, 5.6], eye2: [1.3, 0.8, 4.4], look: [1.25, 2.2, 0], look2: [1.25, 0.9, 0], roll: [-0.04, 0.04],
    a: p([0, 0, 0.3], 'taunt', [0, 60], { face: { blink: 1, smile: 1 } }), v: p([1.25, 0, 0], 'idle', 0, { face: WIDE }),
    cameos: [{ kind: 'pillow', key: 'giant', at: [1.25, 6.5, 0.1], to: [1.25, 0.45, 0.1], size: [5, 6.4], till: 100 }, { kind: 'pillow', key: 'giant', at: [1.25, 0.5, 0.1], size: [6.4, 6], from: 101 }],
    cues: [[4, 'card', 'HUSH NOW...', '#5a3fd0'], [100, 'dust', 1.25, 30], [100, 'shake', 0.16], [100, 'sound', 'big'], [100, 'ring', 1.25, 0.1, '#c9b8ff', 3]] },
  { len: 130, sky: 'dream', speed: 0.1, ease: 'io', eye: [1.9, 0.4, 3.0], eye2: [1.0, 0.25, 2.2], look: [1.3, 0.3, 0], roll: [0.1, 0.16], fov: [26, 22],
    a: p([-0.2, 0, 0.3], 'idle', 0, { hide: true }), v: p([1.3, 0, 0], 'down', [8, 34], { face: { blink: 1 } }), cuts: ring('feather', 12, [1.3, 0.8, 0.5], 1.2, 0.3, { front: true }),
    cues: [[4, 'card', 'SWEET DREAMS', '#5a3fd0'], [30, 'sound', 'swing']] },
  { len: 150, sky: 'dream', speed: 0.15, ease: 'io', eye: [0.5, 0.8, 3.4], eye2: [0.9, 3.0, 7.2], look: [0.9, 0.7, 0], look2: [1.0, 0.8, 0], roll: [0.06, 0],
    a: p([0.2, 0, 0.5], 'win', [0, 50], { yaw: -0.6, face: { blink: 1, smile: 1 } }), v: p([1.3, 0, -0.2], 'down', 34, { face: { blink: 1 } }),
    cuts: [...ring('zzz', 5, [1.3, 1.0, 0.4], 1.0, 0.4), ...clouds(1.0, 0.2, 3, 6, 4)], cues: [[10, 'word', 'ZZZ...', 1.3, 1.3, '#a79bff']] },
];

// ====================================================================== the second cast
// ---- Big Bad Wolf: a dolly-zoom on a roar, wind that tears across the picture
const huffAndPuff: Shot[] = [
  { len: 120, sky: 'forest', speed: 0.4, ease: 'io', eye: [0.7, 1.7, 1.5], eye2: [0.7, 1.6, 3.4], look: [0.05, 1.7, 0], roll: [-0.14, -0.04], fov: [44, 16], track: true,
    a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.85, face: MAD }), v: p([2.4, 0, -0.5], 'idle', 0, { face: WIDE }), cuts: ring('wolf', 3, [0, 1.6, -0.6], 1.1, 0.7), cues: OPEN },
  { len: 140, sky: 'forest', speed: 1.2, ease: 'io', stop: 7, eye: [0.3, 1.0, 4.4], eye2: [3.4, 1.2, 4.6], look: [1.2, 1.2, 0], look2: [3.2, 1.0, 0], roll: [0.06, -0.1],
    a: p([0, 0, 0], '5S', [0, 26], { from: 36, ease: 'lin', face: MAD }), v: p([1.0, 0, 0], 'airHit', [6, 40], { from: contact(36, 140), to: [4.0, 0.6, 0], spin: [0, 1.2], face: OUCH }),
    cuts: [...clouds(1.2, 0.4, 2.8, 8, 5), ...ring('slash', 6, [1.5, 1.2, -0.3], 3.4, 0.5, { from: 36 })],
    cues: [[4, 'card', 'HUFF!', '#e8a24a'], ...blow(contact(36, 140), 1.0, 1.2), [contact(36, 140) + 4, 'word', 'AND PUFF!', 1.6, 2.2, '#e8a24a']] },
  { len: 130, sky: 'blood', speed: 0.8, ease: 'out', stop: 9, eye: [3.4, 0.9, 3.8], eye2: [4.4, 0.7, 2.6], look: [3.8, 0.7, 0], roll: [-0.2, 0.1], fov: [30, 22],
    a: p([2.7, 0, 0], '5H', [0, 33], { from: 26, ease: 'lin', face: MAD }), v: p([4.0, 0.6, 0], 'hitHeavy', [2, 24], { from: contact(26, 130), to: [4.6, 0, 0], face: OUCH }),
    cuts: ring('shard', 9, [4.0, 0.9, 0], 1.3, 0.34, { from: contact(26, 130) }), cues: [[4, 'card', 'YOUR HOUSE...', '#c0392b'], ...blow(contact(26, 130), 4.0, 1.0)] },
  { len: 170, sky: 'forest', speed: 0.2, ease: 'io', eye: [2.0, 0.5, 5.8], eye2: [2.6, 0.9, 3.8], look: [3.0, 1.9, 0], look2: [2.9, 2.2, 0], roll: [0.04, -0.04],
    a: p([2.6, 0, 0.1], 'taunt', [0, 80], { face: MAD }), v: p([4.6, 0, 0], 'down', [0, 34], { face: OUT_FACE }),
    cuts: ring('star', 7, [2.9, 3.2, -1], 1.7, 0.28), cues: [[8, 'card', 'DOWN!', '#e8a24a'], [8, 'dust', 4.6, 30], [8, 'shake', 0.14], [8, 'sound', 'big']] },
];

// ---- Pinocchio: a rising spiral, strings from the heavens
const liesLiesLies: Shot[] = [
  { len: 120, sky: 'dream', speed: 0.2, ease: 'io', eye: [0.6, 1.5, 3.2], eye2: [0.55, 1.5, 2.6], look: [0.05, 1.4, 0], roll: [0, 0], fov: [30, 36], track: true,
    a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.2, face: SMUG }), v: p([2.0, 0, -0.5], 'idle', 0, { face: WIDE }),
    cuts: [...ring('shard', 6, [0.2, 1.6, -0.5], 0.9, 0.2), { kind: 'heart', at: [0.8, 1.7, 0.2], to: [0.8, 2.4, 0.2], size: [0.1, 0.4], from: 20 }], cues: OPEN },
  { len: 150, sky: 'gold', speed: 0.6, orbit: { c: [0.7, 1.3, 0], r: 3.0, a: [-1.4, 1.4], y: [0.7, 2.2] }, eye: [0, 1.4, 3.0], look: [0.7, 1.3, 0], look2: [0.7, 1.6, 0], ease: 'io', stop: 8,
    a: p([0, 0, 0], '5S', [0, 22], { from: 50, ease: 'lin', face: SMUG }), v: p([1.1, 0, 0], 'hit', [2, 18], { from: contact(50, 150), face: OUCH }),
    cuts: ring('shard', 9, [0.6, 3.2, -0.4], 1.6, 0.18), cues: [[4, 'card', 'I NEVER LIE!', '#e0b070'], ...blow(contact(50, 150), 1.1, 1.3, false, 0.08)] },
  { len: 140, sky: 'dream', speed: 0.8, ease: 'in', stop: 8, eye: [3.0, 1.6, 2.8], eye2: [1.8, 1.4, 2.2], look: [1.1, 1.4, 0], roll: [0.2, -0.04], fov: [22, 28],
    a: p([0.2, 0, 0], '6S', [0, 30], { from: 40, ease: 'lin', face: SMUG }), v: p([1.2, 0, 0], 'hitHeavy', [2, 22], { from: contact(40, 140), to: [1.8, 0, 0], face: OUCH }),
    cues: [[4, 'card', 'NOT ONCE!', '#e0b070'], ...blow(contact(40, 140), 1.2, 1.3)] },
  { len: 150, sky: 'gold', speed: 0.2, ease: 'io', eye: [0.9, 0.6, 4.6], eye2: [0.6, 1.8, 6.2], look: [0.9, 1.2, 0], look2: [0.9, 2.4, 0], roll: [0, 0.06],
    a: p([0.3, 0, 0.3], 'win', [0, 70], { face: SMUG }), v: p([1.6, 0, -0.2], 'down', [0, 34], { face: OUT_FACE }), cuts: ring('star', 14, [0.9, 1.6, -0.3], 2.0, 0.22, { front: true }),
    cues: [[10, 'card', 'REAL BOY!', '#e0b070'], [10, 'burst', 0.9, 1.6, '#fff0b0', 50], [10, 'sound', 'super']] },
];

// ---- Santa: the God's-eye drop down the chimney, then up and out
const naughtyOrNice: Shot[] = [
  { len: 130, sky: 'night', speed: 0.4, ease: 'out', eye: [0.1, 7.2, 1.2], eye2: [0.9, 1.7, 3.0], look: [0.0, 0.4, 0], look2: [0.1, 1.3, 0], roll: [0.6, -0.05], fov: [40, 30],
    a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.8, face: MAD }), v: p([2.2, 0, -0.4], 'idle', 0, { face: WIDE }), cuts: ring('star', 8, [0.2, 3.0, -1.0], 2.2, 0.3), cues: OPEN },
  { len: 140, sky: 'night', speed: 0.3, ease: 'io', stop: 7, eye: [2.6, 1.0, 5.0], eye2: [1.4, 1.6, 3.8], look: [0.9, 1.2, 0], roll: [-0.06, 0.04],
    a: p([0, 0, 0], '5S', [0, 28], { from: 40, ease: 'lin', face: MAD }), v: p([1.2, 0, 0], 'hit', [2, 18], { from: contact(40, 140), face: OUCH }),
    cuts: [...ring('shard', 8, [1.0, 2.0, 0.2], 1.0, 0.3), { kind: 'heart', at: [-0.4, 0.2, 0.5], to: [-0.4, 2.4, 0.5], size: [0.3, 0.5], from: 12 }],
    cues: [[4, 'card', 'NAUGHTY...', '#ff4a3d'], ...blow(contact(40, 140), 1.2, 1.3, false, 0.08), [contact(40, 140) + 3, 'word', 'OR NICE?', 1.0, 2.2, '#ffffff']] },
  { len: 140, sky: 'blood', speed: 1.1, ease: 'in', stop: 8, eye: [1.6, 0.3, 3.8], eye2: [1.6, 5.4, 5.4], look: [1.2, 1.0, 0], look2: [1.3, 4.8, 0], roll: [0.1, -0.1],
    a: p([0.1, 0, 0], '2H', [0, 39], { from: 30, ease: 'lin', face: MAD }), v: p([1.1, 0, 0], 'airHit', [6, 28], { from: contact(30, 140), to: [1.5, 5.0, 0], spin: [0, 2.0], face: OUCH }),
    cues: [[4, 'card', 'UP THE CHIMNEY!', '#ff4a3d'], ...blow(contact(30, 140), 1.1, 1.2), [contact(30, 140), 'flash', '#ffb0a0', 0.6]] },
  { len: 150, sky: 'night', speed: 0.6, ease: 'in', eye: [2.6, 5.6, 6.0], eye2: [1.6, 0.9, 4.6], look: [1.5, 4.8, 0], look2: [1.5, 0.5, 0], roll: [-0.1, 0],
    a: p([0.3, 0, 0.4], 'taunt', [0, 80], { face: MAD }), v: p([1.5, 4.6, 0], 'airHit', [26, 52], { to: [1.6, 0, 0], spin: [0, 5.2], face: WIDE }),
    cuts: ring('star', 8, [1.5, 3.4, -0.6], 1.2, 0.3), cues: [[4, 'card', 'COAL FOR YOU!', '#ff4a3d'], [110, 'dust', 1.6, 32], [110, 'shake', 0.16], [110, 'sound', 'big'], [110, 'ring', 1.6, 0.05, '#ff9a8a', 2.6]] },
];

// ---- Jack: a climb, the whole super is one climb up a stalk and a timber down
const beanstalk: Shot[] = [
  { len: 120, sky: 'forest', speed: 0.3, ease: 'io', eye: [1.0, 0.5, 3.4], eye2: [0.5, 1.3, 2.4], look: [0.3, 0.4, 0], look2: [0.2, 1.2, 0], roll: [0.1, -0.06], fov: [34, 30],
    a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.8, face: MAD }), v: p([2.2, 0, -0.4], 'idle', 0, { face: WIDE }), cuts: ring('thorn', 6, [0.4, 0.2, 0.2], 0.9, 0.5), cues: OPEN },
  { len: 150, sky: 'heavens', rise: [0.0, 0.45], speed: 1, ease: 'in', stop: 6, cuts: [...clouds(0.8, 1.5, 7, 8, 6), ...ring('thorn', 7, [0.7, 3.0, -0.5], 0.5, 0.6)], eye: [2.0, 0.8, 4.6], eye2: [1.4, 6.0, 5.0], look: [0.7, 1.2, 0], look2: [0.7, 6.4, 0], roll: [0, -0.18],
    a: p([0.2, 0, 0], 'jH', [4, 22], { from: 20, ease: 'lin', to: [0.6, 5.6, 0], face: MAD }), v: p([1.0, 0, 0], 'airHit', [4, 24], { from: 20, to: [1.1, 5.9, 0], face: WIDE }),
    cues: [[4, 'card', 'FEE FI...', '#7ed957'], [24, 'sound', 'big'], [24, 'dust', 0.8, 30]] },
  { len: 130, sky: 'heavens', rise: [0.5, 0.85], speed: 0.4, ease: 'io', stop: 9, eye: [-0.8, 5.4, 4.8], eye2: [1.8, 5.8, 3.4], look: [0.9, 5.8, 0], roll: [-0.12, 0.08], fov: [34, 24], cuts: clouds(0.6, 4.6, 7, 6, 7),
    a: p([0, 5.4, 0], '5H', [0, 33], { from: 40, ease: 'lin', face: MAD }), v: p([1.1, 5.8, 0], 'hitHeavy', [2, 22], { from: contact(40, 130), to: [1.6, 5.8, 0], face: OUCH }),
    cues: [[4, 'card', 'FO FUM!', '#7ed957'], ...blow(contact(40, 130), 1.1, 6.0), [contact(40, 130), 'word', 'TIMBER!', 1.1, 7.0, '#7ed957']] },
  { len: 160, sky: 'heavens', rise: [0.85, 0.0], speed: 1, ease: 'in', cuts: clouds(1.0, 0.6, 5.6, 8, 8), eye: [1.4, 7.0, 5.6], eye2: [1.4, 1.2, 6.4], look: [1.2, 6.0, 0], look2: [1.2, 0.7, 0], roll: [0.1, 0],
    a: p([0.3, 5.4, 0], 'fall', [0, 30], { to: [0.3, 0, 0], ease: 'in', face: MAD }), v: p([1.2, 5.8, 0], 'airHit', [30, 54], { to: [1.4, 0, 0], spin: [0.5, 10.0], face: WIDE }),
    cues: [[120, 'dust', 1.3, 36], [120, 'ring', 1.3, 0.05, '#bff0a0', 2.8], [120, 'shake', 0.18], [120, 'sound', 'big'], [124, 'card', 'BEANSTALK!', '#7ed957']] },
];

// ---- The Ugly Duckling: the picture itself turns, a full roll as he becomes a swan
const uglyNoMore: Shot[] = [
  { len: 120, sky: 'cold', speed: 0.2, ease: 'io', eye: [0.7, 1.2, 3.8], eye2: [0.7, 1.0, 3.0], look: [0.0, 1.1, 0], roll: [-0.3, 0.0], fov: [30, 28], track: true,
    a: p([0, 0, 0], 'superIntro', [18, 62], { yaw: -0.6, face: { wide: 1, smile: 0.4 } }), v: p([2.0, 0, -0.4], 'idle', 0, { face: WIDE }), cuts: ring('feather', 6, [0.2, 1.3, 0.3], 0.9, 0.3, { front: true }), cues: OPEN },
  { len: 150, sky: 'cold', speed: 0.5, ease: 'io', stop: 7, eye: [0.8, 1.3, 4.4], eye2: [0.8, 1.3, 3.6], look: [0.7, 1.2, 0], roll: [0, 6.283],
    a: p([0, 0, 0], '5H', [0, 33], { from: 50, ease: 'lin', face: MAD }), v: p([1.1, 0, 0], 'hit', [2, 18], { from: contact(50, 150), face: OUCH }),
    cuts: ring('feather', 18, [0.8, 1.3, 0.3], 1.6, 0.34, { front: true }), cues: [[4, 'card', 'QUAAACK!', '#fff2a8'], ...blow(contact(50, 150), 1.1, 1.3, false, 0.08)] },
  { len: 140, sky: 'gold', speed: 0.2, ease: 'out', eye: [0.6, 1.2, 3.0], eye2: [0.6, 1.6, 7.0], look: [0.4, 1.5, 0], look2: [0.4, 1.8, 0], fov: [20, 36], roll: [0, 0],
    a: p([0.05, 0, 0], 'superIntro', [48, 62], { yaw: -0.2, size: [1, 1.25], face: { smile: 1 } }), v: p([1.5, 0, -0.3], 'hitHeavy', [2, 24], { from: 40, face: OUCH }),
    cuts: ring('star', 10, [0.4, 1.6, -0.5], 2.0, 0.3), cues: [[4, 'card', 'HONK?!', '#fff2a8'], [4, 'flash', '#ffffff', 1], [4, 'burst', 0.4, 1.5, '#fff8c8', 70], ...blow(contact(40, 140), 1.5, 1.2)] },
  { len: 150, sky: 'gold', speed: 0.1, ease: 'io', eye: [0.2, 0.4, 3.6], eye2: [0.8, 0.9, 5.0], look: [0.3, 1.5, 0], look2: [0.6, 1.8, 0], roll: [0.05, -0.04], fov: [34, 30],
    a: p([0.1, 0, 0.3], 'win', [0, 60], { yaw: -0.4, size: [1.25, 1.25], face: SMUG }), v: p([1.6, 0, -0.4], 'down', [0, 34], { face: OUT_FACE }),
    cuts: ring('feather', 14, [0.3, 1.6, 0.4], 2.4, 0.4, { front: true }), cues: [[8, 'card', 'HONK! HONK!', '#fff2a8']] },
];

export const SUPERS = { goldilocks: porridgeStorm, snowwhite: poisonedApple, pan: neverGrowUp, redhood: theHunter, star: sweetDreams, wolf: huffAndPuff, pinocchio: liesLiesLies, santa: naughtyOrNice, jack: beanstalk, duckling: uglyNoMore } as const;
