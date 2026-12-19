// "Lesson book": one thing to try at a time, ticked off by what actually happens in the fight.
import type { Game } from '../sim/game';
import { CharId, ROSTER, commandOf } from '../sim/moves';
import { command as key, glyph as g_ } from './pads';

interface Lesson { title: string; text: (c: CharId) => string; done: (g: Game, seen: Set<string>) => boolean; times?: number; only?: (c: CharId) => boolean }

const name = (c: CharId, id: string) => ROSTER[c].moves[id].name;
const HELPER: Record<CharId, string> = { goldilocks: '63214S', snowwhite: '22H', pan: '63214S', redhood: '63214S', star: '236S', wolf: '63214S', pinocchio: '63214S', santa: '63214S', jack: '22H', duckling: '63214S' };

const LESSONS: Lesson[] = [
  { title: 'Walk the path', text: () => `Walk with ${g_('walk')}.`, done: (g) => g.f[0].state === 'walkF' },
  { title: 'Seven-league steps', text: () => 'Tap forward twice to <b>dash</b>.', done: (g) => g.f[0].state === 'run' },
  { title: 'Over the hills', text: () => `Jump with ${g_('jump')}. Tap for a short hop.`, done: (g) => g.f[0].state === 'air' },
  { title: 'Swoop', text: () => `In the air, hold ${g_('crouch')} and press ${g_('heavy')} to <b>dive</b>.`, done: (_, s) => s.has('jD') },
  { title: 'First blow', text: () => `${g_('light')} is light, ${g_('heavy')} is heavy. Land three hits.`, done: (_, s) => s.has('hit'), times: 3 },
  { title: 'Stand your ground', text: () => 'Hold <b>away</b> to block. The blue shield means you did it. (The other one will attack.)', done: (_, s) => s.has('myblock'), times: 2 },
  { title: 'A tale in three parts', text: (c) => `${name(c, 'combo')}: ${key(commandOf(c, 'combo'))}. Every fighter tells it their own way. While it lands, NEXT on the screen shows which button carries it on; press it a touch early and it still counts.`, done: (_, s) => s.has('combo') },
  { title: 'Finish the rhyme', text: (c) => `${name(c, 'LLLH')}: ${key(commandOf(c, 'LLLH'))}.`, done: (_, s) => s.has('LLLH') },
  { title: 'A trick of the feet', text: (c) => `${name(c, '22L')}: ${key(commandOf(c, '22L'))}.`, done: (_, s) => s.has('22L') },
  { title: 'Signature trick', text: (c) => `${name(c, '236S')}: ${key(commandOf(c, '236S'))}.`, done: (_, s) => s.has('236S') },
  { title: 'Call for help', only: (c) => !!ROSTER[c].moves[HELPER[c]]?.assist, text: (c) => `${name(c, HELPER[c])}: ${key(commandOf(c, HELPER[c]))}.`, done: (_, s) => s.has('helper') },
  { title: 'Grab', text: () => `Stand close and press ${g_('throw')} (or ${g_('light')}+${g_('heavy')}). Blocking cannot stop it.`, done: (_, s) => s.has('throw') },
  { title: 'A short tale', only: (c) => !!ROSTER[c].moves.ex, text: (c) => `With one bar lit, <b>${name(c, 'ex')}</b>: ${key(commandOf(c, 'ex'))}. Only if its first blow lands does the rest follow.`, done: (_, s) => s.has('ex') },
  { title: 'Happily ever after', text: (c) => `With two bars lit, ${g_('special')}+${g_('heavy')} unleashes <b>${name(c, 'super')}</b>. With all three lit, the same two buttons tell <b>${name(c, 'ultra')}</b>.`, done: (_, s) => s.has('super') },
];

export class Tutorial {
  step = -1;                       // -1: closed
  hidden = false;                  // put away by the player: the lesson waits where it was
  private seen = new Set<string>();
  private count = 0;
  private wait = 0;
  private el = document.querySelector<HTMLElement>('#lesson')!;

  get active() { return this.step >= 0; }
  /** The blocking lesson needs someone to block. */
  get wantsAttack() { return !this.hidden && this.list[this.step]?.title === 'Stand your ground'; }

  private list = LESSONS;
  open(c: CharId) { this.list = LESSONS.filter((l) => !l.only || l.only(c)); this.step = 0; this.hidden = false; this.reset(); this.draw(c); }
  close() { this.step = -1; this.el.hidden = true; }

  /** Puts the card away, or brings it back at the same lesson; after the last one it starts the book again. */
  toggle(c: CharId) {
    if (!this.active) return;
    if (this.hidden && !this.list[this.step]) return this.open(c);
    this.hidden = !this.hidden;
    this.draw(c);
  }

  private reset() { this.seen.clear(); this.count = 0; this.wait = 0; }

  private draw(c: CharId, done = false) {
    this.el.hidden = this.hidden;
    const l = this.list[this.step];
    this.el.innerHTML = l
      ? `<small>Lesson ${this.step + 1} of ${this.list.length}</small><h3>${l.title}${done ? ' <i>✔</i>' : ''}</h3><small>${g_('next')} next</small><p>${l.text(c)}${l.times ? ` <em>${Math.min(this.count, l.times)}/${l.times}</em>` : ''}</p>`
      : `<h3>The End</h3><p>You know the whole tale. ${g_('lesson')} puts this away.</p>`;
  }

  /** Draws the lesson again, as when the labels change with a pad picked up. */
  redraw(c: CharId) { if (this.active) this.draw(c); }

  skip(c: CharId) { if (this.active && !this.hidden && this.list[this.step]) { this.step++; this.reset(); this.draw(c); } }

  /** Once per sim frame, after stepping. */
  update(g: Game, c: CharId) {
    const l = this.list[this.step];
    if (!l || this.hidden) return;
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
