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

/** How eagerly each fighter spends meter, as multipliers on the level's base rate: the short ultimate, the super and the
 *  ultra. A bruiser saves up for the big ones; the quick ones throw the short one whenever there is a bar. */
const SPEND: Record<string, [ex: number, sup: number, ultra: number]> = {
  goldilocks: [1, 1, 1], snowwhite: [0.6, 1.2, 1.3], pan: [1.4, 0.9, 0.9], redhood: [1.2, 1, 1], star: [0.8, 1.2, 1.3],
  wolf: [1, 1.3, 1.2], pinocchio: [1.1, 1, 1], santa: [0.6, 1.3, 1.3], jack: [1.2, 1, 1.1], duckling: [1.3, 0.9, 1],
};
/** Frames a helper or the same big gesture is left alone for after it has been called: the giant's stomp is a gift, not a habit. */
const HELPER_GAP: Record<string, number> = { jack: 540, goldilocks: 300, snowwhite: 300, pan: 300, redhood: 300, star: 300, wolf: 300, pinocchio: 300, santa: 300, duckling: 300 };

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
  private rolled = false;
  private saving = Math.random() < 0.5;                // keeping its meter for the ultra rather than spending a bar at a time
  private helped = -9999;                 // the frame its last helper was called on                 // whether it has already chosen to guard, or not, against the blow it sees
  level: Difficulty = getDifficulty();
  /** Which fighter it plays: the second, unless it is set up to play both sides of a match. */
  constructor(private side = 1) {}

  reset() { this.queue.length = 0; this.wait = 0; this.seen.length = 0; this.recent.length = 0; this.pressure = 0; this.rolled = false; this.helped = -9999; this.saving = Math.random() < 0.5; this.level = getDifficulty(); }

  /** Buttons for the second fighter this frame. */
  input(g: Game): number {
    const lv = LEVELS[this.level];
    const me = g.f[this.side], foe = g.f[1 - this.side];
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
    const signature = () => (this.recent.includes('236S') && r < 0.5 ? move(r < 0.25 ? '5S' : '2S') : move('236S'));
    // a helper, not too often: after one it is left alone a while, and then it is something else
    const helper = () => {
      if (g.frame - this.helped < (HELPER_GAP[me.char] ?? 300)) return r < 0.5 ? signature() : hold(fwd, 12);
      this.helped = g.frame;
      return me.char === 'goldilocks' ? move(r < 0.5 ? '63214S' : r < 0.75 ? '22S' : '22H')
        : snow ? press('22H', DOWN, 0, DOWN | H) : me.char === 'star' ? move('236S') : me.char === 'jack' ? move(r < 0.5 ? '22S' : '63214S') : move('63214S');
    };

    // meter is for spending: a bar buys the short ultimate, two the super, and three the ultra, each as soon as it is close enough to land
    const [exW, supW, ultW] = SPEND[me.char] ?? [1, 1, 1];
    // half the time it saves up for the ultra instead, and spends nothing smaller on the way
    if (me.meter >= 3000 && dist < 1700 && r < 0.55 * lv.meter * ultW) { this.saving = Math.random() < 0.35; return press('ultra', S | H); }
    if (me.meter >= 2000 && me.meter < 3000 && !this.saving && dist < 1700 && r < 0.4 * lv.meter * supW) { this.saving = Math.random() < 0.35; return press('super', S | H); }
    if (me.meter >= 1000 && !this.saving && ROSTER[me.char].moves.ex && dist < 1000 && r < 0.3 * lv.meter * exW) return move('ex');   // the short one, up close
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
