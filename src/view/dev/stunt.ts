// Perform any move on cue: the real button presses are fed to the real sim, so what you see is what a player gets.
import { DOWN, H, L, LEFT, RIGHT, S, UP, pressesFor } from '../../sim/input';
import { CharId, ROSTER } from '../../sim/moves';
import { Arena } from '../arena';

const wait = (n: number) => Array<number>(n).fill(0);
const hold = (input: number, n: number) => Array<number>(n).fill(input);
const jump = [...hold(UP, 6), ...wait(10)];

/** Button presses for each move, facing right. */
const SCRIPTS: Record<string, number[]> = {
  '5L': [L], '2L': [DOWN, DOWN, DOWN | L], '5H': [H], '2H': [DOWN, DOWN, DOWN | H],
  jL: [...jump, L], jH: [...jump, H], jD: [...jump, DOWN, DOWN | H], runH: [...hold(RIGHT, 2), ...wait(2), ...hold(RIGHT, 16), RIGHT | H],
  '5S': [S], '6S': [RIGHT, RIGHT | S], '4S': [LEFT, LEFT | S], '2S': [DOWN, DOWN, DOWN | S],
  '236S': [RIGHT, RIGHT, 0, 0, RIGHT | S], '63214S': [LEFT, LEFT, RIGHT | S], '22S': [DOWN, DOWN, 0, 0, DOWN | S], '22H': [DOWN, DOWN, 0, 0, DOWN | H],
  super: [S | H], ultra: [DOWN, DOWN, DOWN | S | H], throw: [L | H],
};

/** Who calls each helper, so a helper's special can be shown from its own page. */
export const CALLERS: Record<string, [CharId, string][]> = {
  papa: [['goldilocks', '63214S']], mama: [['goldilocks', '22S']], baby: [['goldilocks', '22H']],
  miner: [['snowwhite', '22H']], pillow: [['star', '236S']], pixie: [['pan', '63214S']], horse: [['redhood', 'super']], rider: [['redhood', 'super']],
};

export class Stunt {
  private queue: number[] = [];
  /** Frames since the script began. */
  age = 0;
  length = 0;

  start(arena: Arena, char: CharId, id: string, foe: CharId = char === 'goldilocks' ? 'snowwhite' : 'goldilocks') {
    const move = ROSTER[char].moves[id];
    arena.setup([char, foe], true);
    const g = arena.game;
    const gap = move.throwMove ? 650 : move.assist ? 2600 : id === 'runH' ? 3200 : move.dive ? 2200 : id.length > 2 && !move.isSuper ? 1600 : 1300;
    g.f[0].x = -gap / 2;
    g.f[1].x = gap / 2;
    g.f[0].meter = 3000;
    this.queue = [...wait(12), ...(pressesFor(char, id, RIGHT, LEFT) ?? SCRIPTS[id] ?? [])];
    this.age = 0;
    this.length = this.queue.length + move.startup + move.active + move.recovery + (move.isSuper ? 66 : 0) + (move.assist ? 90 : 0) + (move.cinema ?? 0) + 60;
  }

  next(): number {
    this.age++;
    return this.queue.shift() ?? 0;
  }

  get done() { return this.age > this.length; }
}

export const MOVE_ORDER = ['5L', '2L', '5H', '2H', 'jL', 'jH', 'jD', 'runH', 'throw', '5S', '6S', '4S', '2S', '236S', '63214S', '22S', '22H', 'jS', 'j236S', 'super', 'ultra'];
