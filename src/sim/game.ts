// Deterministic fight logic: integers only, no clock, no randomness, no DOM.
import { ASSISTS, Assist, drift, summon } from './assists';
import { CHARGE, CHARGE_KEEP, DOWN, H, HELD, QDIR, HISTORY, HOLD, L, M, S, TAP, UP, airSpecialFor, downDown, madeMotion, motion, numpad, specialFor } from './input';
import { APPLE, Box, CHAINS, CharId, INPUTS, Move, RIPOSTE, ROSTER, SHORT_WHIFF, shortWhiff } from './moves';

export type State =
  | 'idle' | 'walkF' | 'walkB' | 'crouch' | 'run' | 'backdash' | 'prejump' | 'air' | 'land'
  | 'attack' | 'hit' | 'airHit' | 'block' | 'down' | 'getup' | 'ko';

export interface Fighter {
  char: CharId; armorUsed: boolean; bounced: boolean;
  x: number; y: number; vx: number; vy: number;
  facing: 1 | -1;
  hp: number; meter: number; maxTimer: number;
  told: boolean;               // a super or ultra of theirs has landed this match: the gauge fills slower from then on
  state: State; frame: number;
  move: string; moveHit: boolean;
  /** The move this one was cancelled out of, if that one hit; and how many blows this move has landed. */
  prev: string; struck: number;
  /** The frame this move was guarded on before any of it landed, or 0: what is left of it never comes. */
  guardedAt: number;
  /** The last blow of a string that landed, and frames since it recovered: still linkable for LINK frames. */
  linked: string; linkAge: number;
  stun: number; crouching: boolean; heavy: boolean;
  combo: number; comboDamage: number; juggle: number;
  dirs: number[]; lastInput: number; buffer: number; bufferAge: number;
  /** Every button pressed in the last few frames, used or not: two in quick succession count as pressed together. */
  chord: number; chordAge: number;
  floated: number;
  /** Frames back has been held (a stored charge once past CHARGE); below zero, a charge kept a moment after letting go. */
  charge: number;
  /** Frames L has been held since a plain press, for those whose plain L waits to see; 0 when not counting. */
  holdS: number;
  /** Jabs landed one after another in the current chain. */
  lights: number;
  /** The normals of the current chain, each one started as the last hit: j J, d down + J, k K, x down + K. */
  route: string;
  /** Presses made while an earlier one still waits to be used, oldest first, with their ages: each takes the
   *  buffer's place in turn once the one before it is used or too old. */
  queued: number[]; queuedAge: number[];
}

export interface GameEvent {
  type: 'hit' | 'block' | 'sweet' | 'super' | 'ex' | 'max' | 'ko' | 'throw' | 'armor' | 'counter' | 'trap' | 'bounce' | 'cinema' | 'combo' | 'maxBreak';
  who: number; x: number; y: number; heavy: boolean;
  damage?: number; scaling?: number; tag?: 'COUNTER' | 'PUNISH';
}
export interface Apple { owner: number; x: number; age: number }
/** A super that connected: both fighters are out of the players' hands until it has played. */
export interface Cinema { who: number; move: string; char: CharId; frame: number; length: number; damage: number; launch: { vx: number; vy: number } }

export interface Game {
  frame: number; hitstop: number; training: boolean; over: number;
  f: [Fighter, Fighter];
  events: GameEvent[];
  apples: Apple[];
  assists: Assist[];
  cinema: Cinema | null;
}

export const STAGE_HALF = 6000;
export const MAX_SEPARATION = 4600;
export const MAX_METER = 3000;
export const MAX_HP = 1000;
export const MAX_TIME = 300;

/** Fills the gauge: at three fifths the pace once one of their supers has landed. One that was blocked or missed costs nothing more. */
function gain(p: Fighter, amount: number) {
  p.meter = Math.min(MAX_METER, p.meter + (p.told ? Math.trunc((amount * 3) / 5) : amount));
}

// Gravity pulls harder on the way down than on the way up, so a jump snaps to the floor instead of drifting.
// Jumps rise on RISE, so their launch speed is scaled by sqrt(RISE / 11) to keep the old heights.
const RISE = 13, FALL = 18, HIT_RISE = 11, HIT_FALL = 14, PREJUMP = 3, JUMP_SCALE = 1150;
/** The stage holds still this long when a super is unleashed: room for the fighter's performance. */
export const SUPER_FREEZE = 66;
/** The short stop a short ultimate opens with. */
export const EX_FREEZE = 18;
export const APPLE_ARM = 24, APPLE_LIFE = 600;
const PUSH_WIDTH = 460;

function fighter(x: number, facing: 1 | -1, char: CharId): Fighter {
  return {
    char, armorUsed: false, bounced: false,
    x, y: 0, vx: 0, vy: 0, facing, hp: MAX_HP, meter: 0, maxTimer: 0, told: false, state: 'idle', frame: 0, move: '', moveHit: false, prev: '', struck: 0, guardedAt: 0, linked: '', linkAge: 99,
    stun: 0, crouching: false, heavy: false, combo: 0, comboDamage: 0, juggle: 0, dirs: [], lastInput: 0, buffer: 0, bufferAge: 99, chord: 0, chordAge: 99, floated: 0, charge: 0, holdS: 0, lights: 0, route: '', queued: [], queuedAge: [],
  };
}

export function createGame(training = true, p1: CharId = 'goldilocks', p2: CharId = 'goldilocks'): Game {
  return { frame: 0, hitstop: 0, training, over: 0, f: [fighter(-1300, 1, p1), fighter(1300, -1, p2)], events: [], apples: [], assists: [], cinema: null };
}

export const moveOf = (p: Fighter): Move | undefined => (p.state === 'attack' ? ROSTER[p.char].moves[p.move] : undefined);

function set(p: Fighter, state: State) {
  p.state = state;
  p.frame = 0;
}

const free = (p: Fighter) => ['idle', 'walkF', 'walkB', 'crouch', 'run'].includes(p.state);

export function hurtbox(p: Fighter): Box | null {
  if (p.state === 'down' || p.state === 'getup' || p.state === 'ko') return null;
  const move = moveOf(p);
  if (move?.invuln && p.frame >= move.invuln[0] && p.frame <= move.invuln[1]) return null;
  if (p.state === 'airHit') return { x: -350, y: 100, w: 700, h: 1200 };
  if (p.y > 0) return { x: -270, y: 250, w: 540, h: 1200 };
  if (p.crouching) return { x: -300, y: 0, w: 600, h: 1100 };
  return { x: -250, y: 0, w: 500, h: ROSTER[p.char].height };
}

export function hitbox(p: Fighter): Box | null {
  const move = moveOf(p);
  if (!move || p.moveHit || move.counter || move.trap) return null;
  if (move.trigger && p.struck === 0 && p.frame > move.startup + move.trigger) return null;   // the trigger missed: no more
  return p.frame > move.startup && p.frame <= move.startup + move.active ? move.box : null;
}

/** Turn a box relative to a fighter into stage coordinates. */
export function world(p: Fighter, b: Box): Box {
  return { x: p.facing === 1 ? p.x + b.x : p.x - b.x - b.w, y: p.y + b.y, w: b.w, h: b.h };
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function start(g: Game, i: number, id: string): boolean {
  const p = g.f[i];
  const move = ROSTER[p.char].moves[id];
  if (!move) return false;
  if (move.assist && g.assists.some((a) => a.owner === i)) return false;      // one helper at a time
  if (move.cost) {
    if (p.meter < move.cost && p.maxTimer === 0) return false;
    if (p.maxTimer > 0) p.maxTimer = 0;          // a super spends the rest of MAX mode
    else p.meter -= move.cost;
    if (move.trigger) {                          // a short ultimate: a flash of colour, not the full stop and title
      g.events.push({ type: 'ex', who: i, x: p.x, y: p.y + 1100, heavy: true });
      g.hitstop = EX_FREEZE;
    } else {
      g.events.push({ type: 'super', who: i, x: p.x, y: p.y + 1100, heavy: true });
      g.hitstop = SUPER_FREEZE;
    }
  }
  p.prev = p.state === 'attack' && p.moveHit ? p.move : p.linkAge <= LINK && free(p) ? p.linked : '';
  p.linked = '';
  p.lights = id === '5L' ? (p.prev === '5L' ? p.lights + 1 : 1) : 0;
  const letter = ROUTE_LETTER[id];
  p.route = letter ? ((ROUTE_LETTER[p.prev] ? p.route : '') + letter).slice(-6) : '';
  p.struck = 0;
  p.guardedAt = 0;
  if (id === 'combo') g.events.push({ type: 'combo', who: i, x: p.x, y: 1100, heavy: true });
  set(p, 'attack');
  p.move = id;
  p.moveHit = false;
  p.armorUsed = false;
  p.crouching = !!move.crouch;
  if (!move.air) p.vx = 0;
  return true;
}

/** The oldest queued press, if it is still fresh, takes the buffer's place. */
function promote(p: Fighter) {
  while (p.queued.length) {
    const b = p.queued.shift()!, age = p.queuedAge.shift()!;
    if (age <= BUFFER) { p.buffer = b; p.bufferAge = age; return; }
  }
}

const ROUTE_LETTER: Record<string, string> = { '5L': 'j', '2L': 'd', '5H': 'k', '2H': 'x' };
/** Frames a press waits to be used: long enough to press the next button as the last one is still coming out. */
export const BUFFER = 10;
/** Frames after a landed blow recovers in which the next link of a string still counts. */
const LINK = 14;
/** A press for a string's ender, made this early (frames before the last blow lands), is still kept and used when it does. */
export const FINISH_BUFFER = 18;

/** a held or tapped L is settled where its press waits: queued behind a chain, or at the head */
function settleHold(p: Fighter, b: number): void {
  const at = p.queued.findIndex((q) => (q & S) && !(q & (HELD | TAP)));
  if (at >= 0) { p.queued[at] = b; p.queuedAge[at] = 0; return; }
  p.buffer = b; p.bufferAge = 0;
}
const FINISH_BIT = { J: L, K: H, L: S } as const;

/** The fighter's own chain ender or combo finisher, if this press finishes one of their chains as it lands. */
function finisher(p: Fighter, foe: Fighter, b: number): string {
  const landed = p.state === 'attack' ? p.moveHit : !!p.linked && p.linkAge <= LINK && free(p);
  if (p.y > 0 || !landed || (foe.state !== 'hit' && foe.state !== 'airHit')) return '';
  const now = b & QDIR ? (b & 15 ? 0 : 5) : p.dirs[p.dirs.length - 1] ?? 5, moves = ROSTER[p.char].moves, own = CHAINS[p.char];
  for (const id of ['combo', 'LLLH'] as const) {
    const [chain, finish] = own[id];
    if (!moves[id] || !p.route.endsWith(chain)) continue;
    const bit = FINISH_BIT[finish];
    // the finishing button alone (or with its pair, pressed fast), with no direction: a direction means a special
    const alone = finish === 'L' ? !!(b & S) : finish === 'K' ? !!(b & H) && !(b & S) : !!(b & L) && !(b & (H | S));
    if (alone && b & bit && now === 5) return id;
  }
  return '';
}

/** The move the buffered button press asks for, if any. */
function wanted(p: Fighter, foe: Fighter): string {
  if (p.bufferAge > FINISH_BUFFER) return '';
  if (p.bufferAge > BUFFER) return p.y > 0 ? '' : finisher(p, foe, p.buffer);
  const b = p.buffer;
  const down = b & QDIR ? !!(b & DOWN) : (p.dirs[p.dirs.length - 1] ?? 5) <= 3;   // a queued press keeps the way it was made
  const own = INPUTS[p.char], moves = ROSTER[p.char].moves;
  if (p.y > 0) return b & H ? (down ? 'jD' : 'jH') : b & L ? 'jL' : b & S && !(b & (HELD | TAP)) ? airSpecialFor(p.dirs, p.char) : '';
  // a chain of normals that hit, finished with the right button: the fighter's own combo or string ender
  const fin = finisher(p, foe, b);
  if (fin) return fin;
  if (b & S && b & (M | H) && own.ex && moves.ex && madeMotion(own.ex, p.dirs, p.charge >= CHARGE || p.charge < 0)) return 'ex';
  if (b & S && b & (M | H)) return p.meter >= MAX_METER ? 'ultra' : 'super';      // the same press: a full gauge spends all three bars on the ultra
  if (b & L && b & H) return 'throw';
  if (b & HELD) return own.hold?.held ?? '';
  if (b & TAP) return own.hold?.tap ?? '';
  if (b & S) return specialFor(p.dirs, p.char, p.charge >= CHARGE || p.charge < 0);
  if (b & H) return p.state === 'run' ? 'runH' : !own.noDownDownK && downDown(p.dirs) ? '22H' : down ? '2H' : '5H';
  if (b & L) return moves['22L'] && madeMotion(CHAINS[p.char].light, p.dirs) ? '22L' : down ? '2L' : '5L';
  return '';
}

function act(g: Game, i: number, input: number) {
  const p = g.f[i];
  const other = g.f[1 - i];
  const dir = p.dirs[p.dirs.length - 1];
  const fwd = dir === 6 || dir === 9 || dir === 3;
  const back = dir === 4 || dir === 7 || dir === 1;
  const down = dir <= 3;
  const up = dir >= 7;

  if (free(p)) p.facing = other.x >= p.x ? 1 : -1;

  // MAX mode
  if (p.bufferAge <= BUFFER && p.buffer & M && !(p.buffer & S) && p.maxTimer === 0 && p.meter >= 2000 && p.y === 0 && (free(p) || p.moveHit)) {
    p.meter -= 2000;
    p.maxTimer = MAX_TIME;
    p.bufferAge = 99;
    set(p, 'idle');
    g.events.push({ type: 'max', who: i, x: p.x, y: 900, heavy: true });
    g.hitstop = 14;
    return;
  }

  const id = wanted(p, other);
  if (id) {
    const current = moveOf(p);
    const next = ROSTER[p.char].moves[id];
    const canAct = !!next && (free(p) || p.state === 'prejump' || (p.state === 'air' && !!next.air));
    // a light cannot be strung into the same light more than three times: the fourth has to wait out its recovery, so mashing runs dry
    const stale = !!next && (id === '5L' || id === '2L') && current?.id === id && p.route.endsWith(ROUTE_LETTER[id]!.repeat(3));
    const canCancel = !!next && !!current && p.moveHit && !stale && !next.air === !current.air &&
      (p.maxTimer > 0 ? id !== current.id || !current.special : id === 'combo' || id === 'LLLH' || !!current.cancels?.includes(id));
    // the first of a quick pair already started its own blow: the pair takes over before that blow lands
    const upgrade = !!next && !!current && p.state === 'attack' && !p.moveHit && p.frame <= CHORD + 1 && !current.isSuper &&
      (id === 'super' || id === 'ultra' || id === 'ex' || id === 'throw');
    if ((canAct || canCancel || upgrade) && start(g, i, id)) {
      p.bufferAge = 99;
      promote(p);                                  // the next press waiting behind it
      return;
    }
  }

  if (p.state === 'prejump') {
    if (p.frame >= PREJUMP) {
      p.vy = Math.trunc(((up ? ROSTER[p.char].jump : ROSTER[p.char].hop) * JUMP_SCALE) / 1000);
      p.y = 1;
      set(p, 'air');
    }
    return;
  }
  if (p.state === 'backdash') {
    if (p.frame >= 18) set(p, 'idle');
    return;
  }
  if (!free(p)) return;

  const c = ROSTER[p.char];
  if (p.state === 'run' && p.frame < 13 && !up) {      // a tapped dash still carries its whole distance
    p.vx = p.facing * c.dash;
    return;
  }
  p.crouching = down;
  if (up) {
    p.vx = fwd ? p.facing * (p.state === 'run' ? 70 : 38) : back ? -p.facing * 34 : 0;
    set(p, 'prejump');
  } else if (down) {
    p.vx = 0;
    if (p.state !== 'crouch') set(p, 'crouch');
  } else if (fwd) {
    const dash = p.state === 'run' || motion(p.dirs, [[6], [5], [6]], 12);
    p.vx = p.facing * (dash ? (p.state === 'run' ? c.run : c.dash) : c.walkF);
    if (p.state !== (dash ? 'run' : 'walkF')) set(p, dash ? 'run' : 'walkF');
  } else if (back) {
    if (motion(p.dirs, [[4], [5], [4]], 12) && !(input & (L | H | S))) {
      p.vx = -p.facing * c.dash;
      p.dirs.length = 0;
      p.dirs.push(4);
      set(p, 'backdash');
      return;
    }
    p.vx = -p.facing * c.walkB;
    if (p.state !== 'walkB') set(p, 'walkB');
  } else {
    p.vx = 0;
    if (p.state !== 'idle') set(p, 'idle');
  }
}

function physics(g: Game, p: Fighter) {
  const move = moveOf(p);
  if (move?.dive && p.frame === move.startup + 1) {
    p.vx = p.facing * move.dive.vx;
    p.vy = move.dive.vy;
    if (p.y === 0) p.y = 1;
  }
  const float = ROSTER[p.char].float;
  if (float && p.y > 0 && p.vy < -14 && p.floated < float && (p.state === 'air') && (p.dirs[p.dirs.length - 1] ?? 5) >= 7) {
    p.vy = -14;
    p.floated++;
  }
  if (move?.drive) p.vx = p.frame >= move.drive.from && p.frame <= move.drive.to ? p.facing * move.drive.vx : 0;
  // a light that follows a light in a chain steps in as it comes out, so the push of the last one doesn't carry the
  // next one out of reach
  else if (move && (move.id === '5L' || move.id === '2L') && p.y === 0 && p.route.length >= 2 && p.route.length <= 3) p.vx = p.frame <= move.startup ? p.facing * 24 : 0;   // only the first links step in: a long string does not walk them across the stage
  p.x += p.vx;
  if (p.y > 0 || p.vy > 0) {
    p.y += p.vy;
    const hurt = p.state === 'airHit';
    p.vy -= p.vy > 0 ? (hurt ? HIT_RISE : RISE) : hurt ? HIT_FALL : FALL;
    if (p.y <= 0) {
      p.y = 0;
      p.floated = 0;
      if (p.state !== 'airHit') {
        p.vx = 0;
        p.vy = 0;
        set(p, 'land');
      } else if (!p.bounced && p.vy < -85) {       // a hard fall bounces once, still travelling
        p.bounced = true;
        p.y = 1;
        p.vy = Math.trunc(-p.vy * 0.35);
        p.vx = Math.trunc((p.vx * 80) / 100);
        g.events.push({ type: 'bounce', who: g.f.indexOf(p), x: p.x, y: 0, heavy: true });
      } else {
        p.vy = 0;                                  // and skids to a stop
        set(p, p.hp <= 0 ? 'ko' : 'down');
      }
    }
  } else if (p.state === 'backdash') {
    p.vx = Math.trunc((p.vx * 90) / 100);
  } else if (p.state === 'hit' || p.state === 'block' || p.state === 'down' || p.state === 'ko') {
    p.vx = Math.trunc((p.vx * 78) / 100);        // slide to a stop
  }
}

function timers(p: Fighter) {
  p.frame++;
  if (p.linkAge < 99) p.linkAge++;
  if (p.state === 'hit' || p.state === 'block' || p.state === 'airHit') p.linked = '';
  if (p.maxTimer > 0) p.maxTimer--;
  const move = moveOf(p);
  if (move?.rehit?.includes(p.frame) && !p.guardedAt) p.moveHit = false;           // a flurry: the next blow may land, unless the first was guarded
  const whole = move ? move.startup + move.active + move.recovery : 0;
  const ends = move?.trigger && p.struck === 0 ? shortWhiff(move) : move?.rehit && p.guardedAt ? Math.min(whole, p.guardedAt + SHORT_WHIFF) : whole;
  if (move && p.frame > ends) {
    // a blow that landed stays linkable for a few frames after it recovers, so a string can be timed as a link too
    if (p.moveHit && ROUTE_LETTER[p.move]) { p.linked = p.move; p.linkAge = 0; }
    set(p, p.y > 0 ? 'air' : p.crouching ? 'crouch' : 'idle');
  }
  else if ((p.state === 'hit' || p.state === 'block') && p.y === 0 && p.frame > p.stun) set(p, p.crouching ? 'crouch' : 'idle');
  else if (p.state === 'land' && p.frame >= 3) set(p, 'idle');
  else if (p.state === 'down' && p.frame >= 34) set(p, 'getup');
  else if (p.state === 'getup' && p.frame >= 22) set(p, 'idle');
}

/** The move as it strikes now: past a flurry's `finale` frame, its blows land as that last, big one. */
function blowOf(p: Fighter): Move | undefined {
  const move = moveOf(p), last = move?.finale;
  if (!move || !last || p.frame < last.at) return move;
  return { ...move, damage: last.damage, hitstop: last.hitstop, hitstun: last.hitstun, push: last.push, launch: last.launch, knockdown: last.knockdown };
}

function resolveHits(g: Game) {
  // Both players are tested before either is changed, so simultaneous hits trade.
  const landed: [number, Move][] = [];
  for (const i of [0, 1]) {
    const a = g.f[i], d = g.f[1 - i];
    const hb = hitbox(a), hurt = hurtbox(d);
    if (!hb || !hurt || !overlap(world(a, hb), world(d, hurt))) continue;
    const move = blowOf(a)!;
    if (move.throwMove && (d.y > 0 || d.state === 'hit' || d.state === 'block' || d.state === 'airHit')) continue;
    if (d.state === 'airHit' && d.juggle + move.juggle > 10) continue;
    landed.push([i, move]);
  }
  for (const [i, move] of landed) {
    if (g.cinema) break;
    const a = g.f[i], d = g.f[1 - i];
    const guard = moveOf(d);
    const inside = (w?: [number, number]) => !!w && d.frame >= w[0] && d.frame <= w[1];
    const x = Math.trunc((a.x + d.x) / 2), y = 1100;
    if (!move.throwMove && inside(guard?.counter)) {
      a.moveHit = true;
      g.events.push({ type: 'counter', who: i, x, y, heavy: true });
      apply(g, 1 - i, RIPOSTE);
    } else if (!move.throwMove && inside(guard?.armor) && !d.armorUsed) {
      a.moveHit = true;
      d.armorUsed = true;
      d.hp = Math.max(1, d.hp - (move.damage >> 1));
      g.hitstop = Math.max(g.hitstop, move.hitstop);
      g.events.push({ type: 'armor', who: 1 - i, x, y, heavy: true, damage: move.damage >> 1 });
    } else apply(g, i, move);
  }
}

function apply(g: Game, i: number, move: Move, at?: number) {
  const a = g.f[i], d = g.f[1 - i];
  a.moveHit = true;
  const dir = d.dirs[d.dirs.length - 1] ?? 5;
  const holdingBack = dir === 4 || dir === 1 || dir === 7;
  const couldBlock = ['idle', 'walkB', 'walkF', 'crouch', 'block', 'air', 'run'].includes(d.state);
  const height = d.y > 0 || (move.level === 'low' ? dir === 1 : move.level === 'overhead' ? dir === 4 : true);
  const contactX = at ?? Math.trunc((a.x + d.x) / 2);
  const contactY = d.y + Math.min(1500, Math.max(200, a.y + move.box.y + Math.trunc(move.box.h / 2) - d.y));
  const heavy = move.damage >= 60;

  if (!move.throwMove && holdingBack && couldBlock && height) {
    if (at === undefined && a.state === 'attack' && a.struck === 0) a.guardedAt = a.frame;      // their own blow, not a helper's or the apple
    d.crouching = dir <= 3;
    set(d, 'block');
    d.stun = move.blockstun;
    d.vx = a.facing * move.push;
    d.hp = Math.max(1, d.hp - (move.chip ?? 0));
    gain(d, move.damage);
    gain(a, move.damage);
    g.hitstop = Math.max(g.hitstop, Math.max(6, move.hitstop - 3));
    g.events.push({ type: 'block', who: 1 - i, x: contactX, y: contactY, heavy, damage: move.chip ?? 0 });
    return;
  }

  if (d.maxTimer > 0) {                                // a clean hit knocks you out of MAX mode
    d.maxTimer = 0;
    g.events.push({ type: 'maxBreak', who: 1 - i, x: d.x, y: d.y + 1000, heavy: false });
  }
  const inCombo = d.state === 'hit' || d.state === 'airHit';
  // hitting someone during their own attack: before it ends is a counter hit, after is a punish
  const theirs = moveOf(d);
  const tag = !theirs ? undefined : d.frame <= theirs.startup + theirs.active ? 'COUNTER' : 'PUNISH';
  const bonus = tag === 'COUNTER' ? 1 : 0;
  if (!inCombo) { d.combo = 0; d.comboDamage = 0; d.juggle = 0; }
  d.combo++;
  // the blows of one flurry are scaled as one hit, so its many small blows are not worn down to nothing
  const flurry = move.rehit ? a.struck : 0;
  if (move.rehit) a.struck++;
  const counted = d.combo - flurry;

  const distance = Math.abs(d.x - a.x);
  const sweet = move.sweet && distance >= move.sweet.min && distance <= move.sweet.max ? move.sweet : undefined;
  const scaling = Math.max(20, 100 - Math.max(0, counted - 2) * 10);   // no one-combo kills
  const jabs = move.id === '5L' ? Math.max(40, 100 - Math.max(0, a.lights - 1) * 20) : 100;      // each repeated jab in a string is worth less
  const damage = Math.max(1, Math.trunc(((move.damage + (sweet?.bonus ?? 0)) * scaling * jabs * (a.maxTimer > 0 ? 85 : 100) * (bonus ? 115 : 100)) / 100000000));
  if (move.cinema) {                                   // it connected: the rest is told as a scene
    gain(d, damage);
    a.told = true;
    g.cinema = { who: i, move: move.id, char: a.char, frame: 0, length: move.cinema, damage, launch: move.launch ?? { vx: 40, vy: 140 } };
    g.assists = [];
    g.apples = [];
    g.hitstop = 0;
    g.events.push({ type: 'cinema', who: i, x: contactX, y: contactY, heavy: true });
    return;
  }
  d.hp = Math.max(g.training ? 1 : 0, d.hp - damage);       // nobody loses in training
  d.comboDamage += damage;
  gain(d, damage);
  if (!move.isSuper && a.maxTimer === 0) gain(a, damage * 3);

  const launch = sweet?.launch ?? move.launch;
  d.heavy = heavy;
  d.crouching = d.crouching && !launch;
  d.facing = a.facing === 1 ? -1 : 1;
  if (launch || d.y > 0 || d.hp === 0) {
    if (d.state === 'airHit') d.juggle += move.juggle;
    else d.bounced = false;
    set(d, 'airHit');
    d.vx = a.facing * (launch?.vx ?? 30);
    d.vy = launch ? launch.vy - d.juggle * 6 : 95 - d.juggle * 5;
    if (d.y === 0) d.y = 1;
  } else {
    set(d, 'hit');
    d.stun = Math.max(8, move.hitstun + bonus * 4 - Math.max(0, counted - 4));   // hitstun shrinks in long combos
    d.vx = a.facing * move.push;
  }
  g.hitstop = Math.max(g.hitstop, move.hitstop + (sweet ? 6 : 0) + bonus * 10 + (d.hp === 0 ? 12 : 0));
  g.events.push({ type: d.hp === 0 ? 'ko' : sweet ? 'sweet' : move.throwMove ? 'throw' : 'hit', who: 1 - i, x: contactX, y: contactY, heavy, damage, scaling, tag });
}

function separate(g: Game) {
  const [a, b] = g.f;
  const gap = b.x - a.x;
  if (Math.abs(gap) < PUSH_WIDTH && Math.abs(a.y - b.y) < 1100 && a.state !== 'down' && b.state !== 'down') {
    const half = (PUSH_WIDTH - Math.abs(gap) + 1) >> 1;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * half;
    b.x += dir * half;
  }
  if (Math.abs(b.x - a.x) > MAX_SEPARATION) {
    const over = (Math.abs(b.x - a.x) - MAX_SEPARATION + 1) >> 1;
    const dir = b.x > a.x ? 1 : -1;
    a.x += dir * over;
    b.x -= dir * over;
  }
  for (const p of g.f) p.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, p.x));
}

function traps(g: Game) {
  g.f.forEach((p, i) => {
    const move = moveOf(p);
    if (!move?.trap || p.frame !== move.startup) return;
    const x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, p.x + p.facing * 700));
    g.apples = g.apples.filter((apple) => apple.owner !== i);          // one apple each
    g.apples.push({ owner: i, x, age: 0 });
    g.events.push({ type: 'trap', who: i, x, y: 0, heavy: false });
  });
  g.apples = g.apples.filter((apple) => {
    if (++apple.age > APPLE_LIFE) return false;
    const foe = g.f[1 - apple.owner];
    if (apple.age <= APPLE_ARM || foe.y > 0 || !hurtbox(foe) || Math.abs(foe.x - apple.x) > 320) return true;
    const owner = g.f[apple.owner], had = owner.moveHit;
    apply(g, apple.owner, APPLE, apple.x);
    owner.moveHit = had;                                               // the apple is not her move
    return false;
  });
}

function helpers(g: Game) {
  g.f.forEach((p, i) => {
    const move = moveOf(p);
    if (!move?.assist || p.frame !== move.startup) return;
    g.assists.push(summon(i, move.assist, p, g.f[1 - i]));
    g.events.push({ type: 'trap', who: i, x: p.x, y: 0, heavy: false });
  });
  g.assists = g.assists.filter((a) => {
    const data = ASSISTS[a.kind], foe = g.f[1 - a.owner];
    drift(a, foe);
    const hurt = hurtbox(foe);
    const box = { x: a.facing === 1 ? a.x + data.box.x : a.x - data.box.x - data.box.w, y: a.y + data.box.y, w: data.box.w, h: data.box.h };
    if (!a.hit && a.age >= data.active[0] && a.age <= data.active[1] && hurt && overlap(box, world(foe, hurt))) {
      a.hit = true;
      const owner = g.f[a.owner], had = owner.moveHit, facing = owner.facing;
      owner.facing = a.facing;                                          // knocked the way the helper was going
      apply(g, a.owner, data.move, a.x);
      owner.moveHit = had;
      owner.facing = facing;
    }
    return a.age < data.life;
  });
  if (g.cinema) g.assists = [];
}

/** The scene is over: the whole price is paid at once and the victim is thrown out of it. */
function finish(g: Game) {
  const c = g.cinema!;
  const a = g.f[c.who], d = g.f[1 - c.who];
  g.cinema = null;
  d.hp = Math.max(g.training ? 1 : 0, d.hp - c.damage);
  d.combo++;
  d.comboDamage += c.damage;
  d.crouching = false;
  d.bounced = false;
  d.facing = a.facing === 1 ? -1 : 1;
  d.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, a.x + a.facing * 900));
  set(d, 'airHit');
  d.vx = a.facing * c.launch.vx;
  d.vy = c.launch.vy;
  d.y = 900;
  set(a, 'idle');
  a.y = 0;
  a.vx = a.vy = 0;
  a.move = '';
  g.hitstop = 10;
  g.events.push({ type: d.hp === 0 ? 'ko' : 'hit', who: 1 - c.who, x: d.x, y: 1000, heavy: true, damage: c.damage });
}

/** How many frames apart two presses may be and still make a pair (a twelfth of a second). */
export const CHORD = 5;
/** The pairs that mean something: L + K (super), J + K (throw). */
const paired = (b: number) => !!(b & S && b & (H | M)) || !!(b & L && b & H);

/** Advance exactly one frame. Same state + same inputs always gives the same result. */
export function step(g: Game, inputs: [number, number]): Game {
  g.frame++;
  g.events = [];
  for (const i of [0, 1]) {
    const p = g.f[i];
    const input = inputs[i];
    const pressed = input & ~p.lastInput & (L | H | S | M);
    if (pressed) {
      // real frames since the last press: a hit's freeze stops the buffer ageing, not the player's fingers
      const since = p.chordAge;
      // and two pressed one after the other, quickly, count too: the second finishes the pair the first began
      p.chord = since <= CHORD ? p.chord | pressed : pressed;
      p.chordAge = 0;
      // but in a chain that is hitting, presses one after the other are the next links, not a pair: there only a
      // true press together makes one
      const chaining = p.state === 'attack' && p.moveHit;
      // J then K makes a throw only when nearly together; L then K stays a little more forgiving for the super
      const loose = !!(p.chord & L && p.chord & H) && !(p.chord & S) && since > 3 && !(pressed & L && pressed & H);
      const pair = paired(p.chord) && !chaining && !loose ? p.chord : 0;
      const way = QDIR | (input & (UP | DOWN | 4 | 8));                       // the way the stick was as it was pressed
      const last = p.queued.length - 1;
      if (since <= 2 && last >= 0) p.queued[last] |= pressed | pair;          // two buttons a frame or two apart: one chord
      else if (since <= 2 && p.bufferAge <= BUFFER) { p.buffer |= pressed | pair; p.bufferAge = 0; }
      else if (p.bufferAge > BUFFER) { p.buffer = pressed | pair | way; p.bufferAge = 0; p.queued.length = 0; p.queuedAge.length = 0; }
      else if (p.queued.length < 3) {
        // a press still waits to be used: this one queues behind it, so a quick J, K, L comes out as all three
        p.queued.push(pressed | pair | way);
        p.queuedAge.push(0);
      }
    }
    // a press made while their own blow is still coming out waits for it to land before it starts to age
    const winding = p.state === 'attack' && p.frame <= (moveOf(p)?.startup ?? 0);
    if (!pressed && !winding) p.bufferAge++;
    // and one that was never used (the blow missed) takes the presses queued behind it with it: a missed chain stops
    if (p.bufferAge > BUFFER && p.queued.length) { p.queued.length = 0; p.queuedAge.length = 0; }
    p.chordAge++;
    p.lastInput = input;
    const d = numpad(input & (UP | DOWN | 4 | 8), p.facing);
    p.dirs.push(d);
    if (p.dirs.length > HISTORY) p.dirs.shift();
    // a charge: back held long enough, kept a few frames after letting go
    if (d === 4 || d === 7 || d === 1) p.charge = p.charge < 0 ? 1 : Math.min(p.charge + 1, 120);
    else p.charge = p.charge >= CHARGE ? -CHARGE_KEEP : p.charge < 0 ? p.charge + 1 : 0;
    // a plain L that waits to see how long it is held
    const hold = INPUTS[p.char].hold;
    if (hold) {
      if (pressed & S) p.holdS = d === 5 && !(pressed & (H | M | L)) ? 1 : 0;
      else if (input & S && p.holdS > 0) {
        p.holdS++;
        if (!hold.onRelease && p.holdS === HOLD) { settleHold(p, S | HELD); p.holdS = 0; }
      } else if (!(input & S) && p.holdS > 0) {
        const long = p.holdS >= HOLD;
        p.holdS = 0;
        if (long ? hold.onRelease : !!hold.tap) settleHold(p, S | (long ? HELD : TAP));
      }
    }
  }

  if (g.cinema) {
    if (++g.cinema.frame >= g.cinema.length) finish(g);
    return g;
  }
  if (g.hitstop > 0) {          // inputs keep buffering while the hit freezes
    g.hitstop--;
    for (const p of g.f) if (p.bufferAge > 0 && p.bufferAge < 99) p.bufferAge--;
    return g;
  }

  for (const i of [0, 1]) if (g.f[i].hp > 0 && g.over === 0) act(g, i, inputs[i]);
  for (const p of g.f) { timers(p); physics(g, p); }
  separate(g);
  resolveHits(g);
  traps(g);
  helpers(g);

  for (const i of [0, 1]) {
    const p = g.f[i];
    if (g.training) {
      // training: health returns once the combo is over
      if (free(p) && p.frame > 45 && p.hp < MAX_HP) { p.hp = MAX_HP; p.combo = 0; p.comboDamage = 0; }
      if (p.meter < MAX_METER && p.maxTimer === 0 && g.frame % 2 === 0) gain(p, 6);
      p.meter = Math.min(MAX_METER, p.meter);
    } else if (p.hp <= 0 && g.over === 0) g.over = 1;
  }
  if (g.over > 0) g.over++;
  return g;
}

export const save = (g: Game): Game => structuredClone(g);
