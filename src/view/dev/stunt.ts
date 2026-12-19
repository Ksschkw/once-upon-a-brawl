// Perform any move on cue: the real button presses are fed to the real sim, so what you see is what a player gets.
import { DOWN, H, L, LEFT, RIGHT, S, UP, pressesFor } from '../../sim/input';
import { CHAINS, CharId, ROSTER } from '../../sim/moves';
import { Arena } from '../arena';

const wait = (n: number) => Array<number>(n).fill(0);
const hold = (input: number, n: number) => Array<number>(n).fill(input);
/** The letters of a chain (see CHAINS) as presses. */
const LINK: Record<string, number> = { j: L, d: DOWN | L, k: H, J: L, K: H, L: S };
const jump = [...hold(UP, 6), ...wait(10)];

/** Button presses for each move, facing right. */
const SCRIPTS: Record<string, number[]> = {
  '5L': [L], '2L': [DOWN, DOWN, DOWN | L], '5H': [H], '2H': [DOWN, DOWN, DOWN | H],
  jL: [...jump, L], jH: [...jump, H], jD: [...jump, DOWN, DOWN | H], runH: [...hold(RIGHT, 2), ...wait(2), ...hold(RIGHT, 16), RIGHT | H],
  '5S': [S], '6S': [RIGHT, RIGHT | S], '4S': [LEFT, LEFT | S], '2S': [DOWN, DOWN, DOWN | S],
  '236S': [RIGHT, RIGHT, 0, 0, RIGHT | S], '63214S': [LEFT, LEFT, RIGHT | S], '22S': [DOWN, DOWN, 0, 0, DOWN | S], '22H': [DOWN, DOWN, 0, 0, DOWN | H],
  super: [S | H], ultra: [S | H], throw: [L | H],
};

/** Who calls each helper, so a helper's special can be shown from its own page. */
export const CALLERS: Record<string, [CharId, string][]> = {
  papa: [['goldilocks', '63214S']], mama: [['goldilocks', '22S']], baby: [['goldilocks', '22H']],
  miner: [['snowwhite', '22H']], pillow: [['star', '236S']], pixie: [['pan', '63214S']], horse: [['redhood', 'super']], rider: [['redhood', 'super']],
};

export class Stunt {
  private queue: number[] = [];
  /** A chain: each link is pressed once the one before it has hit, as a player would. */
  private links: number[] = [];
  private arena: Arena | null = null;
  private route = '';
  /** Frames since the script began. */
  age = 0;
  length = 0;

  start(arena: Arena, char: CharId, id: string, foe: CharId = char === 'goldilocks' ? 'snowwhite' : 'goldilocks') {
    const move = ROSTER[char].moves[id];
    arena.setup([char, foe], true);
    const g = arena.game;
    const gap = id === 'ex' ? 600 : move.throwMove ? 650 : move.assist ? 2600 : id === 'runH' ? 3200 : move.dive ? 2200 : id.length > 2 && !move.isSuper ? 1600 : 1300;
    g.f[0].x = -gap / 2;
    g.f[1].x = gap / 2;
    g.f[0].meter = id === 'super' ? 2000 : 3000;             // a full gauge would make it the ultra
    const chain = id === 'combo' || id === 'LLLH' ? CHAINS[char][id] : null;
    if (chain) { g.f[0].x = -300; g.f[1].x = 300; }
    this.links = chain ? [...chain[0], chain[1]].map((c) => LINK[c]) : [];
    this.arena = arena;
    this.route = '';
    this.queue = chain ? wait(12) : [...wait(12), ...(pressesFor(char, id, RIGHT, LEFT) ?? SCRIPTS[id] ?? [])];
    this.age = 0;
    this.length = this.queue.length + this.links.length * 40 + move.startup + move.active + move.recovery + (move.isSuper ? 66 : 0) + (move.assist ? 90 : 0) + (move.cinema ?? 0) + 60;
  }

  next(): number {
    this.age++;
    if (this.queue.length) return this.queue.shift()!;
    if (!this.links.length || !this.arena) return 0;
    const me = this.arena.game.f[0];
    // the first link goes at once; each later one when the last has hit
    if (this.route && !(me.route !== this.route && me.moveHit)) return 0;
    this.route = me.route || '-';
    const input = this.links.shift()!;
    this.queue.push(0, 0);
    return input;
  }

  get done() { return this.age > this.length; }
}

export const MOVE_ORDER = ['combo', 'LLLH', '22L', '5L', '2L', '5H', '2H', 'jL', 'jH', 'jD', 'runH', 'throw', '5S', '6S', '4S', '2S', '236S', '63214S', '22S', '22H', 'jS', 'j236S', 'ex', 'super', 'ultra'];
