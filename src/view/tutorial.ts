// "Lesson book": one thing to try at a time, ticked off by what actually happens in the fight.
import type { Game } from '../sim/game';
import { CharId, ROSTER, commandOf } from '../sim/moves';

interface Lesson { title: string; text: (c: CharId) => string; done: (g: Game, seen: Set<string>) => boolean; times?: number }

const key = (command: string) => command.replace(/forward/g, '<kbd>→</kbd>').replace(/back/g, '<kbd>←</kbd>').replace(/down/g, '<kbd>S</kbd>').replace(/\bL\b/g, '<kbd>L</kbd>').replace(/\bK\b/g, '<kbd>K</kbd>');
const name = (c: CharId, id: string) => ROSTER[c].moves[id].name;
const HELPER: Record<CharId, string> = { goldilocks: '63214S', snowwhite: '22H', pan: '63214S', redhood: '63214S', star: '236S' };

const LESSONS: Lesson[] = [
  { title: 'Walk the path', text: () => 'Walk with <kbd>A</kbd> and <kbd>D</kbd>.', done: (g) => g.f[0].state === 'walkF' },
  { title: 'Seven-league steps', text: () => 'Tap forward twice to <b>dash</b>.', done: (g) => g.f[0].state === 'run' },
  { title: 'Over the hills', text: () => 'Jump with <kbd>W</kbd> or <kbd>Space</kbd>. Tap for a short hop.', done: (g) => g.f[0].state === 'air' },
  { title: 'Swoop', text: () => 'In the air, hold <kbd>S</kbd> and press <kbd>K</kbd> to <b>dive</b>.', done: (_, s) => s.has('jD') },
  { title: 'First blow', text: () => '<kbd>J</kbd> is light, <kbd>K</kbd> is heavy. Land three hits.', done: (_, s) => s.has('hit'), times: 3 },
  { title: 'Stand your ground', text: () => 'Hold <b>away</b> to block. The blue shield means you did it. (The other one will attack.)', done: (_, s) => s.has('myblock'), times: 2 },
  { title: 'A tale in three parts', text: () => 'Chain them: <kbd>J</kbd> <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd>.', done: (g) => g.f[1].combo >= 3 },
  { title: 'Signature trick', text: (c) => `${name(c, '236S')}: ${key(commandOf(c, '236S'))}.`, done: (_, s) => s.has('236S') },
  { title: 'Call for help', text: (c) => `${name(c, HELPER[c])}: ${key(commandOf(c, HELPER[c]))}.`, done: (_, s) => s.has('helper') },
  { title: 'Grab', text: () => 'Stand close and press <kbd>U</kbd> (or <kbd>J</kbd>+<kbd>K</kbd>). Blocking cannot stop it.', done: (_, s) => s.has('throw') },
  { title: 'Happily ever after', text: (c) => `With two bars lit, <kbd>L</kbd>+<kbd>K</kbd> unleashes <b>${name(c, 'super')}</b>. With all three, hold <kbd>S</kbd> too for <b>${name(c, 'ultra')}</b>.`, done: (_, s) => s.has('super') },
];

export class Tutorial {
  step = -1;                       // -1: closed
  private seen = new Set<string>();
  private count = 0;
  private wait = 0;
  private el = document.querySelector<HTMLElement>('#lesson')!;

  get active() { return this.step >= 0; }
  /** The blocking lesson needs someone to block. */
  get wantsAttack() { return LESSONS[this.step]?.title === 'Stand your ground'; }

  open(c: CharId) { this.step = 0; this.reset(); this.draw(c); }
  close() { this.step = -1; this.el.hidden = true; }

  private reset() { this.seen.clear(); this.count = 0; this.wait = 0; }

  private draw(c: CharId, done = false) {
    this.el.hidden = false;
    const l = LESSONS[this.step];
    this.el.innerHTML = l
      ? `<small>Lesson ${this.step + 1} of ${LESSONS.length}</small><h3>${l.title}${done ? ' <i>✔</i>' : ''}</h3><p>${l.text(c)}${l.times ? ` <em>${Math.min(this.count, l.times)}/${l.times}</em>` : ''}</p><small><kbd>N</kbd> next · <kbd>Esc</kbd> close the book</small>`
      : '<h3>The End</h3><p>You know the whole tale. <kbd>Esc</kbd> to close the book.</p>';
  }

  skip(c: CharId) { if (this.active) { this.step++; this.reset(); this.draw(c); } }

  /** Once per sim frame, after stepping. */
  update(g: Game, c: CharId) {
    const l = LESSONS[this.step];
    if (!l) return;
    if (this.wait > 0) {
      if (--this.wait === 0) this.skip(c);
      return;
    }
    let fresh = false;
    const me = g.f[0];
    if (me.state === 'attack' && me.frame === 1) this.seen.add(me.move);
    if (g.assists.some((a) => a.owner === 0) || (me.state === 'attack' && me.move === '63214S')) this.seen.add('helper');
    for (const e of g.events) {
      const what = e.type === 'block' ? (e.who === 0 ? 'myblock' : '') : e.type === 'super' ? (e.who === 0 ? 'super' : '') : e.who === 1 ? (e.type === 'throw' ? 'throw' : 'hit') : '';
      if (!what) continue;
      this.seen.add(what);
      if (what === (l.title === 'First blow' ? 'hit' : 'myblock') && l.times) { this.count++; fresh = true; }
    }
    if (l.times ? this.count >= l.times : l.done(g, this.seen)) {
      this.draw(c, true);
      this.wait = 70;
    } else if (fresh) this.draw(c);
  }
}
