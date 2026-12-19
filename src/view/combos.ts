// How each fighter's combo finisher looks: its animation, pieced together from their own clips, and what each
// of its blows throws off. The sim decides when the blows land (src/sim/moves.ts, `combo`); this only dresses them.
import * as THREE from 'three';
import type { Fighter as SimFighter } from '../sim/game';
import { CharId, COMBO_NAME, ROSTER } from '../sim/moves';
import type { Effects } from './effects';
import type { Particles } from './juice';

/** One piece of the combo's animation: sim frames `at`..`until` play the clip from frame `from` to `to`. */
interface Piece { clip: string; at: number; until: number; from: number; to: number }
const piece = (clip: string, at: number, until: number, from: number, to: number): Piece => ({ clip, at, until, from, to });

/** How fast the clip runs into and out of each piece, in clip frames a sim frame. Pieces of one clip that follow on
 *  from each other are one movement played at changing speed: their speeds are blended across each join (a monotone
 *  cubic, as in PCHIP), so a flip that speeds up or slows down does it smoothly and never stops dead and starts again.
 *  A piece that starts a movement eases into it. The frames at the joins, where the blows land, stay
 *  exactly where they were. */
const slopes = new WeakMap<Piece[], [number, number][]>();
function slopesOf(list: Piece[]) {
  let out = slopes.get(list);
  if (out) return out;
  const rate = (p: Piece) => (p.to - p.from) / Math.max(1, p.until - p.at);
  const joins = (a: Piece | undefined, b: Piece | undefined) => !!a && !!b && a.clip === b.clip && a.until === b.at && Math.abs(a.to - b.from) < 0.01;
  out = list.map((p, i) => {
    const before = list[i - 1], after = list[i + 1], here = rate(p);
    const blend = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));    // the harmonic mean: no overshoot
    // a movement's first piece gathers speed from half its pace; its last keeps its pace into the blow it ends on
    const start = joins(before, p) ? blend(rate(before!), here) : here * 0.5;
    const end = joins(p, after) ? blend(here, rate(after!)) : here;
    return [start, end] as [number, number];
  });
  slopes.set(list, out);
  return out;
}

/** The clip frame `f` sim frames into the list, on the curve described above. */
function frameIn(list: Piece[], f: number): [Piece, number] {
  const k = list.findIndex((x) => f < x.until), n = k < 0 ? list.length - 1 : k;
  const p = list[n]!, len = Math.max(1, p.until - p.at), t = Math.min(1, Math.max(0, (f - p.at) / len));
  const [s0, s1] = slopesOf(list)[n]!, d = p.to - p.from;
  // cubic Hermite from (0, from) to (1, to) with the end speeds scaled into the piece's own time
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
  let frame = h00 * p.from + h10 * s0 * len + h01 * p.to + h11 * s1 * len;
  // keep it between the two ends, so a quick piece next to a slow one can't swing back past its own frames
  if (d !== 0) frame = d > 0 ? Math.min(p.to, Math.max(p.from, frame)) : Math.max(p.to, Math.min(p.from, frame));
  return [p, frame];
}

/** The second cast's strings are built from their own attack clips: each blow plays the clip of the move named, wound up
 *  so its strike lands on the sim frame `hit`. */
function strikes(char: CharId, list: [slot: string, hit: number][]): Piece[] {
  let prev = 0;
  return list.map(([slot, hit]) => {
    const st = ROSTER[char].moves[slot]?.startup ?? 8, at = prev, until = hit + 3;
    prev = until;
    return piece(slot, at, until, Math.max(0, st - (hit - at)), st + 3);
  });
}

/** Each piece is timed so its blow reaches the victim on the frame the sim lands it. */
const PIECES: Record<CharId, Piece[]> = {
  wolf: strikes('wolf', [['5L', 6], ['5S', 18], ['5H', 34]]),
  pinocchio: strikes('pinocchio', [['5L', 6], ['5S', 18], ['6S', 34]]),
  santa: strikes('santa', [['5L', 6], ['5H', 18], ['2H', 34]]),
  jack: strikes('jack', [['2L', 6], ['5S', 18], ['5H', 34]]),
  duckling: strikes('duckling', [['5L', 6], ['5S', 18], ['2H', 34]]),
  goldilocks: [
    piece('5S~standing-torch-melee-attack-stab', 0, 7, 3, 10), piece('5S~standing-torch-melee-attack-stab', 7, 12, 10, 14),   // too hot: a tap
    piece('5H~great-sword-slash', 12, 22, 8, 27), piece('5H~great-sword-slash', 22, 27, 27, 32),                            // too cold: a swing
    piece('jH~mutant-jump-attack', 27, 41, 0, 10), piece('jH~mutant-jump-attack', 41, 62, 10, 24),                          // just right: a leaping smash
  ],
  snowwhite: [
    piece('5L~punching', 0, 4, 0, 3),
    // left, right, left...: each punch is drawn so its arm is straight on the frame it lands
    ...[6, 10, 14, 18, 22, 26].map((at, n) => n % 2 ? piece('5L~punching', at - 2, at + 2, 3, 7) : piece('236S~punch-to-elbow-combo', at - 2, at + 2, 0, 4)),
    piece('236S~two-hand-spell-casting', 30, 43, 5, 18), piece('236S~two-hand-spell-casting', 43, 56, 18, 28),             // both palms
    piece('236S~two-hand-spell-casting', 56, 64, 28, 44),
  ],
  pan: [
    piece('5S~stabbing', 0, 7, 3, 10), piece('5H~stable-sword-inward-slash', 7, 14, 4, 11),          // each lands at full reach
    piece('5S~stabbing', 14, 21, 4, 10), piece('5H~stable-sword-inward-slash', 21, 27, 5, 11),
    piece('2S~spin-flip-kick', 27, 46, 10, 24), piece('2S~spin-flip-kick', 46, 60, 24, 40),                                 // the crowing kick, foot up into them
  ],
  redhood: [
    piece('5S', 0, 6, 4, 10), piece('5S', 6, 11, 10, 14),                       // elbow
    piece('2H', 11, 18, 4, 10), piece('2H', 18, 24, 10, 22),                  // knee
    piece('5H', 24, 34, 3, 11), piece('5H', 34, 46, 11, 15), piece('5H', 46, 58, 15, 30),   // a rising uppercut, held up high while it crackles
  ],
  star: [
    piece('6S', 0, 10, 2, 9), piece('6S', 10, 14, 9, 17),                      // a slow swat
    piece('236S', 14, 22, 8, 16),                                             // a quicker one
    piece('5H', 22, 29, 8, 15),                                               // quicker still, over the top
    piece('236S', 29, 38, 22, 30),                                            // a deep breath in...
    piece('5H', 38, 45, 3, 5), piece('5H', 45, 58, 5, 5), piece('5H', 58, 66, 5, 0),   // ...and the yawn, arms up
  ],
};

/** The clip and frame for frame `f` of the combo; `has` says which clips the fighter has. */
export function comboPose(char: CharId, f: number, has: (clip: string) => boolean): [string, number, number] {
  const [p, frame] = frameIn(PIECES[char], f);
  const clip = has(p.clip) ? p.clip : has('5H') ? '5H' : 'idle';
  return [clip, frame, char === 'snowwhite' && f < 30 ? 1 : 3];       // her flurry snaps from punch to punch
}

/** The named moves (down, down, J and the J, J, J, K string): each piece timed so the blow lands on the sim's contact frame. */
const NAMED: Record<CharId, Record<string, Piece[]>> = {
  wolf: { LLLH: strikes('wolf', [['5L', 6], ['5H', 12]]) },
  pinocchio: { LLLH: strikes('pinocchio', [['2L', 6], ['2H', 12]]) },
  santa: { LLLH: strikes('santa', [['5L', 6], ['5S', 12]]) },
  jack: { LLLH: strikes('jack', [['5L', 6], ['5H', 12]]) },
  duckling: { LLLH: strikes('duckling', [['2L', 6], ['5S', 12]]) },
  goldilocks: {
    '22L': [piece('taunt~stomping', 0, 15, 16, 38), piece('taunt~stomping', 15, 38, 38, 80)],                       // the foot comes down on 15
    LLLH: [piece('5H~baseball-hit', 0, 13, 0, 4), piece('5H~baseball-hit', 13, 39, 4, 28)],                        // the spoon flat out at them on 13
  },
  snowwhite: {
    '22L': [piece('throw~headbutt', 0, 15, 0, 17), piece('throw~headbutt', 15, 40, 17, 28)],
    LLLH: [piece('2H~elbow-uppercut-combo', 0, 9, 0, 9), piece('2H~elbow-uppercut-combo', 9, 15, 9, 15), piece('2H~elbow-uppercut-combo', 15, 37, 15, 38)],
  },
  pan: {
    '22L': [piece('super~capoeira', 0, 10, 0, 15), piece('super~capoeira', 10, 18, 15, 35), piece('super~capoeira', 18, 39, 35, 60)],
    // the old spins were the whole body turned like a weathervane, arms stiff; these are real flips and kicks
    '2S': [piece('2S~spin-flip-kick', 0, 5, 6, 22), piece('2S~spin-flip-kick', 5, 15, 22, 31), piece('2S~spin-flip-kick', 15, 24, 31, 35), piece('getup~getting-up', 24, 41, 4, 22)],
    // a hurricane kick: Mixamo's held kick, the leg out from clip frame ~6 to ~34, while namedSpin turns him round
    '236S': [piece('2S~mixamo', 0, 10, 0, 6), piece('2S~mixamo', 10, 30, 6, 34), piece('2S~mixamo', 30, 38, 34, 41)],
    super: [piece('super~capoeira', 0, 67, 0, 67)],
    LLLH: [piece('2H~flip-kick-2', 0, 10, 24, 33), piece('2H~flip-kick-2', 10, 22, 33, 33), piece('land', 22, 38, 0, 8)],                         // the foot is up on the first active frame
  },
  redhood: {
    '22L': [piece('super~armada', 0, 12, 0, 12), piece('super~armada', 12, 35, 12, 30)],                          // the heel comes round on 12
    '2S': [piece('2S~mixamo', 0, 5, 0, 6), piece('2S~mixamo', 5, 14, 6, 12), piece('2S~mixamo', 14, 42, 12, 42)],   // a leaping knee, in place of the stiff standing spin
    LLLH: [piece('2H~mixamo', 0, 7, 0, 7), piece('2H~mixamo', 7, 12, 7, 12), piece('2H~mixamo', 12, 34, 12, 34)],   // two short punches, then the uppercut
  },
  star: {
    '22L': [piece('run', 0, 42, 0, 50)],
    LLLH: [piece('jH', 0, 13, 0, 8), piece('jH', 13, 38, 8, 26)],
  },
};

/** The short ultimates: the trigger first, then the flurry it opens, each blow timed to the sim's frames in moves.ts. */
const SHORT: Partial<Record<CharId, Piece[]>> = {
  wolf: strikes('wolf', [['5L', 6], ['5S', 12], ['5H', 20], ['2H', 34]]),
  pinocchio: strikes('pinocchio', [['5L', 6], ['5L', 12], ['5S', 18], ['2H', 22], ['6S', 34]]),
  jack: strikes('jack', [['5L', 6], ['5S', 12], ['5H', 20], ['2H', 34]]),
  duckling: strikes('duckling', [['5L', 6], ['5S', 12], ['5L', 18], ['5H', 22], ['2H', 34]]),
  goldilocks: [
    piece('5S~standing-torch-melee-attack-stab', 0, 8, 3, 10), piece('5S~standing-torch-melee-attack-stab', 8, 10, 10, 13),   // the trigger: a stab
    piece('5H~great-sword-slash', 10, 16, 19, 27), piece('5H~great-sword-slash', 16, 18, 27, 30),
    piece('5S~standing-torch-melee-attack-stab', 18, 24, 5, 10),
    piece('5H~baseball-hit', 24, 32, 0, 4),
    piece('jH~mutant-jump-attack', 32, 46, 0, 10), piece('jH~mutant-jump-attack', 46, 66, 10, 24),                        // the leaping smash
  ],
  pan: [
    piece('5S~stabbing', 0, 8, 3, 10),                                                                                  // the trigger: a thrust
    piece('5H~stable-sword-inward-slash', 8, 14, 4, 11), piece('5S~stabbing', 14, 20, 4, 10), piece('5H~stable-sword-inward-slash', 20, 26, 5, 11),
    piece('2H~flip-kick-2', 26, 36, 22, 33), piece('2H~flip-kick-2', 36, 44, 33, 34), piece('land', 44, 64, 0, 8),       // up and over, in one go
  ],
  redhood: [
    piece('5S', 0, 6, 4, 10), piece('5S', 6, 8, 10, 14),                                                                // the trigger: an elbow
    piece('2H', 8, 12, 6, 10), piece('2H', 12, 14, 10, 13),                                                             // knee
    piece('5L~punching', 14, 18, 1, 7), piece('5L~punching', 18, 22, 1, 7),                                             // two fists
    piece('5H', 22, 32, 3, 11), piece('5H', 32, 42, 11, 15), piece('5H', 42, 60, 15, 30),                               // the uppercut
  ],
};

/** The clip and frame for frame `f` of a short ultimate. Once its trigger has missed (`landed` false past `window`),
 *  the arm follows through for a moment and then settles back to the guard. */
export function shortPose(char: CharId, f: number, landed: boolean, window: number, has: (clip: string) => boolean, idle: number): [string, number, number] | null {
  const list = SHORT[char];
  if (!list) return null;
  if (!landed && f > window + 6) return ['idle', idle, 12];
  const [p, frame] = frameIn(list, f);
  return [has(p.clip) ? p.clip : '5H', frame, 3];
}

/** What each of them calls out as a short ultimate's last blow lands. */
const SHORT_LINE: Partial<Record<CharId, [string, string, number]>> = {
  wolf: ['LITTLE PIG, LITTLE PIG!', '#e8a24a', 3.6],
  pinocchio: ['CUT THE STRINGS!', '#e0b070', 3.0],
  jack: ['FEE FI FO FUM!', '#7ed957', 2.8],
  duckling: ['WINGS WIDE!', '#fff2a8', 2.4],
  goldilocks: ['BREAKFAST IS SERVED!', '#ffd83a', 3.4],
  pan: ["I'LL NEVER GROW UP!", '#8dff7a', 3.2],
  redhood: ['MIND THE PATH!', '#ff4a3d', 2.6],
};

/** Blow `n` of a short ultimate lands; blow 0 is the trigger, `last` the closing blow. Pictures, and the one line. */
export function shortBlow(char: CharId, n: number, last: boolean, x: number, y: number, dir: number, v: ComboView) {
  const { effects, particles } = v;
  if (CAST_FX[char]) { if (n === 0) { particles.ring(x, y, 0xffffff, 1.2); v.flash('#ffffff', 0.3); } if (last) { const said = SHORT_LINE[char]; if (said) effects.word(said[0], x, y + 0.85, said[1], said[2]); v.punch(0.18); } return castBlow(char, n, last, x, y, dir, v); }
  if (n === 0) {                                              // the trigger caught them: the rest is coming
    particles.ring(x, y, 0xffffff, 1.2);
    v.flash('#ffffff', 0.3);
  }
  if (last) {
    const said = SHORT_LINE[char];
    if (said) effects.word(said[0], x, y + 0.85, said[1], said[2]);
    v.punch(0.18);
  }
  switch (char) {
    case 'goldilocks':
      if (!last) {
        particles.rays(x, y, dir, 0xffd23a, 8 + n * 2, 1.2);
      } else {
        effects.burst(x, y, 0xffd23a, 1.6);
        particles.ring(x, 0, 0xffd23a, 1.5, true);
        effects.fling('bowl', x, y + 0.1, { size: 0.36, vx: dir * 0.03, vy: 0.055, spin: dir * -0.3, gravity: 0.0022, life: 50 });
        v.flash('#ffd83a', 0.4);
      }
      return;
    case 'pan':
      if (!last) {
        effects.fling('slash', x, y + rand(-0.1, 0.15), { size: 0.6, angle: (n % 2 ? 0.7 : -0.7) * dir, life: 10, grow: 0.3, add: true }, 0xd8ffd0);
        particles.streaks(x, y, dir, 0xb8ff9a, 6, 1);
      } else {
        particles.ring(x, y, 0x8dff7a, 1.4);
        particles.streaks(x, y, 0, 0xb8ff9a, 18, 2.2);
        for (let k = 0; k < 8; k++) effects.fling('feather', x, y, { size: rand(0.14, 0.22), vx: rand(-0.02, 0.02), vy: rand(0.03, 0.06), spin: rand(-0.1, 0.1), gravity: 0.0012, life: 50 }, 0xeaffe0);
        v.flash('#c8ffbe', 0.35);
      }
      return;
    case 'redhood':
      if (!last) {
        particles.rays(x, y, dir, 0xff3b30, 8 + n * 2, 1.2);
        if (n > 1) effects.zap(x + rand(-0.1, 0.1), y + rand(0, 0.15), '#ff2e2e', 0.4);
      } else {
        for (let k = 0; k < 5; k++) effects.zap(x + rand(-0.18, 0.18), y + rand(-0.15, 0.2), '#ff2e2e', rand(0.5, 0.85));
        particles.bolt(x, y, 0xff3b30, 1.7);
        effects.burst(x, y, 0xff2e2e, 1.5);
        v.flash('#ff2e2e', 0.45);
      }
      return;
  }
}

/** The clip and frame for frame `f` of a named move, or null when this isn't one. */
export function namedPose(char: CharId, id: string, f: number, has: (clip: string) => boolean): [string, number, number] | null {
  const list = NAMED[char]?.[id];
  if (!list) return null;
  const [p, frame] = frameIn(list, f);
  return [has(p.clip) ? p.clip : '5H', frame, 3];
}

/** Whole-body turns about the upright for named moves that spin like a top: [first frame, last frame, turns]. */
const SPIN: Partial<Record<CharId, Record<string, [number, number, number]>>> = {
  pan: { '236S': [5, 31, 2] },
};

/** How far round (radians) a spinning named move is at frame `f`. It gathers speed out of the wind-up, holds a steady
 *  whirl through the kicks and settles facing the foe again: a cubic with gentle ends, never a dead start or stop. */
export function namedSpin(char: CharId, id: string, f: number): number {
  const s = SPIN[char]?.[id];
  if (!s) return 0;
  const [a, b, turns] = s, t = Math.min(1, Math.max(0, (f - a) / (b - a))), m = 0.45;   // end speeds, of the even pace
  const k = (t ** 3 - 2 * t ** 2 + t) * m + (-2 * t ** 3 + 3 * t ** 2) + (t ** 3 - t ** 2) * m;
  return k * turns * Math.PI * 2;
}

/** A named move thrown with the whole body: how far forward (metres) the picture is carried at frame `f`. He rocks back, goes
 *  in belly first on the contact frame and settles home. The sim's own place and hit box never move. */
export function namedLunge(char: CharId, id: string, f: number): number {
  if (char !== 'santa' || id !== '22L') return 0;
  const ease = (t: number) => t * t * (3 - 2 * t);
  if (f <= 6) return -0.14 * ease(f / 6);
  if (f <= 12) return -0.14 + 0.66 * ease((f - 6) / 6);
  return f <= 16 ? 0.52 : 0.52 * (1 - ease(Math.min(1, (f - 16) / 18)));
}

/** Blow `n` of a named move lands at x, y, travelling `dir`; `last` is its closing blow. Pictures only: no words. */
export function namedBlow(char: CharId, id: string, n: number, last: boolean, x: number, y: number, dir: number, v: ComboView) {
  const { effects, particles } = v;
  if (CAST_FX[char]) return castBlow(char, n, last || id === '22L', x, y, dir, v);
  const big = last || n > 0;
  switch (`${char} ${id}`) {
    case 'goldilocks 22L':                                  // the stamp: dust thrown out along the floor
      particles.dust(x, 14, 0.9);
      particles.ring(x, 0, 0xffd23a, 1.1, true);
      return;
    case 'goldilocks LLLH':                                 // the home run: porridge flung off the spoon
      particles.rays(x, y, dir, 0xffd23a, 18, 2.1);
      v.punch(0.12);
      return;
    case 'snowwhite 22L':                                   // brow first: stars round the point of impact
      for (let k = 0; k < 5; k++) effects.fling('star', x, y + 0.1, { size: rand(0.1, 0.18), vx: rand(-0.02, 0.02), vy: rand(0.01, 0.03), spin: 0.3, gravity: 0.0008, life: 26, add: true }, 0xfff6c8);
      particles.ring(x, y, 0xe8f6ff, 0.8);
      return;
    case 'snowwhite LLLH':                                  // the elbow, then the pick swung up: sparks off the steel
      if (!big) { particles.streaks(x, y, dir, 0xffffff, 5, 0.8); return; }
      for (let k = 0; k < 8; k++) effects.fling('shard', x, y, { size: rand(0.1, 0.16), vx: dir * rand(-0.01, 0.02), vy: rand(0.03, 0.06), spin: rand(-0.3, 0.3), gravity: 0.0016, life: 28, add: true }, 0xd8f2ff);
      particles.rays(x, y, dir, 0xe8f6ff, 16, 2);
      return;
    case 'pan 22L':                                         // the heel straight up: a green ring thrown skyward
      particles.ring(x, y, 0x8dff7a, 1.1);
      particles.streaks(x, y, dir, 0xb8ff9a, 8, 1.2);
      return;
    case 'pan LLLH':                                        // the flip: a puff of feathers
      particles.rays(x, y, dir, 0xb8ff9a, 14, 1.9);
      for (let k = 0; k < 5; k++) effects.fling('feather', x, y, { size: rand(0.14, 0.2), vx: rand(-0.02, 0.02), vy: rand(0.02, 0.045), spin: rand(-0.1, 0.1), gravity: 0.0012, life: 40 }, 0xeaffe0);
      return;
    case 'redhood 22L':                                     // the turning kick: one red cut across them
      effects.fling('slash', x, y, { size: 0.8, angle: -0.4 * dir, life: 12, grow: 0.3, add: true }, 0xff6a5a);
      particles.rays(x, y, dir, 0xff3b30, 14, 1.8);
      return;
    case 'redhood LLLH':                                    // knee, knee, then the uppercut crackles
      if (!big) { particles.rays(x, y, dir, 0xff3b30, 6, 1); return; }
      for (let k = 0; k < 3; k++) effects.zap(x + rand(-0.12, 0.12), y + rand(0, 0.2), '#ff2e2e', rand(0.45, 0.7));
      particles.bolt(x, y, 0xff3b30, 1.3);
      return;
    case 'star 22L':                                        // bumped: a few feathers knocked loose
      for (let k = 0; k < 4; k++) effects.fling('feather', x, y + rand(0, 0.2), { size: rand(0.12, 0.18), vx: dir * rand(0.005, 0.02), vy: rand(0.005, 0.02), spin: rand(-0.12, 0.12), gravity: 0.0006, life: 40 }, 0xffffff);
      particles.streaks(x, y, dir, 0xd9c8ff, 5, 0.9);
      return;
    case 'star LLLH':                                       // the slam: the pillow bursts
      particles.ring(x, 0, 0xd9c8ff, 1.3, true);
      for (let k = 0; k < 12; k++) effects.fling('feather', x, y, { size: rand(0.14, 0.24), vx: rand(-0.035, 0.035), vy: rand(0.01, 0.05), spin: rand(-0.2, 0.2), gravity: 0.0008, life: 50 }, 0xffffff);
      v.punch(0.12);
      return;
  }
}

/** What the second cast's blows throw off: [colour, the thing that flies]. */
const CAST_FX: Record<string, [number, Parameters<Effects['fling']>[0]]> = {
  wolf: [0xe8a24a, 'slash'], pinocchio: [0xe0b070, 'shard'], santa: [0xff3b30, 'star'], jack: [0x7ed957, 'feather'], duckling: [0xfff2a8, 'feather'],
};
/** One blow of any of their strings, short ultimates or named moves. `n` counts the blows, `last` is the closing one. */
function castBlow(char: CharId, n: number, last: boolean, x: number, y: number, dir: number, v: ComboView) {
  const fx = CAST_FX[char];
  if (!fx) return;
  const { effects, particles } = v, [colour, thing] = fx;
  if (!last) {
    particles.rays(x, y, dir, colour, 7 + n * 2, 1.1 + n * 0.1);
    if (thing === 'slash') effects.fling('slash', x, y + rand(-0.1, 0.15), { size: 0.6, angle: (n % 2 ? 0.7 : -0.7) * dir, life: 10, grow: 0.3, add: true }, colour);
    else for (let k = 0; k < 2 + n; k++) effects.fling(thing, x, y + rand(-0.1, 0.2), { size: rand(0.1, 0.17), vx: dir * rand(0.004, 0.02), vy: rand(0.006, 0.03), spin: rand(-0.2, 0.2), gravity: 0.0012, life: 28, add: thing === 'star' }, colour);
    return;
  }
  particles.ring(x, y, colour, 1.4);
  particles.rays(x, y, dir, colour, 22, 2.3);
  effects.burst(x, y, colour, 1.5);
  for (let k = 0; k < 9; k++) effects.fling(thing, x, y, { size: rand(0.14, 0.24), vx: rand(-0.03, 0.03) + dir * 0.012, vy: rand(0.02, 0.055), spin: rand(-0.2, 0.2), gravity: 0.0014, life: 44, add: thing === 'star' }, colour);
  v.flash('#' + colour.toString(16).padStart(6, '0'), 0.4);
}

/** What each fighter says as the combo ends. */
const LINE: Record<CharId, [string, string, number]> = {
  wolf: ['WHAT BIG EYES YOU HAVE!', '#e8a24a', 4.0],
  pinocchio: ['I NEVER LIE!', '#e0b070', 2.4],
  santa: ['YOU\'RE ON THE NAUGHTY LIST!', '#ff4a3d', 4.2],
  jack: ['TIMBER!', '#7ed957', 1.9],
  duckling: ['NOT SO UGLY NOW!', '#fff2a8', 3.4],
  goldilocks: ['JUST RIGHT!', '#ffd83a', 1.9],
  snowwhite: ['HI-HO!', '#e9f6ff', 1.5],
  pan: ['CATCH ME IF YOU CAN!', '#8dff7a', 3.2],
  redhood: ['ALL THE BETTER TO HIT YOU WITH!', '#ff4a3d', 3.9],
  star: ['FIVE MORE MINUTES...', '#d9c8ff', 3.1],
};

export interface ComboView { effects: Effects; particles: Particles; flash: (colour: string, strength: number) => void; punch: (size: number) => void }

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** The combo starts: its name across the screen is the overlay's, this is the little stir that goes with it. */
export function comboStart(char: CharId, x: number, y: number, v: ComboView) {
  const { effects, particles } = v;
  if (char === 'star') effects.fling('zzz', x, y + 0.75, { size: 0.3, vy: 0.008, life: 50, rise: 0.002 });
  particles.ring(x, 0, 0xffffff, 0.8, true);
}
export const comboName = (char: CharId) => COMBO_NAME[char] ?? ROSTER[char].name;

/** Blow `n` of the combo lands at x, y (metres), travelling `dir`; `last` is the finisher. */
export function comboBlow(char: CharId, n: number, last: boolean, x: number, y: number, dir: number, v: ComboView) {
  const { effects, particles } = v;
  if (last) {
    const [line, colour, width] = LINE[char];
    effects.word(line, x, y + 0.8, colour, width);
    v.punch(0.16);
  }
  if (CAST_FX[char]) return castBlow(char, n, last, x, y, dir, v);
  switch (char) {
    case 'goldilocks':
      if (n === 0) {                                            // too hot: steam and a scald of orange
        effects.word('TOO HOT!', x, y + 0.6, '#ff6a2e', 1.45);
        for (let k = 0; k < 5; k++) effects.fling('splat_mist', x + rand(-0.1, 0.1), y + rand(0, 0.15), { size: rand(0.2, 0.32), vx: dir * rand(0, 0.004), vy: rand(0.006, 0.012), life: 30, grow: 0.4 }, 0xfff1e6);
        particles.rays(x, y, dir, 0xff7a2a, 10, 1.2);
      } else if (n === 1) {                                     // too cold: a frost ring and splinters of ice
        effects.word('TOO COLD!', x, y + 0.6, '#8fdcff', 1.55);
        particles.ring(x, y, 0x9fe4ff, 0.9);
        for (let k = 0; k < 7; k++) {
          const a = rand(-1, 1) + (dir > 0 ? 0 : Math.PI);
          effects.fling('shard', x, y, { size: rand(0.1, 0.18), vx: Math.cos(a) * 0.03, vy: Math.sin(a) * 0.03 + 0.01, spin: rand(-0.3, 0.3), gravity: 0.0012, life: 26, add: true }, 0xbfeaff);
        }
      } else {                                                  // just right: the bowl goes flying in a gold blaze
        effects.burst(x, y, 0xffd23a, 1.5);
        particles.rays(x, y, dir, 0xffd23a, 24, 2.3);
        effects.fling('bowl', x, y + 0.1, { size: 0.34, vx: dir * 0.028, vy: 0.05, spin: dir * -0.25, gravity: 0.0022, life: 50 });
        v.flash('#ffd83a', 0.35);
      }
      return;
    case 'snowwhite':
      if (!last) {                                              // one for each dwarf
        effects.word(`${n + 1}!`, x + rand(-0.15, 0.15), y + 0.45 + n * 0.04, '#ffffff', 0.55);
        effects.fling('star', x, y, { size: 0.16, vx: dir * rand(0.004, 0.014), vy: rand(-0.01, 0.02), spin: 0.2, life: 16, add: true }, 0xfff6c8);
        particles.streaks(x, y, dir, 0xffffff, 3, 0.6);
      } else {                                                  // both palms: a sparkle burst and glass splinters
        effects.burst(x, y, 0xe8f6ff, 1.4);
        particles.ring(x, y, 0xffffff, 1.4);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          effects.fling(k % 2 ? 'star' : 'shard', x, y, { size: rand(0.12, 0.22), vx: Math.cos(a) * 0.035 + dir * 0.015, vy: Math.sin(a) * 0.035, spin: 0.2, gravity: 0.0008, life: 30, add: true }, k % 2 ? 0xfff6c8 : 0xd8f2ff);
        }
        v.flash('#eaf6ff', 0.4);
      }
      return;
    case 'pan':
      if (!last) {                                              // a dagger's glint, crossing one way then the other
        effects.fling('slash', x, y + rand(-0.1, 0.15), { size: 0.55, angle: (n % 2 ? 0.6 : -0.6) * dir, life: 10, grow: 0.25, add: true }, 0xd8ffd0);
        particles.streaks(x, y, dir, 0xb8ff9a, 5, 0.9);
      } else {                                                  // the crowing kick: a ring thrown upward and a puff of feathers
        particles.ring(x, y, 0x8dff7a, 1.2);
        particles.rays(x, y, dir, 0xb8ff9a, 16, 2);
        for (let k = 0; k < 6; k++) effects.fling('feather', x, y, { size: rand(0.14, 0.22), vx: rand(-0.02, 0.02), vy: rand(0.02, 0.05), spin: rand(-0.1, 0.1), gravity: 0.0012, life: 46 }, 0xeaffe0);
      }
      return;
    case 'redhood':
      if (!last) particles.rays(x, y, dir, 0xff3b30, 8, 1.2);   // elbow, knee
      else {                                                    // the uppercut: red lightning everywhere
        for (let k = 0; k < 4; k++) effects.zap(x + rand(-0.15, 0.15), y + rand(-0.15, 0.15), '#ff2e2e', rand(0.5, 0.8));
        particles.bolt(x, y, 0xff3b30, 1.6);
        particles.rays(x, y, dir, 0xff3b30, 22, 2.4);
        effects.burst(x, y, 0xff2e2e, 1.4);
        v.flash('#ff2e2e', 0.42);
      }
      return;
    case 'star':
      if (!last) {                                              // pillow swats: a puff of feathers each, more each time
        for (let k = 0; k < 2 + n * 2; k++) effects.fling('feather', x, y + rand(-0.1, 0.2), { size: rand(0.12, 0.2), vx: dir * rand(0.003, 0.02), vy: rand(0.005, 0.025), spin: rand(-0.12, 0.12), gravity: 0.0006, life: 44 }, 0xffffff);
        particles.streaks(x, y, dir, 0xd9c8ff, 3 + n * 2, 0.8);
      } else {                                                  // the yawn: a gust that blows a cloud of feathers away
        particles.ring(x, y, 0xd9c8ff, 1.6);
        particles.streaks(x, y, dir, 0xffffff, 26, 2.2);
        for (let k = 0; k < 16; k++) effects.fling('feather', x - dir * 0.3, y + rand(-0.4, 0.4), { size: rand(0.14, 0.24), vx: dir * rand(0.02, 0.06), vy: rand(-0.01, 0.02), spin: rand(-0.2, 0.2), gravity: 0.0005, life: 56 }, 0xffffff);
        v.flash('#e6dcff', 0.3);
      }
      return;
  }
}

/** Every frame of a combo: the things that last through it. `tip` is the striking hand's or weapon's end. */
export function comboFrame(char: CharId, f: number, tip: THREE.Vector3 | null, v: ComboView) {
  if (!tip) return;
  if (char === 'redhood' && f >= 26 && f <= 50 && f % 3 === 0) v.effects.zap(tip.x, tip.y, '#ff3b30', 0.32);           // the fist crackles
  if (char === 'goldilocks' && f < 12 && f % 3 === 0) v.effects.fling('splat_mist', tip.x, tip.y, { size: 0.14, vy: 0.008, life: 18, grow: 0.5 }, 0xffffff);   // steaming
  if (char === 'goldilocks' && f >= 30 && f <= 41 && f % 2 === 0) v.effects.fling('star', tip.x, tip.y, { size: 0.12, life: 12, add: true }, 0xffd83a);
  if (char === 'snowwhite' && f >= 32 && f <= 43 && f % 2 === 0) v.effects.fling('star', tip.x, tip.y, { size: 0.1, life: 10, add: true }, 0xffffff);
}

/** Peter Pan darts round his victim: in front, behind, in front... in depth, so he never leaves his spot in the sim. */
export function comboDepth(char: CharId, f: number): number {
  if (char !== 'pan' || f >= 46) return 0;
  const k = Math.min(3, Math.floor(f / 7));
  const side = k % 2 ? -1 : 1, t = (f % 7) / 7;
  return side * 0.32 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (f < 7 ? t : 1);
}

/** Her face through the combo: eyes shut and mouth wide for the yawn, half asleep before it. */
export function comboFace(p: SimFighter, face: Record<string, number>) {
  if (p.char !== 'star') return;
  if (p.frame >= 36 && p.frame < 60) { face.open = 1; face.blink = 1; face.angry = 0; face.hurt = 0; }
  else face.blink = Math.max(face.blink ?? 0, 0.55);
}
