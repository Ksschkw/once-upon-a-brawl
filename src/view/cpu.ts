// The computer opponent: it only produces button presses, so the fight itself stays deterministic.
import { Game, moveOf } from '../sim/game';
import { DOWN, H, L, LEFT, RIGHT, S, UP, pressesFor } from '../sim/input';

export class Cpu {
  private queue: number[] = [];
  private wait = 0;
  private held = 0;

  reset() { this.queue.length = 0; this.wait = 0; }

  /** Buttons for the second fighter this frame. */
  input(g: Game): number {
    const me = g.f[1], foe = g.f[0];
    const back = me.facing === 1 ? LEFT : RIGHT, fwd = me.facing === 1 ? RIGHT : LEFT;
    const attack = moveOf(foe);
    const dist = Math.abs(foe.x - me.x);
    const guard = back | (attack?.level === 'low' || (foe.crouching && attack?.level !== 'overhead') ? DOWN : 0);
    if (this.queue.length) return this.queue.shift()!;
    if (--this.wait > 0) return this.held;
    const r = Math.random(), snow = me.char === 'snowwhite';
    const hold = (input: number, frames: number) => ((this.held = input), (this.wait = frames), input);
    const press = (...inputs: number[]) => { this.queue.push(...inputs); this.held = 0; this.wait = 14; return 0; };
    const move = (id: string) => press(...(pressesFor(me.char, id, fwd, back) ?? [S]));
    const signature = () => move('236S');
    const helper = () => (me.char === 'goldilocks' ? move(r < 0.5 ? '63214S' : r < 0.75 ? '22S' : '22H')
      : snow ? press(DOWN, 0, DOWN | H) : me.char === 'star' ? move('236S') : move('63214S'));
    if (me.meter >= 3000 && dist < 1500 && r < 0.3) return press(DOWN, DOWN | S | H);
    if (me.meter >= 2000 && dist < 1500 && r < 0.18) return press(S | H);
    if (attack && dist < 1900 && r < 0.5) return snow && r < 0.12 ? move('4S') : hold(guard, 14);
    if (dist > 2400) return Math.random() < 0.3 ? helper() : r < 0.3 ? signature() : hold(r < 0.65 ? fwd : r < 0.8 ? fwd | UP : 0, 16);
    if (dist > 1350) return r < 0.14 ? signature() : r < 0.24 ? helper() : r < 0.34 ? press(fwd | S) : hold(r < 0.6 ? fwd : r < 0.72 ? fwd | UP : r < 0.85 ? back : 0, 10);
    if (me.y > 0) return press(me.char === 'pan' && r < 0.25 ? S : r < 0.3 ? DOWN | H : H);
    if (snow && dist < 800 && r < 0.2) return move('63214S');
    if (r < 0.08) return move('22L');                                            // the named moves now and then
    if (r < 0.16) return press(L, 0, 0, 0, 0, 0, L, 0, 0, 0, 0, 0, L, 0, 0, 0, 0, 0, 0, H);
    if (r < 0.34) return press(L, 0, 0, 0, 0, 0, L, 0, 0, 0, 0, 0, 0, H, 0, 0, 0, 0, 0, 0, 0, 0, S);
    return press(r < 0.44 ? DOWN | L : r < 0.54 ? H : r < 0.62 ? DOWN | S : r < 0.68 ? L | H : r < 0.76 ? DOWN | H : back);
  }
}
