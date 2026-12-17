// The computer opponent: it only produces button presses, so the fight itself stays deterministic.
// It plays fair: it sees the other fighter only as they were a reaction time ago (never the button that was just
// pressed), it blocks some of the time and not all of it, it does not throw the same thing over and over, and it
// backs off after a long spell of pressure so nobody is pinned in a corner forever.
import { Game, moveOf } from '../sim/game';
import { CHAINS, ROSTER } from '../sim/moves';
import { DOWN, H, L, LEFT, RIGHT, S, UP, pressesFor } from '../sim/input';

export type Difficulty = 'easy' | 'normal' | 'hard';
interface Level { react: number; jitter: number; block: number; chains: number; pace: number; meter: number; aggro: number }
/** react: frames before it sees a move start (a person's is 12 to 20). block: how often it guards a blow it has seen.
 *  chains: how often an attack is one of its strings. pace: frames of thought between decisions. meter: super use.
 *  aggro: how often, up close, it attacks rather than waits. */
export const LEVELS: Record<Difficulty, Level> = {
  easy: { react: 24, jitter: 10, block: 0.22, chains: 0.15, pace: 22, meter: 0.4, aggro: 0.45 },
  normal: { react: 17, jitter: 7, block: 0.45, chains: 0.35, pace: 14, meter: 0.8, aggro: 0.7 },
  hard: { react: 12, jitter: 5, block: 0.68, chains: 0.6, pace: 9, meter: 1, aggro: 0.85 },
};
export const DIFFICULTY_NAME: Record<Difficulty, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

const STORE = 'brawl.difficulty';
export function getDifficulty(): Difficulty {
  try { const d = localStorage.getItem(STORE); return d === 'easy' || d === 'hard' ? d : 'normal'; } catch { return 'normal'; }
}
export function setDifficulty(d: Difficulty) {
  try { localStorage.setItem(STORE, d); } catch { /* not kept */ }
}

const PRESS: Record<string, number> = { j: L, d: DOWN | L, k: H, J: L, K: H, L: S };

type Seen = { attacking: boolean; level?: string; crouching: boolean; x: number };

export class Cpu {
  private queue: number[] = [];
  private wait = 0;
  private held = 0;
  private seen: Seen[] = [];              // what the other fighter looked like, one entry a frame
  private lag = 17;                       // this decision's reaction time
  private recent: string[] = [];          // the last few things it did, so it does not keep doing one
  private pressure = 0;                   // frames spent pressing in close
  private rolled = false;                 // whether it has already chosen to guard, or not, against the blow it sees
  level: Difficulty = getDifficulty();

  reset() { this.queue.length = 0; this.wait = 0; this.seen.length = 0; this.recent.length = 0; this.pressure = 0; this.rolled = false; this.level = getDifficulty(); }

  /** Buttons for the second fighter this frame. */
  input(g: Game): number {
    const lv = LEVELS[this.level];
    const me = g.f[1], foe = g.f[0];
    const attack = moveOf(foe);
    this.seen.push({ attacking: !!attack && foe.state === 'attack', level: attack?.level, crouching: foe.crouching, x: foe.x });
    if (this.seen.length > 60) this.seen.shift();
    // what it can see now: the foe as they were a reaction time ago
    const view = this.seen[Math.max(0, this.seen.length - 1 - this.lag)];
    const back = me.facing === 1 ? LEFT : RIGHT, fwd = me.facing === 1 ? RIGHT : LEFT;
    const hold = (input: number, frames: number) => ((this.held = input), (this.wait = frames), input);
    const r0 = Math.random;
    const dist = Math.abs(view.x - me.x);
    const guard = back | (view.level === 'low' || (view.crouching && view.level !== 'overhead') ? DOWN : 0);
    // the blow it can see now, once: a person either gets the guard up in time or doesn't, and does not get a second go
    if (!view.attacking) this.rolled = false;
    else if (!this.rolled) {
      this.rolled = true;
      const free = !this.queue.length && me.state !== 'attack' && me.y === 0;
      if (free && dist < 1900 && Math.random() < lv.block) {
        this.held = guard;
        this.wait = 14 + Math.floor(Math.random() * 8);
        return guard;
      }
    }
    // pressure is counted a frame at a time: a long spell of it pinning them close, and it steps away
    const pinned = foe.state === 'hit' || foe.state === 'block' || foe.state === 'down' || foe.state === 'getup';
    this.pressure = dist < 900 && pinned ? this.pressure + 1 : Math.max(0, this.pressure - 2);
    if (this.queue.length) return this.queue.shift()!;
    if (this.pressure > 150) { this.pressure = 0; this.queue.length = 0; return hold(back, 34 + Math.floor(Math.random() * 20)); }
    // someone knocked down gets room to stand up more often than not, rather than a meaty every time
    if ((foe.state === 'down' || foe.state === 'getup') && this.wait <= 1 && Math.random() < 0.65 - lv.aggro * 0.3) return hold(r0() < 0.5 ? back : 0, 20);
    if (--this.wait > 0) return this.held;
    this.lag = lv.react + Math.floor(Math.random() * lv.jitter);

    const r = Math.random(), snow = me.char === 'snowwhite';
    const did = (what: string) => { this.recent.push(what); if (this.recent.length > 4) this.recent.shift(); };
    const tired = (what: string) => this.recent.filter((w) => w === what).length >= 2;   // twice in the last four: something else
    const press = (what: string, ...inputs: number[]) => {
      if (tired(what)) return hold(r < 0.5 ? back : 0, lv.pace);
      did(what);
      this.queue.push(...inputs);
      this.held = 0;
      this.wait = lv.pace;
      return 0;
    };
    const move = (id: string) => press(id, ...(pressesFor(me.char, id, fwd, back) ?? [S]));
    // a string, link by link, with the gaps a person leaves to see each blow land
    const chain = (id: 'combo' | 'LLLH') => {
      const [links, finish] = CHAINS[me.char][id];
      const presses: number[] = [];
      for (const c of [...links, finish]) presses.push(PRESS[c], ...Array<number>(10 + Math.floor(Math.random() * 4)).fill(0));
      return press(id, ...presses);
    };
    const signature = () => move('236S');
    const helper = () => (me.char === 'goldilocks' ? move(r < 0.5 ? '63214S' : r < 0.75 ? '22S' : '22H')
      : snow ? press('22H', DOWN, 0, DOWN | H) : me.char === 'star' ? move('236S') : move('63214S'));

    if (me.meter >= 3000 && dist < 1500 && r < 0.3 * lv.meter) return press('ultra', DOWN, DOWN | S | H);
    if (me.meter >= 2000 && dist < 1500 && r < 0.18 * lv.meter) return press('super', S | H);
    if (me.meter >= 1000 && ROSTER[me.char].moves.ex && dist < 900 && r < 0.12 * lv.meter) return move('ex');   // the short one, up close
    if (view.attacking && dist < 1900 && snow && r < 0.12 * lv.block) return move('4S');        // her counter, now and then
    if (dist > 2400) return Math.random() < 0.3 ? helper() : r < 0.3 ? signature() : hold(r < 0.65 ? fwd : r < 0.8 ? fwd | UP : 0, 16);
    if (dist > 1350) return r < 0.14 ? signature() : r < 0.24 ? helper() : r < 0.34 ? press('dashS', fwd | S) : hold(r < 0.6 ? fwd : r < 0.72 ? fwd | UP : r < 0.85 ? back : 0, 10);
    if (me.y > 0) return press('air', me.char === 'pan' && r < 0.25 ? S : r < 0.3 ? DOWN | H : H);
    if (snow && dist < 800 && r < 0.2) return move('63214S');
    // against someone who has been swinging, it guards ahead of time, the way a person holds back up close
    const busy = this.seen.slice(-50, -this.lag || undefined).some((v) => v.attacking);
    if (dist < 1200 && busy && Math.random() < lv.block) return hold(view.crouching ? back | DOWN : back, 14 + Math.floor(Math.random() * 14));
    if (Math.random() > lv.aggro) {                                              // waits and watches: guarding, if it thinks to
      const wary = Math.random() < lv.block + 0.15;
      return hold(wary ? (r < 0.7 ? back : back | DOWN) : r < 0.5 ? 0 : fwd, 10 + Math.floor(Math.random() * 12));
    }
    if (r < 0.08) return move('22L');                                            // the named moves now and then
    if (r < 0.08 + lv.chains * 0.5) return chain(Math.random() < 0.5 ? 'combo' : 'LLLH');
    if (r < 0.62) {
      const pick = Math.random();
      return pick < 0.25 ? press('2L', DOWN | L) : pick < 0.45 ? press('5H', H) : pick < 0.6 ? press('2S', DOWN | S) : pick < 0.7 ? press('throw', L | H) : pick < 0.85 ? press('2H', DOWN | H) : press('5L', L);
    }
    return hold(Math.random() < lv.block + 0.15 ? (r < 0.8 ? back : back | DOWN) : 0, 10 + Math.floor(Math.random() * 10));   // waits and watches
  }
}
